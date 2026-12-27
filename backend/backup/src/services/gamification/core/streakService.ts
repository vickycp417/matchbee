import { BaseGamificationService } from './baseService';
import { 
  IStreakService, 
  StreakUpdate, 
  UserStreaks, 
  StreakType, 
  StreakProtection 
} from './interfaces';
import { PointsService } from './pointsService';
import UserGamification, { IUserGamification } from '../../../models/UserGamification';
import mongoose from 'mongoose';

/**
 * Streak Management Service
 * Handles all types of streaks and their bonuses
 */
export class StreakService extends BaseGamificationService implements IStreakService {
  private pointsService: PointsService;

  // Streak milestone bonuses
  private static readonly STREAK_BONUSES = {
    login: {
      3: 50,   // 3 day streak bonus
      7: 150,  // 7 day streak bonus
      14: 300, // 14 day streak bonus
      30: 500  // 30 day streak bonus
    },
    challenges: {
      3: 50,
      7: 150,
      14: 300,
      30: 500
    },
    quiz: {
      3: 20,   // Quiz streaks have smaller bonuses
      7: 50,
      14: 100,
      30: 200
    },
    content: {
      3: 40,   // Content upload streaks
      7: 100,
      14: 200,
      30: 400
    }
  };

  // Streak multipliers for ongoing rewards
  private static readonly STREAK_MULTIPLIERS = {
    3: 1.1,   // 10% bonus
    7: 1.25,  // 25% bonus
    14: 1.5,  // 50% bonus
    30: 2.0   // 100% bonus
  };

  constructor(pointsService: PointsService) {
    super('StreakService');
    this.pointsService = pointsService;
  }

  /**
   * Update login streak and award bonuses
   */
  async updateLoginStreak(userId: string): Promise<StreakUpdate> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const streakData = userGamification.streaks.login;
      
      const now = new Date();
      const lastActivity = new Date(streakData.lastActivity);
      const daysDiff = this.getDaysDifference(lastActivity, now);

      let newStreak = streakData.current;
      let bonusAwarded = 0;
      let milestoneReached: number | undefined;

      if (daysDiff === 0) {
        // Same day - no change to streak
        this.log('info', `Login streak unchanged for user ${userId}: ${newStreak} days`);
      } else if (daysDiff === 1) {
        // Consecutive day - increment streak
        newStreak = streakData.current + 1;
        streakData.current = newStreak;
        streakData.lastActivity = now;
        
        // Update longest streak if needed
        if (newStreak > streakData.longest) {
          streakData.longest = newStreak;
        }

        // Check for milestone bonus
        const milestone = this.getStreakMilestone(newStreak);
        if (milestone && StreakService.STREAK_BONUSES.login[milestone as keyof typeof StreakService.STREAK_BONUSES.login]) {
          bonusAwarded = StreakService.STREAK_BONUSES.login[milestone as keyof typeof StreakService.STREAK_BONUSES.login];
          milestoneReached = milestone;
          
          // Award milestone bonus
          await this.pointsService.awardPoints(
            userId,
            bonusAwarded,
            `Login streak milestone bonus (${milestone} days)`,
            {
              streakType: 'login',
              milestone,
              streakLength: newStreak
            }
          );
        }

        // Update multiplier and next milestone
        streakData.multiplier = this.calculateStreakMultiplier(newStreak);
        streakData.nextMilestone = this.getNextMilestone(newStreak);

        this.log('info', `Login streak updated for user ${userId}: ${newStreak} days (bonus: ${bonusAwarded})`);
      } else {
        // Streak broken - reset to 1
        const previousStreak = streakData.current;
        newStreak = 1;
        streakData.current = newStreak;
        streakData.lastActivity = now;
        streakData.multiplier = 1;
        streakData.nextMilestone = 3;

        this.log('info', `Login streak reset for user ${userId}: ${previousStreak} -> ${newStreak} days`);
      }

      await userGamification.save();

      return {
        streakType: 'login',
        previousStreak: streakData.current === newStreak ? newStreak - 1 : streakData.current,
        current: newStreak,
        newStreak,
        longest: streakData.longest,
        lastActivity: streakData.lastActivity,
        bonusAwarded,
        milestoneReached
      };
    } catch (error) {
      throw this.handleError(error, 'updateLoginStreak');
    }
  }

  /**
   * Update challenge completion streak
   */
  async updateChallengeStreak(userId: string, completed: boolean): Promise<StreakUpdate> {
    this.ensureInitialized();
    this.validateRequired({ userId, completed }, ['userId', 'completed']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const streakData = userGamification.streaks.challenges;
      
      const now = new Date();
      const lastActivity = new Date(streakData.lastActivity);
      const daysDiff = this.getDaysDifference(lastActivity, now);

      let newStreak = streakData.current;
      let bonusAwarded = 0;
      let milestoneReached: number | undefined;

      if (completed) {
        if (daysDiff <= 1) {
          // Consecutive or same day completion
          if (daysDiff === 1) {
            newStreak = streakData.current + 1;
          }
          // If same day, streak stays the same but we update last activity
          
          streakData.current = newStreak;
          streakData.lastActivity = now;
          
          // Update longest streak if needed
          if (newStreak > streakData.longest) {
            streakData.longest = newStreak;
          }

          // Check for milestone bonus
          const milestone = this.getStreakMilestone(newStreak);
          if (milestone && daysDiff === 1 && StreakService.STREAK_BONUSES.challenges[milestone as keyof typeof StreakService.STREAK_BONUSES.challenges]) {
            bonusAwarded = StreakService.STREAK_BONUSES.challenges[milestone as keyof typeof StreakService.STREAK_BONUSES.challenges];
            milestoneReached = milestone;
            
            // Award milestone bonus
            await this.pointsService.awardPoints(
              userId,
              bonusAwarded,
              `Challenge streak milestone bonus (${milestone} days)`,
              {
                streakType: 'challenges',
                milestone,
                streakLength: newStreak
              }
            );
          }

          // Update multiplier and next milestone
          streakData.multiplier = this.calculateStreakMultiplier(newStreak);
          streakData.nextMilestone = this.getNextMilestone(newStreak);
        } else {
          // Streak broken - reset to 1
          newStreak = 1;
          streakData.current = newStreak;
          streakData.lastActivity = now;
          streakData.multiplier = 1;
          streakData.nextMilestone = 3;
        }
      } else {
        // Challenge not completed - check if streak should be broken
        if (daysDiff > 1) {
          // Streak broken
          const previousStreak = streakData.current;
          newStreak = 0;
          streakData.current = newStreak;
          streakData.multiplier = 1;
          streakData.nextMilestone = 3;
          
          this.log('info', `Challenge streak broken for user ${userId}: ${previousStreak} -> ${newStreak} days`);
        }
      }

      await userGamification.save();

      return {
        streakType: 'challenges',
        previousStreak: streakData.current === newStreak ? Math.max(0, newStreak - 1) : streakData.current,
        current: newStreak,
        newStreak,
        longest: streakData.longest,
        lastActivity: streakData.lastActivity,
        bonusAwarded,
        milestoneReached
      };
    } catch (error) {
      throw this.handleError(error, 'updateChallengeStreak');
    }
  }

  /**
   * Update quiz completion streak
   */
  async updateQuizStreak(userId: string, completed: boolean): Promise<StreakUpdate> {
    this.ensureInitialized();
    this.validateRequired({ userId, completed }, ['userId', 'completed']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const streakData = userGamification.streaks.quiz;
      
      const now = new Date();
      const lastActivity = new Date(streakData.lastActivity);
      const daysDiff = this.getDaysDifference(lastActivity, now);

      let newStreak = streakData.current;
      let bonusAwarded = 0;
      let milestoneReached: number | undefined;

      if (completed) {
        if (daysDiff === 0) {
          // Same day - no change to streak
          this.log('info', `Quiz already completed today for user ${userId}`);
        } else if (daysDiff === 1) {
          // Consecutive day - increment streak
          newStreak = streakData.current + 1;
          streakData.current = newStreak;
          streakData.lastActivity = now;
          
          // Update longest streak if needed
          if (newStreak > streakData.longest) {
            streakData.longest = newStreak;
          }

          // Check for milestone bonus
          const milestone = this.getStreakMilestone(newStreak);
          if (milestone && StreakService.STREAK_BONUSES.quiz[milestone as keyof typeof StreakService.STREAK_BONUSES.quiz]) {
            bonusAwarded = StreakService.STREAK_BONUSES.quiz[milestone as keyof typeof StreakService.STREAK_BONUSES.quiz];
            milestoneReached = milestone;
            
            // Award milestone bonus
            await this.pointsService.awardPoints(
              userId,
              bonusAwarded,
              `Quiz streak milestone bonus (${milestone} days)`,
              {
                streakType: 'quiz',
                milestone,
                streakLength: newStreak
              }
            );
          }

          // Update multiplier and next milestone
          streakData.multiplier = this.calculateStreakMultiplier(newStreak);
          streakData.nextMilestone = this.getNextMilestone(newStreak);
        } else {
          // Streak broken - reset to 1
          newStreak = 1;
          streakData.current = newStreak;
          streakData.lastActivity = now;
          streakData.multiplier = 1;
          streakData.nextMilestone = 3;
        }
      } else {
        // Quiz not completed - streak might be broken
        if (daysDiff > 1) {
          const previousStreak = streakData.current;
          newStreak = 0;
          streakData.current = newStreak;
          streakData.multiplier = 1;
          streakData.nextMilestone = 3;
          
          this.log('info', `Quiz streak broken for user ${userId}: ${previousStreak} -> ${newStreak} days`);
        }
      }

      await userGamification.save();

      return {
        streakType: 'quiz',
        previousStreak: streakData.current === newStreak ? Math.max(0, newStreak - 1) : streakData.current,
        current: newStreak,
        newStreak,
        longest: streakData.longest,
        lastActivity: streakData.lastActivity,
        bonusAwarded,
        milestoneReached
      };
    } catch (error) {
      throw this.handleError(error, 'updateQuizStreak');
    }
  }

  /**
   * Update content upload streak
   */
  async updateContentStreak(userId: string): Promise<StreakUpdate> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const streakData = userGamification.streaks.content;
      
      const now = new Date();
      const lastActivity = new Date(streakData.lastActivity);
      const daysDiff = this.getDaysDifference(lastActivity, now);

      let newStreak = streakData.current;
      let bonusAwarded = 0;
      let milestoneReached: number | undefined;

      if (daysDiff === 0) {
        // Same day - no change to streak
        this.log('info', `Content already uploaded today for user ${userId}`);
      } else if (daysDiff === 1) {
        // Consecutive day - increment streak
        newStreak = streakData.current + 1;
        streakData.current = newStreak;
        streakData.lastActivity = now;
        
        // Update longest streak if needed
        if (newStreak > streakData.longest) {
          streakData.longest = newStreak;
        }

        // Check for milestone bonus
        const milestone = this.getStreakMilestone(newStreak);
        if (milestone && StreakService.STREAK_BONUSES.content[milestone as keyof typeof StreakService.STREAK_BONUSES.content]) {
          bonusAwarded = StreakService.STREAK_BONUSES.content[milestone as keyof typeof StreakService.STREAK_BONUSES.content];
          milestoneReached = milestone;
          
          // Award milestone bonus
          await this.pointsService.awardPoints(
            userId,
            bonusAwarded,
            `Content upload streak milestone bonus (${milestone} days)`,
            {
              streakType: 'content',
              milestone,
              streakLength: newStreak
            }
          );
        }

        // Update multiplier and next milestone
        streakData.multiplier = this.calculateStreakMultiplier(newStreak);
        streakData.nextMilestone = this.getNextMilestone(newStreak);
      } else {
        // Streak broken - reset to 1
        newStreak = 1;
        streakData.current = newStreak;
        streakData.lastActivity = now;
        streakData.multiplier = 1;
        streakData.nextMilestone = 3;
      }

      await userGamification.save();

      return {
        streakType: 'content',
        previousStreak: streakData.current === newStreak ? Math.max(0, newStreak - 1) : streakData.current,
        current: newStreak,
        newStreak,
        longest: streakData.longest,
        lastActivity: streakData.lastActivity,
        bonusAwarded,
        milestoneReached
      };
    } catch (error) {
      throw this.handleError(error, 'updateContentStreak');
    }
  }

  /**
   * Get all user streaks
   */
  async getUserStreaks(userId: string): Promise<UserStreaks> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      return {
        login: userGamification.streaks.login,
        challenges: userGamification.streaks.challenges,
        quiz: userGamification.streaks.quiz,
        content: userGamification.streaks.content
      };
    } catch (error) {
      throw this.handleError(error, 'getUserStreaks');
    }
  }

  /**
   * Protect a streak (future feature for premium users)
   */
  async protectStreak(
    userId: string, 
    streakType: StreakType, 
    protectionMethod: string
  ): Promise<StreakProtection> {
    this.ensureInitialized();
    this.validateRequired({ userId, streakType, protectionMethod }, ['userId', 'streakType', 'protectionMethod']);

    try {
      // This is a placeholder for streak protection functionality
      // Could be implemented as a premium feature where users can spend points
      // to protect their streak for a day
      
      const cost = this.getStreakProtectionCost(streakType);
      const protectedUntil = new Date();
      protectedUntil.setDate(protectedUntil.getDate() + 1); // Protect for 1 day

      // Spend points for protection (if implemented)
      if (protectionMethod === 'points') {
        await this.pointsService.spendPoints(
          userId,
          cost,
          `Streak protection for ${streakType}`,
          {
            streakType,
            protectionMethod,
            protectedUntil
          }
        );
      }

      this.log('info', `Streak protection activated for user ${userId}, type ${streakType}`);

      return {
        userId,
        streakType,
        protectionMethod,
        protectedUntil,
        cost
      };
    } catch (error) {
      throw this.handleError(error, 'protectStreak');
    }
  }

  /**
   * Calculate streak multiplier for rewards
   */
  getStreakMultiplier(streakLength: number): number {
    if (streakLength >= 30) return StreakService.STREAK_MULTIPLIERS[30];
    if (streakLength >= 14) return StreakService.STREAK_MULTIPLIERS[14];
    if (streakLength >= 7) return StreakService.STREAK_MULTIPLIERS[7];
    if (streakLength >= 3) return StreakService.STREAK_MULTIPLIERS[3];
    return 1;
  }

  /**
   * Get streak statistics for analytics
   */
  async getStreakStatistics(userId: string): Promise<{
    totalStreakDays: number;
    longestStreaks: {
      login: number;
      challenges: number;
      quiz: number;
      content: number;
    };
    currentStreaks: {
      login: number;
      challenges: number;
      quiz: number;
      content: number;
    };
    milestonesReached: number;
    totalBonusPoints: number;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const streaks = await this.getUserStreaks(userId);
      
      // Calculate total streak days
      const totalStreakDays = Object.values(streaks).reduce(
        (total, streak) => total + streak.longest, 
        0
      );

      // Count milestones reached (simplified calculation)
      const milestonesReached = Object.values(streaks).reduce((total, streak) => {
        let milestones = 0;
        if (streak.longest >= 3) milestones++;
        if (streak.longest >= 7) milestones++;
        if (streak.longest >= 14) milestones++;
        if (streak.longest >= 30) milestones++;
        return total + milestones;
      }, 0);

      // This would typically query transaction history for bonus points
      // For now, we'll estimate based on milestones
      const totalBonusPoints = milestonesReached * 100; // Rough estimate

      return {
        totalStreakDays,
        longestStreaks: {
          login: streaks.login.longest,
          challenges: streaks.challenges.longest,
          quiz: streaks.quiz.longest,
          content: streaks.content.longest
        },
        currentStreaks: {
          login: streaks.login.current,
          challenges: streaks.challenges.current,
          quiz: streaks.quiz.current,
          content: streaks.content.current
        },
        milestonesReached,
        totalBonusPoints
      };
    } catch (error) {
      throw this.handleError(error, 'getStreakStatistics');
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
        userId: new mongoose.Types.ObjectId(userId)
      });
      await userGamification.save();
    }

    return userGamification;
  }

  /**
   * Calculate days difference between two dates
   */
  private getDaysDifference(date1: Date, date2: Date): number {
    const oneDay = 24 * 60 * 60 * 1000; // hours*minutes*seconds*milliseconds
    const firstDate = new Date(date1.getFullYear(), date1.getMonth(), date1.getDate());
    const secondDate = new Date(date2.getFullYear(), date2.getMonth(), date2.getDate());
    
    return Math.round(Math.abs((firstDate.getTime() - secondDate.getTime()) / oneDay));
  }

  /**
   * Get streak milestone for bonus calculation
   */
  private getStreakMilestone(streakLength: number): number | null {
    if (streakLength === 30) return 30;
    if (streakLength === 14) return 14;
    if (streakLength === 7) return 7;
    if (streakLength === 3) return 3;
    return null;
  }

  /**
   * Calculate streak multiplier
   */
  private calculateStreakMultiplier(streakLength: number): number {
    return this.getStreakMultiplier(streakLength);
  }

  /**
   * Get next milestone for a streak
   */
  private getNextMilestone(streakLength: number): number {
    if (streakLength < 3) return 3;
    if (streakLength < 7) return 7;
    if (streakLength < 14) return 14;
    if (streakLength < 30) return 30;
    return 60; // Next major milestone after 30
  }

  /**
   * Get cost for streak protection
   */
  private getStreakProtectionCost(streakType: StreakType): number {
    // Different costs for different streak types
    switch (streakType) {
      case 'login':
        return 50;
      case 'challenges':
        return 75;
      case 'quiz':
        return 25;
      case 'content':
        return 40;
      default:
        return 50;
    }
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