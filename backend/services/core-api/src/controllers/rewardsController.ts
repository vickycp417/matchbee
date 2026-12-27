import { Request, Response } from 'express';
import User from '../models/User';

/**
 * Rewards Controller
 * Manages user rewards, achievements, and gamification points
 */

// Get user's rewards profile
export const getUserRewardsProfile = async (req: Request, res: Response) => {
  try {
    console.log(`[RewardsAPI] 🏆 Getting user rewards profile`);
    const userId = (req as any).user?.id;
    if (!userId) {
      console.warn(`[RewardsAPI] ❌ Unauthorized request - no user ID found`);
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    console.log(`[RewardsAPI] User ID: ${userId}`);
    console.log(`[RewardsAPI] Fetching user from database...`);
    const user = await User.findById(userId).select(
      'points badges achievements streak dailyRewards totalRewards'
    );

    if (!user) {
      console.warn(`[RewardsAPI] ❌ User not found: ${userId}`);
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const userPoints = (user as any).points || 0;
    const userBadges = (user as any).badges || [];
    const userAchievements = (user as any).achievements || [];
    const userStreak = {
      current: (user as any).streak?.current || 0,
      longest: (user as any).streak?.longest || 0,
      lastActivityDate: (user as any).streak?.lastActivityDate,
    };

    console.log(`[RewardsAPI] ✅ User found!`);
    console.log(`[RewardsAPI] User rewards details:`);
    console.log(`[RewardsAPI] - Points: ${userPoints}`);
    console.log(`[RewardsAPI] - Badges: ${userBadges.length}`);
    console.log(`[RewardsAPI] - Achievements: ${userAchievements.length}`);
    console.log(`[RewardsAPI] - Current streak: ${userStreak.current}`);
    console.log(`[RewardsAPI] - Longest streak: ${userStreak.longest}`);

    res.json({
      success: true,
      data: {
        userId: user._id,
        points: userPoints,
        badges: userBadges,
        achievements: userAchievements,
        streak: userStreak,
        dailyRewards: (user as any).dailyRewards || [],
        totalRewards: (user as any).totalRewards || 0,
      },
    });
  } catch (error: any) {
    console.error('[RewardsAPI] ❌ Error fetching rewards profile:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to fetch rewards profile',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Claim daily reward
export const claimDailyReward = async (req: Request, res: Response) => {
  try {
    console.log(`[RewardsAPI] 📅 Claiming daily reward...`);
    const userId = (req as any).user?.id;
    if (!userId) {
      console.warn(`[RewardsAPI] ❌ Unauthorized request - no user ID found`);
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    console.log(`[RewardsAPI] User ID: ${userId}`);
    console.log(`[RewardsAPI] Fetching user...`);
    const user = await User.findById(userId);
    if (!user) {
      console.warn(`[RewardsAPI] ❌ User not found: ${userId}`);
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Check if already claimed today
    console.log(`[RewardsAPI] Checking for today's claim...`);
    const dailyRewards = (user as any).dailyRewards || [];
    const today = new Date().toDateString();
    const claimedToday = dailyRewards.some(
      (reward: any) => new Date(reward.claimedAt).toDateString() === today
    );

    if (claimedToday) {
      console.warn(`[RewardsAPI] ⚠️ Daily reward already claimed today`);
      return res.status(400).json({
        success: false,
        message: 'Daily reward already claimed today',
      });
    }

    console.log(`[RewardsAPI] ✅ First claim today! Processing reward...`);
    const rewardPoints = 10;
    const previousPoints = (user as any).points || 0;
    (user as any).points = previousPoints + rewardPoints;
    
    console.log(`[RewardsAPI] Points update - Previous: ${previousPoints}, Earned: ${rewardPoints}, New total: ${(user as any).points}`);

    dailyRewards.push({
      points: rewardPoints,
      claimedAt: new Date(),
      type: 'daily_login',
    });

    // Update streak
    console.log(`[RewardsAPI] Updating streak...`);
    const lastActivity = (user as any).streak?.lastActivityDate;
    const today_str = new Date().toDateString();
    const lastDate = lastActivity ? new Date(lastActivity).toDateString() : null;

    console.log(`[RewardsAPI] Current date: ${today_str}, Last activity date: ${lastDate}`);

    if (lastDate === today_str) {
      console.log(`[RewardsAPI] Already active today, no streak change`);
      // Already active today, no streak change
    } else if (lastDate === new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString()) {
      console.log(`[RewardsAPI] Streak continued from yesterday! Incrementing...`);
      // Continued from yesterday
      const previousStreak = (user as any).streak?.current || 0;
      const newStreak = previousStreak + 1;
      (user as any).streak = {
        current: newStreak,
        longest: Math.max(newStreak, (user as any).streak?.longest || 0),
        lastActivityDate: new Date(),
      };
      console.log(`[RewardsAPI] Streak updated - Previous: ${previousStreak}, New: ${newStreak}, Longest: ${(user as any).streak.longest}`);
    } else {
      console.log(`[RewardsAPI] Streak broken, resetting to 1`);
      // Streak broken
      (user as any).streak = {
        current: 1,
        longest: (user as any).streak?.longest || 1,
        lastActivityDate: new Date(),
      };
    }

    (user as any).dailyRewards = dailyRewards;
    (user as any).totalRewards = ((user as any).totalRewards || 0) + 1;

    console.log(`[RewardsAPI] Saving user data...`);
    await user.save();

    console.log(`[RewardsAPI] ✅ Daily reward claimed successfully!`);
    console.log(`[RewardsAPI] Final stats - Total points: ${(user as any).points}, Current streak: ${(user as any).streak.current}`);

    res.json({
      success: true,
      data: {
        pointsEarned: rewardPoints,
        totalPoints: (user as any).points,
        streak: (user as any).streak,
        nextRewardAvailableAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        message: 'Daily reward claimed successfully!',
      },
    });
  } catch (error: any) {
    console.error('[RewardsAPI] ❌ Error claiming daily reward:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to claim daily reward',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Get rewards leaderboard
export const getLeaderboard = async (req: Request, res: Response) => {
  try {
    console.log(`[RewardsAPI] 📊 Getting rewards leaderboard`);
    const { period = 'monthly', limit = 50 } = req.query;
    console.log(`[RewardsAPI] Period: ${period}, Limit: ${limit}`);

    // Calculate date range based on period
    let startDate = new Date();
    if (period === 'weekly') {
      startDate.setDate(startDate.getDate() - 7);
      console.log(`[RewardsAPI] Using weekly period (last 7 days)`);
    } else if (period === 'yearly') {
      startDate.setFullYear(startDate.getFullYear() - 1);
      console.log(`[RewardsAPI] Using yearly period (last 365 days)`);
    } else {
      // monthly
      startDate.setMonth(startDate.getMonth() - 1);
      console.log(`[RewardsAPI] Using monthly period (last 30 days)`);
    }

    console.log(`[RewardsAPI] Fetching leaderboard from database...`);
    const leaderboard = await User.find({
      'streak.lastActivityDate': { $gte: startDate },
    })
      .select('name profilePicture points streak')
      .sort({ points: -1 })
      .limit(Number(limit))
      .lean();

    console.log(`[RewardsAPI] Found ${leaderboard.length} users for leaderboard`);

    const rankings = leaderboard.map((user, index) => ({
      rank: index + 1,
      userId: user._id,
      name: user.name,
      profilePicture: (user as any).profilePicture,
      points: (user as any).points || 0,
      streak: (user as any).streak,
    }));

    console.log(`[RewardsAPI] ✅ Leaderboard generated successfully`);
    console.log(`[RewardsAPI] Top 3 users - Rank 1: ${rankings[0]?.name || 'N/A'} (${rankings[0]?.points || 0} pts), Rank 2: ${rankings[1]?.name || 'N/A'} (${rankings[1]?.points || 0} pts), Rank 3: ${rankings[2]?.name || 'N/A'} (${rankings[2]?.points || 0} pts)`);

    res.json({
      success: true,
      data: {
        period,
        rankings,
        totalUsers: rankings.length,
      },
    });
  } catch (error: any) {
    console.error('[RewardsAPI] ❌ Error fetching leaderboard:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to fetch leaderboard',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Redeem reward points
export const redeemPoints = async (req: Request, res: Response) => {
  try {
    console.log(`[RewardsAPI] Redeeming reward points...`);
    const userId = (req as any).user?.id;
    if (!userId) {
      console.warn(`[RewardsAPI] ❌ Unauthorized request - no user ID found`);
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const { rewardId, pointsCost } = req.body;
    console.log(`[RewardsAPI] User ID: ${userId}`);
    console.log(`[RewardsAPI] Reward ID: ${rewardId}, Points cost: ${pointsCost}`);

    // Validate redemption request
    if (!rewardId || !pointsCost) {
      console.warn(`[RewardsAPI] ❌ Missing required fields`);
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: rewardId, pointsCost',
      });
    }

    console.log(`[RewardsAPI] Fetching user...`);
    const user = await User.findById(userId);
    if (!user) {
      console.warn(`[RewardsAPI] ❌ User not found: ${userId}`);
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const currentPoints = (user as any).points || 0;
    console.log(`[RewardsAPI] User current points: ${currentPoints}, Required: ${pointsCost}`);

    if (currentPoints < pointsCost) {
      console.warn(`[RewardsAPI] ❌ Insufficient points - Current: ${currentPoints}, Required: ${pointsCost}`);
      return res.status(400).json({
        success: false,
        message: 'Insufficient points',
        currentPoints,
        requiredPoints: pointsCost,
      });
    }

    console.log(`[RewardsAPI] ✅ Sufficient points! Processing redemption...`);
    (user as any).points = currentPoints - pointsCost;
    const newPoints = (user as any).points;

    console.log(`[RewardsAPI] Saving user...`);
    await user.save();

    console.log(`[RewardsAPI] ✅ Redemption completed successfully!`);
    console.log(`[RewardsAPI] Points deducted: ${pointsCost}, Remaining: ${newPoints}`);

    res.json({
      success: true,
      data: {
        rewardId,
        pointsDeducted: pointsCost,
        remainingPoints: newPoints,
        message: 'Reward redeemed successfully',
      },
    });
  } catch (error: any) {
    console.error('[RewardsAPI] ❌ Error redeeming points:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to redeem points',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};
