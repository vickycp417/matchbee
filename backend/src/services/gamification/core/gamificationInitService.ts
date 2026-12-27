import { BaseGamificationService } from './baseService';
import UserGamification, { IUserGamification } from '../../../models/UserGamification';
import User, { IUser } from '../../../models/User';
import mongoose from 'mongoose';

/**
 * Gamification Initialization Service
 * Handles initialization of gamification profiles for new and existing users
 */
export class GamificationInitService extends BaseGamificationService {

  constructor() {
    super('GamificationInitService');
  }

  /**
   * Initialize gamification profile for a new user
   */
  async initializeUserGamification(userId: string) {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      // Check if gamification profile already exists
      const existingProfile = await UserGamification.findOne({ userId });
      if (existingProfile) {
        console.log(`Gamification profile already exists for user ${userId}`);
        return existingProfile;
      }

      // Create new gamification profile with default values
      const gamificationProfile = new UserGamification({
        userId: new mongoose.Types.ObjectId(userId),
        points: {
          current: 0,
          lifetime: 0,
          spent: 0,
          lastEarned: new Date()
        },
        swipes: {
          freeRemaining: 30, // Start with full daily allocation
          purchasedRemaining: 0,
          lastReset: new Date(),
          totalPurchased: 0
        },
        streaks: {
          login: {
            current: 0,
            longest: 0,
            lastActivity: new Date(),
            multiplier: 1,
            nextMilestone: 3
          },
          challenges: {
            current: 0,
            longest: 0,
            lastActivity: new Date(),
            multiplier: 1,
            nextMilestone: 3
          },
          quiz: {
            current: 0,
            longest: 0,
            lastActivity: new Date(),
            multiplier: 1,
            nextMilestone: 3
          },
          content: {
            current: 0,
            longest: 0,
            lastActivity: new Date(),
            multiplier: 1,
            nextMilestone: 3
          }
        },
        dailyActivity: [],
        weeklyProgress: {
          weekStartDate: this.getWeekStartDate(),
          consecutiveLogins: 0,
          matches: 0,
          conversationsStarted: 0,
          likesReceived: 0,
          mediaUploaded: 0,
          profileViews: 0,
          megaChallengesCompleted: 0
        },
        preferences: {
          challengeDifficulty: 'adaptive',
          notificationsEnabled: true,
          preferredModes: [],
          autoSpendPoints: false,
          emergencySwipePreference: 'any'
        },
        emergencySwipeUsage: {
          ads: {
            used: 0,
            lastUsed: new Date(),
            cooldownUntil: undefined
          },
          miniChallenges: {
            used: 0,
            lastUsed: new Date(),
            cooldownUntil: undefined
          },
          contentUploads: {
            used: 0,
            lastUsed: new Date(),
            cooldownUntil: undefined
          },
          referrals: {
            used: 0,
            lastUsed: new Date(),
            totalReferrals: 0
          }
        },
        statistics: {
          totalChallengesCompleted: 0,
          totalQuizzesAnswered: 0,
          totalQuizzesCorrect: 0,
          totalContentUploaded: 0,
          totalEmergencySwipesUsed: 0,
          averageDailyPoints: 0,
          bestStreakDay: new Date(),
          joinedGamificationDate: new Date()
        }
      });

      await gamificationProfile.save();
      console.log(`Gamification profile initialized for user ${userId}`);

      return gamificationProfile;

    } catch (error) {
      throw this.handleError(error, 'initializeUserGamification');
    }
  }

  /**
   * Migrate existing users to gamification system
   */
  async migrateExistingUsers(): Promise<{ migrated: number; skipped: number; errors: number }> {
    this.ensureInitialized();

    try {
      const stats = { migrated: 0, skipped: 0, errors: 0 };

      // Get all users who don't have gamification profiles
      const usersWithoutGamification = await User.aggregate([
        {
          $lookup: {
            from: 'usergamifications',
            localField: '_id',
            foreignField: 'userId',
            as: 'gamification'
          }
        },
        {
          $match: {
            'gamification': { $size: 0 }
          }
        },
        {
          $project: {
            _id: 1,
            email: 1,
            name: 1,
            createdAt: 1
          }
        }
      ]);

      console.log(`Found ${usersWithoutGamification.length} users without gamification profiles`);

      // Process users in batches to avoid memory issues
      const batchSize = 100;
      for (let i = 0; i < usersWithoutGamification.length; i += batchSize) {
        const batch = usersWithoutGamification.slice(i, i + batchSize);

        await Promise.all(batch.map(async (user) => {
          try {
            await this.initializeUserGamification(user._id.toString());
            stats.migrated++;
          } catch (error) {
            console.error(`Failed to migrate user ${user._id}:`, error);
            stats.errors++;
          }
        }));

        // Log progress
        console.log(`Migrated ${Math.min(i + batchSize, usersWithoutGamification.length)} / ${usersWithoutGamification.length} users`);
      }

      console.log(`Migration completed: ${stats.migrated} migrated, ${stats.skipped} skipped, ${stats.errors} errors`);
      return stats;

    } catch (error) {
      throw this.handleError(error, 'migrateExistingUsers');
    }
  }

  /**
   * Check if user has gamification profile
   */
  async hasGamificationProfile(userId: string): Promise<boolean> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const profile = await UserGamification.findOne({ userId });
      return !!profile;
    } catch (error) {
      throw this.handleError(error, 'hasGamificationProfile');
    }
  }

  /**
   * Get or create gamification profile for user
   */
  async getOrCreateGamificationProfile(userId: string) {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      let profile = await UserGamification.findOne({ userId });

      if (!profile) {
        profile = await this.initializeUserGamification(userId);
      }

      return profile;
    } catch (error) {
      throw this.handleError(error, 'getOrCreateGamificationProfile');
    }
  }

  /**
   * Award welcome bonus to new users
   */
  async awardWelcomeBonus(userId: string): Promise<void> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const profile = await this.getOrCreateGamificationProfile(userId);

      // Award welcome bonus if not already awarded
      if (profile.points.lifetime === 0) {
        const welcomeBonus = 100; // 100 points welcome bonus

        profile.points.current = Math.min(profile.points.current + welcomeBonus, 1000);
        profile.points.lifetime += welcomeBonus;
        profile.points.lastEarned = new Date();

        // Add to today's activity
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        let todayActivity = profile.dailyActivity.find(activity => {
          const activityDate = new Date(activity.date);
          activityDate.setHours(0, 0, 0, 0);
          return activityDate.getTime() === today.getTime();
        });

        if (!todayActivity) {
          todayActivity = {
            date: today,
            pointsEarned: 0,
            challengesCompleted: 0,
            quizCompleted: false,
            contentUploaded: 0,
            swipesPurchased: 0,
            loginRewardClaimed: false,
            bioUpdateRewardClaimed: false,
            profileCompletionRewardClaimed: false
          };
          profile.dailyActivity.push(todayActivity);
        }

        todayActivity.pointsEarned += welcomeBonus;

        await profile.save();
        console.log(`Awarded ${welcomeBonus} welcome bonus points to user ${userId}`);
      }

    } catch (error) {
      throw this.handleError(error, 'awardWelcomeBonus');
    }
  }

  /**
   * Get start of current week (Monday)
   */
  private getWeekStartDate(): Date {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Sunday = 0, Monday = 1

    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - daysToMonday);
    weekStart.setHours(0, 0, 0, 0);

    return weekStart;
  }

  /**
   * Reset daily swipes for all users (called by cron job)
   */
  async resetDailySwipesForAllUsers(): Promise<{ reset: number; errors: number }> {
    this.ensureInitialized();

    try {
      const stats = { reset: 0, errors: 0 };

      // Find all users who need daily reset
      const usersNeedingReset = await UserGamification.find({
        $expr: {
          $ne: [
            { $dayOfYear: '$swipes.lastReset' },
            { $dayOfYear: new Date() }
          ]
        }
      });

      console.log(`Found ${usersNeedingReset.length} users needing daily swipe reset`);

      // Reset swipes for each user
      for (const profile of usersNeedingReset) {
        try {
          profile.swipes.freeRemaining = 30;
          profile.swipes.lastReset = new Date();
          await profile.save();
          stats.reset++;
        } catch (error) {
          console.error(`Failed to reset swipes for user ${profile.userId}:`, error);
          stats.errors++;
        }
      }

      console.log(`Daily swipe reset completed: ${stats.reset} reset, ${stats.errors} errors`);
      return stats;

    } catch (error) {
      throw this.handleError(error, 'resetDailySwipesForAllUsers');
    }
  }
  /**
   * Award points to user (admin action)
   */
  async awardAdminPoints(
    userId: string,
    points: number,
    reason: string,
    metadata: any = {}
  ): Promise<any> {
    this.ensureInitialized();
    this.validateRequired({ userId, points, reason }, ['userId', 'points', 'reason']);

    try {
      const profile = await this.getOrCreateGamificationProfile(userId);

      // Check if user can receive more points
      if (profile.points.current >= 1000) {
        throw new Error('User has reached maximum point limit (1000 points)');
      }

      // Calculate actual points to award (don't exceed limit)
      const actualPoints = Math.min(points, 1000 - profile.points.current);

      // Update profile
      profile.points.current += actualPoints;
      profile.points.lifetime += actualPoints;
      profile.points.lastEarned = new Date();

      await profile.save();

      // Create transaction record
      const PointTransaction = (await import('../../../models/PointTransaction')).default;
      await PointTransaction.create({
        userId: new mongoose.Types.ObjectId(userId),
        type: 'earned',
        amount: actualPoints,
        reason: `admin_award: ${reason}`,
        category: 'admin_action',
        metadata: {
          adminAction: true,
          originalAmount: points,
          ...metadata
        },
        balanceBefore: profile.points.current - actualPoints,
        balanceAfter: profile.points.current,
        timestamp: new Date()
      });

      this.log('info', `Admin awarded ${actualPoints} points to user ${userId} for: ${reason}`);

      return {
        pointsAwarded: actualPoints,
        newBalance: profile.points.current,
        reason,
        metadata
      };

    } catch (error) {
      this.log('error', `Failed to award admin points to user ${userId}: ${error}`);
      throw error;
    }
  }

  /**
   * Award existing user bonus (smaller than new user bonus)
   */
  async awardExistingUserBonus(userId: string): Promise<void> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const profile = await this.getOrCreateGamificationProfile(userId);

      // Award smaller bonus for existing users (50 points vs 100 for new users)
      const bonusPoints = 50;

      if (profile.points.current + bonusPoints <= 1000) {
        profile.points.current += bonusPoints;
        profile.points.lifetime += bonusPoints;
        profile.points.lastEarned = new Date();

        await profile.save();

        // Create transaction record
        const PointTransaction = (await import('../../../models/PointTransaction')).default;
        await PointTransaction.create({
          userId: new mongoose.Types.ObjectId(userId),
          type: 'earned',
          amount: bonusPoints,
          reason: 'existing_user_migration_bonus',
          category: 'bonus',
          metadata: {
            migrationBonus: true,
            userType: 'existing'
          },
          balanceBefore: profile.points.current - bonusPoints,
          balanceAfter: profile.points.current,
          timestamp: new Date()
        });

        this.log('info', `Awarded existing user bonus of ${bonusPoints} points to user ${userId}`);
      }

    } catch (error) {
      this.log('error', `Failed to award existing user bonus to user ${userId}: ${error}`);
      throw error;
    }
  }

  /**
   * Reset daily swipes for a specific user
   */
  async resetDailySwipes(userId: string): Promise<void> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const profile = await UserGamification.findOne({ userId });

      if (!profile) {
        throw new Error('Gamification profile not found');
      }

      profile.swipes.freeRemaining = 30;
      profile.swipes.lastReset = new Date();

      await profile.save();

      this.log('info', `Reset daily swipes for user ${userId}`);

    } catch (error) {
      this.log('error', `Failed to reset daily swipes for user ${userId}: ${error}`);
      throw error;
    }
  }
}

// Export singleton instance
export const gamificationInitService = new GamificationInitService();