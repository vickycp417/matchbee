import { BaseGamificationService } from './baseService';
import { IWeeklyMilestoneService, WeeklyProgress, WeeklyMilestone, PointTransaction } from './interfaces';
import { PointsService } from './pointsService';
import UserGamification, { IUserGamification } from '../../../models/UserGamification';
import mongoose from 'mongoose';

/**
 * Weekly Milestone Service
 * Handles weekly goals and milestone rewards
 */
export class WeeklyMilestoneService extends BaseGamificationService implements IWeeklyMilestoneService {
  private pointsService: PointsService;

  // Weekly milestone definitions
  private static readonly WEEKLY_MILESTONES = {
    CONSECUTIVE_LOGINS: { target: 7, reward: 100, name: 'Weekly Login Streak' },
    MATCHES: { target: 10, reward: 150, name: '10 Matches This Week' },
    CONVERSATIONS: { target: 5, reward: 80, name: '5 Conversations Started' },
    LIKES_RECEIVED: { target: 20, reward: 120, name: '20 Likes Received' },
    MEDIA_UPLOADED: { target: 5, reward: 200, name: '5 Photos/Videos Uploaded' },
    PROFILE_VIEWS: { target: 50, reward: 100, name: '50 Profile Views' }
  };

  constructor(pointsService: PointsService) {
    super('WeeklyMilestoneService');
    this.pointsService = pointsService;
  }

  /**
   * Check and award weekly milestones for a user
   */
  async checkAndAwardWeeklyMilestones(userId: string): Promise<PointTransaction[]> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      // Check if we need to reset weekly progress
      if (userGamification.needsWeeklyReset()) {
        await this.resetWeeklyProgress(userId);
        return []; // No milestones to award after reset
      }

      const weeklyProgress = userGamification.weeklyProgress;
      const awardedTransactions: PointTransaction[] = [];

      // Check each milestone
      for (const [milestoneKey, milestoneConfig] of Object.entries(WeeklyMilestoneService.WEEKLY_MILESTONES)) {
        const currentValue = this.getCurrentMilestoneValue(weeklyProgress, milestoneKey);
        
        if (currentValue >= milestoneConfig.target) {
          // Check if milestone already awarded this week
          const alreadyAwarded = await this.isMilestoneAlreadyAwarded(userId, milestoneKey);
          
          if (!alreadyAwarded) {
            // Award milestone
            const transaction = await this.pointsService.awardPoints(
              userId,
              milestoneConfig.reward,
              `Weekly milestone: ${milestoneConfig.name}`,
              {
                milestoneType: milestoneKey,
                target: milestoneConfig.target,
                achieved: currentValue,
                weekStartDate: weeklyProgress.weekStartDate
              }
            );

            awardedTransactions.push(transaction);
            
            this.log('info', `Awarded weekly milestone to user ${userId}: ${milestoneConfig.name} (${milestoneConfig.reward} points)`);
          }
        }
      }

      return awardedTransactions;
    } catch (error) {
      throw this.handleError(error, 'checkAndAwardWeeklyMilestones');
    }
  }

  /**
   * Get user's weekly progress
   */
  async getWeeklyProgress(userId: string): Promise<WeeklyProgress> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      // Check if we need to reset weekly progress
      if (userGamification.needsWeeklyReset()) {
        await this.resetWeeklyProgress(userId);
        // Refresh the data after reset
        const refreshedGamification = await this.getUserGamificationProfile(userId);
        return this.buildWeeklyProgressResponse(refreshedGamification.weeklyProgress);
      }

      return this.buildWeeklyProgressResponse(userGamification.weeklyProgress);
    } catch (error) {
      throw this.handleError(error, 'getWeeklyProgress');
    }
  }

  /**
   * Update weekly progress for a specific metric
   */
  async updateWeeklyProgress(
    userId: string, 
    metric: 'matches' | 'conversationsStarted' | 'likesReceived' | 'mediaUploaded' | 'profileViews',
    increment: number = 1
  ): Promise<void> {
    this.ensureInitialized();
    this.validateRequired({ userId, metric }, ['userId', 'metric']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      // Check if we need to reset weekly progress
      if (userGamification.needsWeeklyReset()) {
        await this.resetWeeklyProgress(userId);
        // Refresh the gamification object
        const refreshedGamification = await this.getUserGamificationProfile(userId);
        refreshedGamification.weeklyProgress[metric] += increment;
        await refreshedGamification.save();
      } else {
        userGamification.weeklyProgress[metric] += increment;
        await userGamification.save();
      }

      this.log('info', `Updated weekly ${metric} for user ${userId}: +${increment}`);

      // Check if this update completes any milestones
      await this.checkAndAwardWeeklyMilestones(userId);
    } catch (error) {
      throw this.handleError(error, 'updateWeeklyProgress');
    }
  }

  /**
   * Update consecutive login count
   */
  async updateConsecutiveLogins(userId: string): Promise<void> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      // Check if we need to reset weekly progress
      if (userGamification.needsWeeklyReset()) {
        await this.resetWeeklyProgress(userId);
        // Start fresh with 1 login
        const refreshedGamification = await this.getUserGamificationProfile(userId);
        refreshedGamification.weeklyProgress.consecutiveLogins = 1;
        await refreshedGamification.save();
      } else {
        // Check if user already logged in today
        const today = new Date();
        const lastLoginStreak = userGamification.streaks.login.lastActivity;
        const daysDiff = this.getDaysDifference(lastLoginStreak, today);

        if (daysDiff === 1) {
          // Consecutive day login
          userGamification.weeklyProgress.consecutiveLogins += 1;
          await userGamification.save();
        } else if (daysDiff === 0) {
          // Same day - no change
          return;
        } else {
          // Login streak broken - reset consecutive logins
          userGamification.weeklyProgress.consecutiveLogins = 1;
          await userGamification.save();
        }
      }

      this.log('info', `Updated consecutive logins for user ${userId}`);

      // Check if this completes the weekly login milestone
      await this.checkAndAwardWeeklyMilestones(userId);
    } catch (error) {
      throw this.handleError(error, 'updateConsecutiveLogins');
    }
  }

  /**
   * Get weekly leaderboard (top performers)
   */
  async getWeeklyLeaderboard(limit: number = 10): Promise<{
    userId: string;
    totalPoints: number;
    milestonesCompleted: number;
    weeklyProgress: WeeklyProgress;
  }[]> {
    this.ensureInitialized();

    try {
      const startOfWeek = this.getStartOfWeek();
      
      // Get users with the most weekly activity
      const topUsers = await UserGamification
        .find({
          'weeklyProgress.weekStartDate': { $gte: startOfWeek }
        })
        .sort({
          'weeklyProgress.matches': -1,
          'weeklyProgress.conversationsStarted': -1,
          'weeklyProgress.mediaUploaded': -1
        })
        .limit(limit)
        .lean();

      const leaderboard = await Promise.all(
        topUsers.map(async (user) => {
          const weeklyProgress = this.buildWeeklyProgressResponse(user.weeklyProgress);
          const milestonesCompleted = weeklyProgress.milestones.filter(m => m.completed).length;
          
          // Calculate total weekly points (simplified)
          const totalPoints = milestonesCompleted * 100; // Rough estimate

          return {
            userId: user.userId.toString(),
            totalPoints,
            milestonesCompleted,
            weeklyProgress
          };
        })
      );

      return leaderboard.sort((a, b) => b.totalPoints - a.totalPoints);
    } catch (error) {
      throw this.handleError(error, 'getWeeklyLeaderboard');
    }
  }

  /**
   * Get weekly statistics for analytics
   */
  async getWeeklyStatistics(): Promise<{
    totalActiveUsers: number;
    milestonesCompleted: number;
    averageProgress: {
      matches: number;
      conversations: number;
      mediaUploads: number;
      profileViews: number;
    };
    topMilestone: string;
  }> {
    this.ensureInitialized();

    try {
      const startOfWeek = this.getStartOfWeek();
      
      const stats = await UserGamification.aggregate([
        {
          $match: {
            'weeklyProgress.weekStartDate': { $gte: startOfWeek }
          }
        },
        {
          $group: {
            _id: null,
            totalUsers: { $sum: 1 },
            avgMatches: { $avg: '$weeklyProgress.matches' },
            avgConversations: { $avg: '$weeklyProgress.conversationsStarted' },
            avgMediaUploads: { $avg: '$weeklyProgress.mediaUploaded' },
            avgProfileViews: { $avg: '$weeklyProgress.profileViews' },
            totalMatches: { $sum: '$weeklyProgress.matches' },
            totalConversations: { $sum: '$weeklyProgress.conversationsStarted' },
            totalMediaUploads: { $sum: '$weeklyProgress.mediaUploaded' }
          }
        }
      ]);

      const result = stats[0] || {
        totalUsers: 0,
        avgMatches: 0,
        avgConversations: 0,
        avgMediaUploads: 0,
        avgProfileViews: 0,
        totalMatches: 0,
        totalConversations: 0,
        totalMediaUploads: 0
      };

      // Determine top milestone (simplified)
      let topMilestone = 'matches';
      if (result.totalConversations > result.totalMatches) topMilestone = 'conversations';
      if (result.totalMediaUploads > result.totalConversations) topMilestone = 'media_uploads';

      return {
        totalActiveUsers: result.totalUsers,
        milestonesCompleted: 0, // Would need to query transactions for accurate count
        averageProgress: {
          matches: Math.round(result.avgMatches * 100) / 100,
          conversations: Math.round(result.avgConversations * 100) / 100,
          mediaUploads: Math.round(result.avgMediaUploads * 100) / 100,
          profileViews: Math.round(result.avgProfileViews * 100) / 100
        },
        topMilestone
      };
    } catch (error) {
      throw this.handleError(error, 'getWeeklyStatistics');
    }
  }

  // ============================================================================
  // PRIVATE HELPER METHODS
  // ============================================================================

  /**
   * Get or create user gamification profile
   */
  private async getUserGamificationProfile(userId: string): Promise<IUserGamification> {
    let userGamification = await UserGamification.findOne({
      userId: new mongoose.Types.ObjectId(userId)
    });

    if (!userGamification) {
      userGamification = new UserGamification({
        userId: new mongoose.Types.ObjectId(userId),
        weeklyProgress: {
          weekStartDate: this.getStartOfWeek(),
          consecutiveLogins: 0,
          matches: 0,
          conversationsStarted: 0,
          likesReceived: 0,
          mediaUploaded: 0,
          profileViews: 0,
          megaChallengesCompleted: 0
        }
      });
      await userGamification.save();
    }

    return userGamification;
  }

  /**
   * Reset weekly progress for a user
   */
  private async resetWeeklyProgress(userId: string): Promise<void> {
    const userGamification = await UserGamification.findOne({
      userId: new mongoose.Types.ObjectId(userId)
    });

    if (userGamification) {
      userGamification.weeklyProgress = {
        weekStartDate: this.getStartOfWeek(),
        consecutiveLogins: 0,
        matches: 0,
        conversationsStarted: 0,
        likesReceived: 0,
        mediaUploaded: 0,
        profileViews: 0,
        megaChallengesCompleted: 0
      };

      await userGamification.save();
      this.log('info', `Reset weekly progress for user ${userId}`);
    }
  }

  /**
   * Get start of current week (Monday)
   */
  private getStartOfWeek(): Date {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
    const monday = new Date(now.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    return monday;
  }

  /**
   * Get current value for a milestone
   */
  private getCurrentMilestoneValue(weeklyProgress: any, milestoneKey: string): number {
    switch (milestoneKey) {
      case 'CONSECUTIVE_LOGINS':
        return weeklyProgress.consecutiveLogins;
      case 'MATCHES':
        return weeklyProgress.matches;
      case 'CONVERSATIONS':
        return weeklyProgress.conversationsStarted;
      case 'LIKES_RECEIVED':
        return weeklyProgress.likesReceived;
      case 'MEDIA_UPLOADED':
        return weeklyProgress.mediaUploaded;
      case 'PROFILE_VIEWS':
        return weeklyProgress.profileViews;
      default:
        return 0;
    }
  }

  /**
   * Check if milestone was already awarded this week
   */
  private async isMilestoneAlreadyAwarded(userId: string, milestoneKey: string): Promise<boolean> {
    const startOfWeek = this.getStartOfWeek();
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 7);

    // Query point transactions for this milestone this week
    const PointTransactionModel = (await import('../../../models/PointTransaction')).default;
    
    const existingTransaction = await PointTransactionModel.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      'metadata.milestoneType': milestoneKey,
      createdAt: {
        $gte: startOfWeek,
        $lt: endOfWeek
      }
    });

    return !!existingTransaction;
  }

  /**
   * Build weekly progress response with milestone status
   */
  private buildWeeklyProgressResponse(weeklyProgress: any): WeeklyProgress {
    const milestones: WeeklyMilestone[] = Object.entries(WeeklyMilestoneService.WEEKLY_MILESTONES).map(
      ([key, config]) => ({
        type: key,
        target: config.target,
        current: this.getCurrentMilestoneValue(weeklyProgress, key),
        reward: config.reward,
        completed: this.getCurrentMilestoneValue(weeklyProgress, key) >= config.target
      })
    );

    return {
      consecutiveLogins: weeklyProgress.consecutiveLogins,
      matches: weeklyProgress.matches,
      conversationsStarted: weeklyProgress.conversationsStarted,
      likesReceived: weeklyProgress.likesReceived,
      mediaUploaded: weeklyProgress.mediaUploaded,
      profileViews: weeklyProgress.profileViews,
      weekStartDate: weeklyProgress.weekStartDate,
      milestones
    };
  }

  /**
   * Calculate days difference between two dates
   */
  private getDaysDifference(date1: Date, date2: Date): number {
    const oneDay = 24 * 60 * 60 * 1000;
    const firstDate = new Date(date1.getFullYear(), date1.getMonth(), date1.getDate());
    const secondDate = new Date(date2.getFullYear(), date2.getMonth(), date2.getDate());
    
    return Math.round(Math.abs((firstDate.getTime() - secondDate.getTime()) / oneDay));
  }

  /**
   * Health check implementation
   */
  protected async onHealthCheck(): Promise<boolean> {
    try {
      // Test database connectivity
      await UserGamification.findOne().limit(1);
      
      // Test points service dependency
      return await this.pointsService.healthCheck();
    } catch (error) {
      this.log('error', 'Health check failed', error);
      return false;
    }
  }
}