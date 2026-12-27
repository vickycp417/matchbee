import { Gamification, IGamification } from '../../models/Gamification';

/**
 * Rewards Service
 * Handles reward distribution, badge management, and point calculations
 */

interface RewardRequest {
  userId: string;
  action: 'swipe' | 'match' | 'message' | 'daily_login' | 'challenge_complete';
  basePoints: number;
  metadata?: Record<string, any>;
}

interface RewardResponse {
  success: boolean;
  pointsAwarded: number;
  totalPoints: number;
  badgesEarned: string[];
  levelUp: boolean;
  newLevel?: number;
}

/**
 * Award points to user for an action
 */
export const awardPoints = async (
  request: RewardRequest
): Promise<RewardResponse> => {
  try {
    const { userId, action, basePoints, metadata } = request;

    // Get or create gamification record
    let gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      gamification = new Gamification({
        userId,
        points: 0,
        level: 1,
        badges: [],
        challenges: [],
        stats: {
          totalSwipes: 0,
          totalMatches: 0,
          totalMessages: 0,
          streakDays: 0
        }
      });
    }

    // Track initial state
    const initialPoints = gamification.points;
    const initialLevel = gamification.level;
    const badgesEarned: string[] = [];

    // Calculate points with multipliers
    let pointsToAward = basePoints;

    // Apply streak multiplier if applicable
    if (metadata?.streakMultiplier) {
      pointsToAward = Math.floor(pointsToAward * metadata.streakMultiplier);
    }

    // Add points
    gamification.points += pointsToAward;

    // Update stats based on action
    switch (action) {
      case 'swipe':
        gamification.stats.totalSwipes += 1;
        break;
      case 'match':
        gamification.stats.totalMatches += 1;
        break;
      case 'message':
        gamification.stats.totalMessages += 1;
        break;
      case 'daily_login':
        gamification.stats.streakDays += 1;
        break;
    }

    // Check for level up (every 100 points = 1 level)
    const newLevel = Math.floor(gamification.points / 100) + 1;
    const leveledUp = newLevel > gamification.level;

    if (leveledUp) {
      gamification.level = newLevel;
      badgesEarned.push(`level_${newLevel}`);
    }

    // Check for badge eligibility
    const newBadges = await checkBadgeEligibility(gamification);
    for (const badge of newBadges) {
      if (!gamification.badges.includes(badge)) {
        gamification.badges.push(badge);
        badgesEarned.push(badge);
      }
    }

    // Save updated gamification
    await gamification.save();

    return {
      success: true,
      pointsAwarded: pointsToAward,
      totalPoints: gamification.points,
      badgesEarned,
      levelUp: leveledUp,
      newLevel: leveledUp ? newLevel : undefined
    };
  } catch (error) {
    console.error('[Worker Service] Error awarding points:', error);
    throw error;
  }
};

/**
 * Check if user is eligible for any badges
 */
const checkBadgeEligibility = async (
  gamification: IGamification
): Promise<string[]> => {
  const badges: string[] = [];

  // Badge for 10 swipes
  if (
    gamification.stats.totalSwipes >= 10 &&
    !gamification.badges.includes('swiper_10')
  ) {
    badges.push('swiper_10');
  }

  // Badge for 50 swipes
  if (
    gamification.stats.totalSwipes >= 50 &&
    !gamification.badges.includes('swiper_50')
  ) {
    badges.push('swiper_50');
  }

  // Badge for first match
  if (
    gamification.stats.totalMatches >= 1 &&
    !gamification.badges.includes('first_match')
  ) {
    badges.push('first_match');
  }

  // Badge for 5 matches
  if (
    gamification.stats.totalMatches >= 5 &&
    !gamification.badges.includes('matchmaker_5')
  ) {
    badges.push('matchmaker_5');
  }

  // Badge for 100 messages
  if (
    gamification.stats.totalMessages >= 100 &&
    !gamification.badges.includes('chatter_100')
  ) {
    badges.push('chatter_100');
  }

  // Badge for 7-day streak
  if (
    gamification.stats.streakDays >= 7 &&
    !gamification.badges.includes('streak_7')
  ) {
    badges.push('streak_7');
  }

  return badges;
};

/**
 * Award badge to user
 */
export const awardBadge = async (
  userId: string,
  badgeId: string
): Promise<boolean> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return false;
    }

    if (gamification.badges.includes(badgeId)) {
      return false; // Badge already awarded
    }

    gamification.badges.push(badgeId);
    await gamification.save();

    return true;
  } catch (error) {
    console.error('[Worker Service] Error awarding badge:', error);
    throw error;
  }
};

/**
 * Get user's badges
 */
export const getUserBadges = async (userId: string): Promise<string[]> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return [];
    }

    return gamification.badges;
  } catch (error) {
    console.error('[Worker Service] Error getting user badges:', error);
    throw error;
  }
};

/**
 * Get user's current level
 */
export const getUserLevel = async (userId: string): Promise<number> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return 1;
    }

    return gamification.level;
  } catch (error) {
    console.error('[Worker Service] Error getting user level:', error);
    throw error;
  }
};

/**
 * Get user's current points
 */
export const getUserPoints = async (userId: string): Promise<number> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return 0;
    }

    return gamification.points;
  } catch (error) {
    console.error('[Worker Service] Error getting user points:', error);
    throw error;
  }
};

/**
 * Get user's stats
 */
export const getUserStats = async (
  userId: string
): Promise<{
  totalSwipes: number;
  totalMatches: number;
  totalMessages: number;
  streakDays: number;
} | null> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return null;
    }

    return gamification.stats;
  } catch (error) {
    console.error('[Worker Service] Error getting user stats:', error);
    throw error;
  }
};

/**
 * Reset daily stats for all users
 */
export const resetDailyStatsForAllUsers = async (): Promise<{
  updated: number;
  errors: number;
}> => {
  try {
    const stats = { updated: 0, errors: 0 };

    const allUsers = await Gamification.find({});

    for (const user of allUsers) {
      try {
        // Reset streak if no activity today
        user.stats.streakDays = 0;
        await user.save();
        stats.updated++;
      } catch (error) {
        console.error(`Error resetting stats for user ${user.userId}:`, error);
        stats.errors++;
      }
    }

    return stats;
  } catch (error) {
    console.error('[Worker Service] Error resetting daily stats:', error);
    throw error;
  }
};

/**
 * Get leaderboard (top users by points)
 */
export const getLeaderboard = async (
  limit: number = 10
): Promise<
  Array<{
    userId: string;
    points: number;
    level: number;
    badges: number;
  }>
> => {
  try {
    const topUsers = await Gamification.find({})
      .sort({ points: -1 })
      .limit(limit)
      .select('userId points level badges');

    return topUsers.map((user) => ({
      userId: user.userId,
      points: user.points,
      level: user.level,
      badges: user.badges.length
    }));
  } catch (error) {
    console.error('[Worker Service] Error getting leaderboard:', error);
    throw error;
  }
};
