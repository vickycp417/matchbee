import { RoamProfile, IRoamProfile } from '../../../models/RoamProfile';
import mongoose from 'mongoose';

/**
 * RoamGamificationService - Manages XP system, achievements, and gamification features for Roam mode
 */
export class RoamGamificationService {

  // XP earning rates as defined in requirements
  private static readonly XP_RATES = {
    ACTIVITY_COMPLETION: 50,
    NEW_ACTIVITY_TYPE: 25,
    GROUP_ORGANIZING: 100,
    NEW_COMPANION: 15,
    STREAK_BONUS_MULTIPLIER: 1.5, // 50% bonus for streaks
    ACHIEVEMENT_UNLOCK: 25
  };

  // XP spending costs as defined in requirements
  private static readonly XP_COSTS = {
    PROFILE_BOOST: 200,
    PRIORITY_MATCHING: 150,
    ACTIVITY_SUGGESTIONS: 100,
    EXTENDED_RADIUS: 75
  };

  // Level system thresholds as defined in requirements
  private static readonly LEVEL_THRESHOLDS = {
    1: { xp: 0, name: 'Basic', features: ['Basic matching', 'Activity suggestions'] },
    2: { xp: 500, name: 'Group Creator', features: ['Group creation', 'Enhanced matching'] },
    3: { xp: 1500, name: 'Advanced Explorer', features: ['Advanced tools', 'Priority matching'] },
    4: { xp: 3000, name: 'Elite Adventurer', features: ['Exclusive events', 'Premium features'] }
  };

  // Achievement definitions as defined in requirements
  private static readonly ACHIEVEMENTS = {
    EXPLORER: {
      badgeId: 'explorer',
      name: 'Explorer',
      description: 'Try 3 different activity types',
      category: 'exploration' as const,
      requirement: 3,
      checkFunction: (profile: IRoamProfile) => profile.gamification.monthlyStats.allTimeStats.uniqueActivityTypes.length
    },
    SOCIAL_BUTTERFLY: {
      badgeId: 'social_butterfly',
      name: 'Social Butterfly',
      description: 'Meet 10 different companions',
      category: 'social' as const,
      requirement: 10,
      checkFunction: (profile: IRoamProfile) => profile.gamification.companionRelationships.length
    },
    ADVENTURE_SEEKER: {
      badgeId: 'adventure_seeker',
      name: 'Adventure Seeker',
      description: 'Complete 10 activities',
      category: 'exploration' as const,
      requirement: 10,
      checkFunction: (profile: IRoamProfile) => profile.gamification.monthlyStats.allTimeStats.totalActivitiesCompleted
    },
    GROUP_LEADER: {
      badgeId: 'group_leader',
      name: 'Group Leader',
      description: 'Organize 3 group activities',
      category: 'leadership' as const,
      requirement: 3,
      checkFunction: (profile: IRoamProfile) => profile.gamification.monthlyStats.allTimeStats.totalActivitiesHosted
    },
    LOYAL_COMPANION: {
      badgeId: 'loyal_companion',
      name: 'Loyal Companion',
      description: 'Complete 5 activities with the same person',
      category: 'loyalty' as const,
      requirement: 5,
      checkFunction: (profile: IRoamProfile) => {
        const maxActivitiesWithSamePerson = Math.max(
          ...profile.gamification.companionRelationships.map(rel => rel.activitiesCompleted),
          0
        );
        return maxActivitiesWithSamePerson;
      }
    },
    STREAK_MASTER: {
      badgeId: 'streak_master',
      name: 'Streak Master',
      description: 'Maintain a 4-week activity streak',
      category: 'loyalty' as const,
      requirement: 4,
      checkFunction: (profile: IRoamProfile) => profile.gamification.streaks.current.count
    },
    SUPER_HOST: {
      badgeId: 'super_host',
      name: 'Super Host',
      description: 'Achieve 4.5+ average host rating',
      category: 'leadership' as const,
      requirement: 4.5,
      checkFunction: (profile: IRoamProfile) => profile.gamification.hostRating.averageRating
    },
    RELIABLE_FRIEND: {
      badgeId: 'reliable_friend',
      name: 'Reliable Friend',
      description: 'Achieve 4.5+ average reliability rating',
      category: 'loyalty' as const,
      requirement: 4.5,
      checkFunction: (profile: IRoamProfile) => profile.gamification.companionRating.averageReliability
    }
  };

  // Companion relationship level thresholds
  private static readonly RELATIONSHIP_LEVELS = {
    NEW_FRIEND: { activities: 0, name: 'New Friend', score: 0 },
    REGULAR_COMPANION: { activities: 3, name: 'Regular Companion', score: 25 },
    ADVENTURE_BUDDY: { activities: 8, name: 'Adventure Buddy', score: 60 },
    BEST_ROAM_PARTNER: { activities: 15, name: 'Best Roam Partner', score: 90 }
  };

  /**
   * Award XP to a user for various activities
   */
  static async awardXP(
    userId: string,
    source: 'activity_completion' | 'new_activity_type' | 'group_organizing' | 'new_companion' | 'streak_bonus' | 'achievement_unlock',
    description: string,
    activityId?: string,
    companionId?: string,
    customAmount?: number
  ): Promise<{ success: boolean; xpAwarded: number; levelUp?: boolean; newLevel?: number; message: string }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      // Calculate XP amount
      let xpAmount = customAmount || this.XP_RATES[source.toUpperCase() as keyof typeof this.XP_RATES] || 0;
      
      // Apply streak bonus if applicable
      if (source === 'activity_completion' && profile.gamification.streaks.current.count > 0) {
        const streakBonus = Math.floor(xpAmount * (this.XP_RATES.STREAK_BONUS_MULTIPLIER - 1));
        xpAmount += streakBonus;
        
        // Record streak bonus separately
        profile.gamification.xpHistory.push({
          amount: streakBonus,
          source: 'streak_bonus',
          description: `Streak bonus for ${profile.gamification.streaks.current.count} week streak`,
          timestamp: new Date(),
          activityId: activityId ? new mongoose.Types.ObjectId(activityId) : undefined,
          companionId: companionId ? new mongoose.Types.ObjectId(companionId) : undefined
        });
        
        profile.gamification.streaks.weeklyStreak.bonusXPEarned += streakBonus;
      }

      // Record XP earning
      profile.gamification.xpHistory.push({
        amount: xpAmount,
        source,
        description,
        timestamp: new Date(),
        activityId: activityId ? new mongoose.Types.ObjectId(activityId) : undefined,
        companionId: companionId ? new mongoose.Types.ObjectId(companionId) : undefined
      });

      // Update total XP
      const previousXP = profile.gamification.totalXP;
      profile.gamification.totalXP += xpAmount;

      // Update monthly stats
      const currentDate = new Date();
      const currentYear = currentDate.getFullYear();
      const currentMonth = currentDate.getMonth() + 1;

      if (profile.gamification.monthlyStats.currentMonth.year !== currentYear ||
          profile.gamification.monthlyStats.currentMonth.month !== currentMonth) {
        // Reset monthly stats for new month
        profile.gamification.monthlyStats.currentMonth = {
          year: currentYear,
          month: currentMonth,
          activitiesCompleted: 0,
          newCompanions: 0,
          activitiesHosted: 0,
          xpEarned: 0,
          uniqueActivityTypes: []
        };
      }

      profile.gamification.monthlyStats.currentMonth.xpEarned += xpAmount;
      profile.gamification.monthlyStats.allTimeStats.totalXPEarned += xpAmount;

      // Check for level up
      const { levelUp, newLevel } = this.checkLevelUp(profile, previousXP);

      await profile.save();

      return {
        success: true,
        xpAwarded: xpAmount,
        levelUp,
        newLevel,
        message: levelUp 
          ? `Congratulations! You've reached Level ${newLevel}: ${this.LEVEL_THRESHOLDS[newLevel as keyof typeof this.LEVEL_THRESHOLDS].name}!`
          : `You earned ${xpAmount} XP! ${description}`
      };
    } catch (error) {
      console.error('Error awarding XP:', error);
      throw error;
    }
  }

  /**
   * Spend XP on boosts and features
   */
  static async spendXP(
    userId: string,
    purchase: 'profile_boost' | 'priority_matching' | 'activity_suggestions' | 'extended_radius',
    description: string,
    durationHours = 24
  ): Promise<{ success: boolean; xpSpent: number; boost: any; message: string }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      const cost = this.XP_COSTS[purchase.toUpperCase() as keyof typeof this.XP_COSTS];
      
      if (profile.gamification.totalXP < cost) {
        throw new Error(`Insufficient XP. Need ${cost} XP, have ${profile.gamification.totalXP} XP`);
      }

      // Deduct XP
      profile.gamification.totalXP -= cost;

      // Record spending
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + durationHours);

      profile.gamification.xpSpendingHistory.push({
        amount: cost,
        purchase,
        description,
        timestamp: new Date(),
        expiresAt
      });

      // Add active boost
      const boost = {
        type: purchase,
        activatedAt: new Date(),
        expiresAt,
        remaining: -1 // Unlimited during time period
      };

      profile.gamification.activeBoosts.push(boost);

      // Clean up expired boosts
      profile.gamification.activeBoosts = profile.gamification.activeBoosts.filter(
        boost => boost.expiresAt > new Date()
      );

      await profile.save();

      return {
        success: true,
        xpSpent: cost,
        boost,
        message: `${purchase.replace('_', ' ')} activated for ${durationHours} hours!`
      };
    } catch (error) {
      console.error('Error spending XP:', error);
      throw error;
    }
  }

  /**
   * Get user's gamification status
   */
  static async getGamificationStatus(userId: string): Promise<{
    success: boolean;
    gamification: {
      totalXP: number;
      currentLevel: number;
      levelName: string;
      xpToNextLevel: number;
      xpProgress: number;
      levelFeatures: string[];
      activeBoosts: any[];
      achievements: any[];
      streaks: any;
      monthlyStats: any;
      hostRating: any;
      companionRating: any;
    };
  }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) })
        .select('gamification');
      
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      const currentLevel = this.calculateCurrentLevel(profile.gamification.totalXP);
      const nextLevel = currentLevel + 1;
      const currentLevelXP = this.LEVEL_THRESHOLDS[currentLevel as keyof typeof this.LEVEL_THRESHOLDS].xp;
      const nextLevelXP = this.LEVEL_THRESHOLDS[nextLevel as keyof typeof this.LEVEL_THRESHOLDS]?.xp || profile.gamification.totalXP;
      
      const xpToNextLevel = nextLevelXP - profile.gamification.totalXP;
      const xpProgress = nextLevel <= 4 
        ? Math.round(((profile.gamification.totalXP - currentLevelXP) / (nextLevelXP - currentLevelXP)) * 100)
        : 100;

      // Clean up expired boosts
      const activeBoosts = profile.gamification.activeBoosts.filter(
        boost => boost.expiresAt > new Date()
      );

      return {
        success: true,
        gamification: {
          totalXP: profile.gamification.totalXP,
          currentLevel,
          levelName: this.LEVEL_THRESHOLDS[currentLevel as keyof typeof this.LEVEL_THRESHOLDS].name,
          xpToNextLevel: nextLevel <= 4 ? xpToNextLevel : 0,
          xpProgress,
          levelFeatures: this.LEVEL_THRESHOLDS[currentLevel as keyof typeof this.LEVEL_THRESHOLDS].features,
          activeBoosts,
          achievements: profile.gamification.achievements,
          streaks: profile.gamification.streaks,
          monthlyStats: profile.gamification.monthlyStats,
          hostRating: profile.gamification.hostRating,
          companionRating: profile.gamification.companionRating
        }
      };
    } catch (error) {
      console.error('Error getting gamification status:', error);
      throw error;
    }
  }

  /**
   * Check if user has active boost
   */
  static async hasActiveBoost(
    userId: string, 
    boostType: 'profile_boost' | 'priority_matching' | 'activity_suggestions' | 'extended_radius'
  ): Promise<boolean> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) })
        .select('gamification.activeBoosts');
      
      if (!profile) {
        return false;
      }

      const activeBoost = profile.gamification.activeBoosts.find(
        boost => boost.type === boostType && boost.expiresAt > new Date()
      );

      return !!activeBoost;
    } catch (error) {
      console.error('Error checking active boost:', error);
      return false;
    }
  }

  /**
   * Get XP earning history
   */
  static async getXPHistory(userId: string, limit = 50): Promise<{
    success: boolean;
    history: any[];
    totalEarned: number;
    totalSpent: number;
  }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) })
        .select('gamification.xpHistory gamification.xpSpendingHistory');
      
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      // Combine earning and spending history
      const earningHistory = profile.gamification.xpHistory.map(entry => ({
        ...entry,
        type: 'earned'
      }));

      const spendingHistory = profile.gamification.xpSpendingHistory.map(entry => ({
        ...entry,
        type: 'spent',
        amount: -entry.amount // Negative for spending
      }));

      const combinedHistory = [...earningHistory, ...spendingHistory]
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
        .slice(0, limit);

      const totalEarned = profile.gamification.xpHistory.reduce((sum, entry) => sum + entry.amount, 0);
      const totalSpent = profile.gamification.xpSpendingHistory.reduce((sum, entry) => sum + entry.amount, 0);

      return {
        success: true,
        history: combinedHistory,
        totalEarned,
        totalSpent
      };
    } catch (error) {
      console.error('Error getting XP history:', error);
      throw error;
    }
  }

  /**
   * Update activity completion and award XP
   */
  static async handleActivityCompletion(
    userId: string,
    activityId: string,
    activityType: string,
    companionId?: string,
    isGroupOrganizer = false
  ): Promise<{ success: boolean; xpAwarded: number; achievements?: any[]; message: string }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      let totalXPAwarded = 0;
      const newAchievements: any[] = [];

      // Award base activity completion XP
      const baseXP = await this.awardXP(
        userId,
        'activity_completion',
        `Completed ${activityType} activity`,
        activityId,
        companionId
      );
      totalXPAwarded += baseXP.xpAwarded;

      // Check if this is a new activity type
      const hasTriedActivityBefore = profile.gamification.monthlyStats.allTimeStats.uniqueActivityTypes.includes(activityType);
      if (!hasTriedActivityBefore) {
        const newActivityXP = await this.awardXP(
          userId,
          'new_activity_type',
          `First time trying ${activityType}`,
          activityId,
          companionId
        );
        totalXPAwarded += newActivityXP.xpAwarded;

        // Update unique activity types
        profile.gamification.monthlyStats.allTimeStats.uniqueActivityTypes.push(activityType);
        profile.gamification.monthlyStats.currentMonth.uniqueActivityTypes.push(activityType);
      }

      // Award group organizing XP if applicable
      if (isGroupOrganizer) {
        const organizerXP = await this.awardXP(
          userId,
          'group_organizing',
          `Organized ${activityType} group activity`,
          activityId,
          companionId
        );
        totalXPAwarded += organizerXP.xpAwarded;

        // Update monthly stats
        profile.gamification.monthlyStats.currentMonth.activitiesHosted += 1;
        profile.gamification.monthlyStats.allTimeStats.totalActivitiesHosted += 1;
      }

      // Award new companion XP if applicable
      if (companionId) {
        const hasMetCompanionBefore = profile.gamification.companionRelationships.some(
          rel => rel.companionId.toString() === companionId
        );
        
        if (!hasMetCompanionBefore) {
          const newCompanionXP = await this.awardXP(
            userId,
            'new_companion',
            'Met a new activity companion',
            activityId,
            companionId
          );
          totalXPAwarded += newCompanionXP.xpAwarded;

          // Update monthly stats
          profile.gamification.monthlyStats.currentMonth.newCompanions += 1;
          profile.gamification.monthlyStats.allTimeStats.totalCompanions += 1;
        }
      }

      // Update activity completion stats
      profile.gamification.monthlyStats.currentMonth.activitiesCompleted += 1;
      profile.gamification.monthlyStats.allTimeStats.totalActivitiesCompleted += 1;

      // Update activity streak
      await this.updateActivityStreak(profile);

      // Update companion relationship if applicable
      let relationshipUpdate = null;
      if (companionId) {
        relationshipUpdate = await this.updateCompanionRelationship(userId, companionId);
      }

      await profile.save();

      // Check for new achievements after all updates
      const achievementResult = await this.checkAndUnlockAchievements(userId);
      totalXPAwarded += achievementResult.xpAwarded;
      newAchievements.push(...achievementResult.newAchievements);

      let message = `Activity completed! Earned ${totalXPAwarded} XP total.`;
      
      if (relationshipUpdate?.levelUp) {
        message += ` Your relationship with this companion leveled up to ${relationshipUpdate.newLevel?.replace('_', ' ')}!`;
      }
      
      if (newAchievements.length > 0) {
        message += ` Unlocked ${newAchievements.length} new achievement${newAchievements.length > 1 ? 's' : ''}!`;
      }

      return {
        success: true,
        xpAwarded: totalXPAwarded,
        achievements: newAchievements,
        message
      };
    } catch (error) {
      console.error('Error handling activity completion:', error);
      throw error;
    }
  }

  /**
   * Check for level up
   */
  private static checkLevelUp(profile: IRoamProfile, previousXP: number): { levelUp: boolean; newLevel?: number } {
    const previousLevel = this.calculateCurrentLevel(previousXP);
    const currentLevel = this.calculateCurrentLevel(profile.gamification.totalXP);
    
    if (currentLevel > previousLevel) {
      profile.gamification.currentLevel = currentLevel;
      profile.gamification.xpToNextLevel = currentLevel < 4 
        ? this.LEVEL_THRESHOLDS[(currentLevel + 1) as keyof typeof this.LEVEL_THRESHOLDS].xp - profile.gamification.totalXP
        : 0;
      
      return { levelUp: true, newLevel: currentLevel };
    }
    
    // Update XP to next level
    profile.gamification.xpToNextLevel = currentLevel < 4 
      ? this.LEVEL_THRESHOLDS[(currentLevel + 1) as keyof typeof this.LEVEL_THRESHOLDS].xp - profile.gamification.totalXP
      : 0;
    
    return { levelUp: false };
  }

  /**
   * Calculate current level based on XP
   */
  private static calculateCurrentLevel(totalXP: number): number {
    if (totalXP >= this.LEVEL_THRESHOLDS[4].xp) return 4;
    if (totalXP >= this.LEVEL_THRESHOLDS[3].xp) return 3;
    if (totalXP >= this.LEVEL_THRESHOLDS[2].xp) return 2;
    return 1;
  }

  /**
   * Update activity streak
   */
  private static async updateActivityStreak(profile: IRoamProfile): Promise<void> {
    const now = new Date();
    const currentWeekStart = new Date(now);
    currentWeekStart.setDate(now.getDate() - now.getDay()); // Start of current week
    currentWeekStart.setHours(0, 0, 0, 0);

    const lastActivityDate = profile.gamification.streaks.current.lastActivityDate;
    
    if (!lastActivityDate) {
      // First activity ever
      profile.gamification.streaks.current = {
        count: 1,
        startDate: now,
        lastActivityDate: now,
        type: 'weekly'
      };
      profile.gamification.streaks.weeklyStreak.currentWeeks = 1;
      profile.gamification.streaks.weeklyStreak.lastWeekWithActivity = currentWeekStart;
    } else {
      const lastActivityWeekStart = new Date(lastActivityDate);
      lastActivityWeekStart.setDate(lastActivityDate.getDate() - lastActivityDate.getDay());
      lastActivityWeekStart.setHours(0, 0, 0, 0);

      const weeksDifference = Math.floor((currentWeekStart.getTime() - lastActivityWeekStart.getTime()) / (7 * 24 * 60 * 60 * 1000));

      if (weeksDifference === 0) {
        // Same week, just update last activity date
        profile.gamification.streaks.current.lastActivityDate = now;
      } else if (weeksDifference === 1) {
        // Next week, continue streak
        profile.gamification.streaks.current.count += 1;
        profile.gamification.streaks.current.lastActivityDate = now;
        profile.gamification.streaks.weeklyStreak.currentWeeks += 1;
        profile.gamification.streaks.weeklyStreak.lastWeekWithActivity = currentWeekStart;
      } else {
        // Streak broken, start new one
        if (profile.gamification.streaks.current.count > profile.gamification.streaks.longest.count) {
          profile.gamification.streaks.longest = {
            count: profile.gamification.streaks.current.count,
            startDate: profile.gamification.streaks.current.startDate,
            endDate: profile.gamification.streaks.current.lastActivityDate,
            type: 'weekly'
          };
        }

        profile.gamification.streaks.current = {
          count: 1,
          startDate: now,
          lastActivityDate: now,
          type: 'weekly'
        };
        profile.gamification.streaks.weeklyStreak.currentWeeks = 1;
        profile.gamification.streaks.weeklyStreak.lastWeekWithActivity = currentWeekStart;
      }
    }
  }

  /**
   * Check and unlock achievements for a user
   */
  static async checkAndUnlockAchievements(userId: string): Promise<{ 
    success: boolean; 
    newAchievements: any[]; 
    xpAwarded: number; 
  }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      const newAchievements: any[] = [];
      let totalXPAwarded = 0;

      // Get currently unlocked achievement IDs
      const unlockedAchievementIds = profile.gamification.achievements.map(a => a.badgeId);

      // Check each achievement
      for (const [key, achievement] of Object.entries(this.ACHIEVEMENTS)) {
        if (unlockedAchievementIds.includes(achievement.badgeId)) {
          continue; // Already unlocked
        }

        const currentProgress = achievement.checkFunction(profile);
        
        if (currentProgress >= achievement.requirement) {
          // Unlock achievement
          const newAchievement = {
            badgeId: achievement.badgeId,
            name: achievement.name,
            description: achievement.description,
            category: achievement.category,
            unlockedAt: new Date(),
            progress: currentProgress,
            maxProgress: achievement.requirement
          };

          profile.gamification.achievements.push(newAchievement);
          newAchievements.push(newAchievement);

          // Award XP for achievement unlock
          const xpResult = await this.awardXP(
            userId,
            'achievement_unlock',
            `Unlocked achievement: ${achievement.name}`
          );
          totalXPAwarded += xpResult.xpAwarded;
        }
      }

      if (newAchievements.length > 0) {
        await profile.save();
      }

      return {
        success: true,
        newAchievements,
        xpAwarded: totalXPAwarded
      };
    } catch (error) {
      console.error('Error checking achievements:', error);
      throw error;
    }
  }

  /**
   * Update companion relationship level
   */
  static async updateCompanionRelationship(
    userId: string, 
    companionId: string, 
    activityRating?: number
  ): Promise<{ 
    success: boolean; 
    relationship: any; 
    levelUp?: boolean; 
    previousLevel?: string; 
    newLevel?: string; 
  }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      // Find or create companion relationship
      let relationship = profile.gamification.companionRelationships.find(
        rel => rel.companionId.toString() === companionId
      );

      const previousLevel = relationship?.level;

      if (!relationship) {
        relationship = {
          companionId: new mongoose.Types.ObjectId(companionId),
          level: 'new_friend',
          activitiesCompleted: 1,
          relationshipScore: 10,
          levelUpDate: new Date(),
          specialBadges: []
        };
        profile.gamification.companionRelationships.push(relationship);
      } else {
        relationship.activitiesCompleted += 1;
        
        // Update relationship score based on activity rating
        if (activityRating) {
          const scoreIncrease = Math.round((activityRating / 5) * 10); // 0-10 points based on 1-5 rating
          relationship.relationshipScore = Math.min(100, relationship.relationshipScore + scoreIncrease);
        } else {
          relationship.relationshipScore = Math.min(100, relationship.relationshipScore + 5); // Default increase
        }
      }

      // Check for level up
      const newLevel = this.calculateCompanionLevel(relationship.activitiesCompleted, relationship.relationshipScore);
      const levelUp = newLevel !== relationship.level;

      if (levelUp) {
        relationship.level = newLevel;
        relationship.levelUpDate = new Date();
      }

      await profile.save();

      return {
        success: true,
        relationship,
        levelUp,
        previousLevel,
        newLevel: levelUp ? newLevel : undefined
      };
    } catch (error) {
      console.error('Error updating companion relationship:', error);
      throw error;
    }
  }

  /**
   * Get achievement progress for a user
   */
  static async getAchievementProgress(userId: string): Promise<{
    success: boolean;
    achievements: {
      unlocked: any[];
      available: any[];
      progress: Record<string, { current: number; required: number; percentage: number }>;
    };
  }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      const unlockedAchievementIds = profile.gamification.achievements.map(a => a.badgeId);
      const unlocked = profile.gamification.achievements;
      const available: any[] = [];
      const progress: Record<string, { current: number; required: number; percentage: number }> = {};

      // Check progress for all achievements
      for (const [key, achievement] of Object.entries(this.ACHIEVEMENTS)) {
        const currentProgress = achievement.checkFunction(profile);
        
        progress[achievement.badgeId] = {
          current: currentProgress,
          required: achievement.requirement,
          percentage: Math.min(100, Math.round((currentProgress / achievement.requirement) * 100))
        };

        if (!unlockedAchievementIds.includes(achievement.badgeId)) {
          available.push({
            badgeId: achievement.badgeId,
            name: achievement.name,
            description: achievement.description,
            category: achievement.category,
            progress: currentProgress,
            maxProgress: achievement.requirement,
            percentage: progress[achievement.badgeId].percentage
          });
        }
      }

      return {
        success: true,
        achievements: {
          unlocked,
          available,
          progress
        }
      };
    } catch (error) {
      console.error('Error getting achievement progress:', error);
      throw error;
    }
  }

  /**
   * Get streak information and bonus calculations
   */
  static async getStreakInfo(userId: string): Promise<{
    success: boolean;
    streaks: {
      current: any;
      longest: any;
      weeklyStreak: any;
      nextBonusAt: number;
      bonusMultiplier: number;
    };
  }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) })
        .select('gamification.streaks');
      
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      const streaks = profile.gamification.streaks;
      const nextBonusAt = Math.max(1, streaks.current.count + 1);
      const bonusMultiplier = this.XP_RATES.STREAK_BONUS_MULTIPLIER;

      return {
        success: true,
        streaks: {
          current: streaks.current,
          longest: streaks.longest,
          weeklyStreak: streaks.weeklyStreak,
          nextBonusAt,
          bonusMultiplier
        }
      };
    } catch (error) {
      console.error('Error getting streak info:', error);
      throw error;
    }
  }

  /**
   * Calculate companion relationship level based on activities and score
   */
  private static calculateCompanionLevel(activitiesCompleted: number, relationshipScore: number): 
    'new_friend' | 'regular_companion' | 'adventure_buddy' | 'best_roam_partner' {
    
    if (activitiesCompleted >= this.RELATIONSHIP_LEVELS.BEST_ROAM_PARTNER.activities && 
        relationshipScore >= this.RELATIONSHIP_LEVELS.BEST_ROAM_PARTNER.score) {
      return 'best_roam_partner';
    }
    
    if (activitiesCompleted >= this.RELATIONSHIP_LEVELS.ADVENTURE_BUDDY.activities && 
        relationshipScore >= this.RELATIONSHIP_LEVELS.ADVENTURE_BUDDY.score) {
      return 'adventure_buddy';
    }
    
    if (activitiesCompleted >= this.RELATIONSHIP_LEVELS.REGULAR_COMPANION.activities && 
        relationshipScore >= this.RELATIONSHIP_LEVELS.REGULAR_COMPANION.score) {
      return 'regular_companion';
    }
    
    return 'new_friend';
  }

  /**
   * Rate activity host (5-star system)
   */
  static async rateActivityHost(
    reviewerId: string,
    hostId: string,
    activityId: string,
    rating: number,
    comment?: string
  ): Promise<{ success: boolean; newAverageRating: number; message: string }> {
    try {
      if (rating < 1 || rating > 5) {
        throw new Error('Rating must be between 1 and 5 stars');
      }

      const hostProfile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(hostId) });
      if (!hostProfile) {
        throw new Error('Host profile not found');
      }

      // Check if reviewer already rated this activity
      const existingRating = hostProfile.gamification.hostRating.ratingsHistory.find(
        r => r.reviewerId.toString() === reviewerId && r.activityId.toString() === activityId
      );

      if (existingRating) {
        throw new Error('You have already rated this activity host');
      }

      // Add new rating
      hostProfile.gamification.hostRating.ratingsHistory.push({
        rating,
        reviewerId: new mongoose.Types.ObjectId(reviewerId),
        activityId: new mongoose.Types.ObjectId(activityId),
        comment,
        timestamp: new Date()
      });

      // Recalculate average rating
      const totalRatings = hostProfile.gamification.hostRating.ratingsHistory.length;
      const sumRatings = hostProfile.gamification.hostRating.ratingsHistory.reduce((sum, r) => sum + r.rating, 0);
      const newAverageRating = Math.round((sumRatings / totalRatings) * 10) / 10; // Round to 1 decimal

      hostProfile.gamification.hostRating.averageRating = newAverageRating;
      hostProfile.gamification.hostRating.totalRatings = totalRatings;

      await hostProfile.save();

      // Check for Super Host achievement
      await this.checkAndUnlockAchievements(hostId);

      return {
        success: true,
        newAverageRating,
        message: `Host rated ${rating} stars. New average: ${newAverageRating}`
      };
    } catch (error) {
      console.error('Error rating activity host:', error);
      throw error;
    }
  }

  /**
   * Rate companion (reliability and fun factor)
   */
  static async rateCompanion(
    reviewerId: string,
    companionId: string,
    activityId: string,
    reliability: number,
    funFactor: number,
    comment?: string
  ): Promise<{ success: boolean; newRatings: { reliability: number; funFactor: number }; message: string }> {
    try {
      if (reliability < 1 || reliability > 5 || funFactor < 1 || funFactor > 5) {
        throw new Error('Ratings must be between 1 and 5 stars');
      }

      const companionProfile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(companionId) });
      if (!companionProfile) {
        throw new Error('Companion profile not found');
      }

      // Check if reviewer already rated this companion for this activity
      const existingRating = companionProfile.gamification.companionRating.ratingsHistory.find(
        r => r.reviewerId.toString() === reviewerId && r.activityId.toString() === activityId
      );

      if (existingRating) {
        throw new Error('You have already rated this companion for this activity');
      }

      // Add new rating
      companionProfile.gamification.companionRating.ratingsHistory.push({
        reliability,
        funFactor,
        reviewerId: new mongoose.Types.ObjectId(reviewerId),
        activityId: new mongoose.Types.ObjectId(activityId),
        comment,
        timestamp: new Date()
      });

      // Recalculate average ratings
      const totalRatings = companionProfile.gamification.companionRating.ratingsHistory.length;
      const sumReliability = companionProfile.gamification.companionRating.ratingsHistory.reduce((sum, r) => sum + r.reliability, 0);
      const sumFunFactor = companionProfile.gamification.companionRating.ratingsHistory.reduce((sum, r) => sum + r.funFactor, 0);
      
      const newReliabilityRating = Math.round((sumReliability / totalRatings) * 10) / 10;
      const newFunFactorRating = Math.round((sumFunFactor / totalRatings) * 10) / 10;

      companionProfile.gamification.companionRating.averageReliability = newReliabilityRating;
      companionProfile.gamification.companionRating.averageFunFactor = newFunFactorRating;
      companionProfile.gamification.companionRating.totalRatings = totalRatings;

      await companionProfile.save();

      // Check for Reliable Friend achievement
      await this.checkAndUnlockAchievements(companionId);

      return {
        success: true,
        newRatings: {
          reliability: newReliabilityRating,
          funFactor: newFunFactorRating
        },
        message: `Companion rated! Reliability: ${newReliabilityRating}, Fun Factor: ${newFunFactorRating}`
      };
    } catch (error) {
      console.error('Error rating companion:', error);
      throw error;
    }
  }

  /**
   * Get monthly leaderboards for a city
   */
  static async getMonthlyLeaderboards(
    city: string,
    year?: number,
    month?: number,
    limit = 10
  ): Promise<{
    success: boolean;
    leaderboards: {
      topExplorers: any[];
      topHosts: any[];
      topCompanions: any[];
      mostActive: any[];
    };
    period: { year: number; month: number };
  }> {
    try {
      const currentDate = new Date();
      const targetYear = year || currentDate.getFullYear();
      const targetMonth = month || (currentDate.getMonth() + 1);

      // Get all profiles for the city with monthly stats
      const profiles = await RoamProfile.find({
        'gamification.monthlyStats.currentMonth.year': targetYear,
        'gamification.monthlyStats.currentMonth.month': targetMonth
      })
      .populate('userId', 'name profilePictures location')
      .select('userId gamification.monthlyStats gamification.hostRating gamification.companionRating gamification.totalXP');

      // Filter by city (assuming location has city field)
      const cityProfiles = profiles.filter((profile: any) => 
        profile.userId?.location?.city?.toLowerCase() === city.toLowerCase()
      );

      // Top Explorers (most unique activity types)
      const topExplorers = cityProfiles
        .sort((a, b) => b.gamification.monthlyStats.currentMonth.uniqueActivityTypes.length - 
                       a.gamification.monthlyStats.currentMonth.uniqueActivityTypes.length)
        .slice(0, limit)
        .map((profile: any, index) => ({
          rank: index + 1,
          user: {
            _id: profile.userId._id,
            name: profile.userId.name,
            profilePictures: profile.userId.profilePictures
          },
          uniqueActivityTypes: profile.gamification.monthlyStats.currentMonth.uniqueActivityTypes.length,
          totalActivities: profile.gamification.monthlyStats.currentMonth.activitiesCompleted
        }));

      // Top Hosts (highest host rating with minimum 3 ratings)
      const topHosts = cityProfiles
        .filter((profile: any) => profile.gamification.hostRating.totalRatings >= 3)
        .sort((a, b) => b.gamification.hostRating.averageRating - a.gamification.hostRating.averageRating)
        .slice(0, limit)
        .map((profile: any, index) => ({
          rank: index + 1,
          user: {
            _id: profile.userId._id,
            name: profile.userId.name,
            profilePictures: profile.userId.profilePictures
          },
          averageRating: profile.gamification.hostRating.averageRating,
          totalRatings: profile.gamification.hostRating.totalRatings,
          activitiesHosted: profile.gamification.monthlyStats.currentMonth.activitiesHosted
        }));

      // Top Companions (highest reliability rating with minimum 3 ratings)
      const topCompanions = cityProfiles
        .filter((profile: any) => profile.gamification.companionRating.totalRatings >= 3)
        .sort((a, b) => b.gamification.companionRating.averageReliability - a.gamification.companionRating.averageReliability)
        .slice(0, limit)
        .map((profile: any, index) => ({
          rank: index + 1,
          user: {
            _id: profile.userId._id,
            name: profile.userId.name,
            profilePictures: profile.userId.profilePictures
          },
          averageReliability: profile.gamification.companionRating.averageReliability,
          averageFunFactor: profile.gamification.companionRating.averageFunFactor,
          totalRatings: profile.gamification.companionRating.totalRatings
        }));

      // Most Active (most activities completed this month)
      const mostActive = cityProfiles
        .sort((a, b) => b.gamification.monthlyStats.currentMonth.activitiesCompleted - 
                       a.gamification.monthlyStats.currentMonth.activitiesCompleted)
        .slice(0, limit)
        .map((profile: any, index) => ({
          rank: index + 1,
          user: {
            _id: profile.userId._id,
            name: profile.userId.name,
            profilePictures: profile.userId.profilePictures
          },
          activitiesCompleted: profile.gamification.monthlyStats.currentMonth.activitiesCompleted,
          xpEarned: profile.gamification.monthlyStats.currentMonth.xpEarned,
          newCompanions: profile.gamification.monthlyStats.currentMonth.newCompanions
        }));

      return {
        success: true,
        leaderboards: {
          topExplorers,
          topHosts,
          topCompanions,
          mostActive
        },
        period: { year: targetYear, month: targetMonth }
      };
    } catch (error) {
      console.error('Error getting monthly leaderboards:', error);
      throw error;
    }
  }

  /**
   * Award reward to user
   */
  static async awardReward(
    userId: string,
    rewardType: 'activity_voucher' | 'premium_access' | 'profile_boost' | 'exclusive_event',
    name: string,
    description: string,
    value?: number,
    expirationDays?: number
  ): Promise<{ success: boolean; reward: any; message: string }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      const expiresAt = expirationDays ? new Date(Date.now() + (expirationDays * 24 * 60 * 60 * 1000)) : undefined;

      const reward = {
        type: rewardType,
        name,
        description,
        earnedAt: new Date(),
        expiresAt,
        value,
        isActive: true
      };

      profile.gamification.rewards.push(reward);
      await profile.save();

      return {
        success: true,
        reward,
        message: `Congratulations! You've earned: ${name}`
      };
    } catch (error) {
      console.error('Error awarding reward:', error);
      throw error;
    }
  }

  /**
   * Use/redeem a reward
   */
  static async useReward(
    userId: string,
    rewardId: string
  ): Promise<{ success: boolean; reward: any; message: string }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      const reward = profile.gamification.rewards.find((r: any) => r._id?.toString() === rewardId);
      if (!reward) {
        throw new Error('Reward not found');
      }

      if (!reward.isActive) {
        throw new Error('Reward has already been used');
      }

      if (reward.expiresAt && reward.expiresAt < new Date()) {
        throw new Error('Reward has expired');
      }

      // Mark reward as used
      reward.usedAt = new Date();
      reward.isActive = false;

      await profile.save();

      return {
        success: true,
        reward,
        message: `${reward.name} has been redeemed successfully!`
      };
    } catch (error) {
      console.error('Error using reward:', error);
      throw error;
    }
  }

  /**
   * Get user's active rewards
   */
  static async getUserRewards(userId: string): Promise<{
    success: boolean;
    rewards: {
      active: any[];
      used: any[];
      expired: any[];
    };
  }> {
    try {
      const profile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) })
        .select('gamification.rewards');
      
      if (!profile) {
        throw new Error('Roam profile not found');
      }

      const now = new Date();
      const active: any[] = [];
      const used: any[] = [];
      const expired: any[] = [];

      profile.gamification.rewards.forEach(reward => {
        if (reward.usedAt) {
          used.push(reward);
        } else if (reward.expiresAt && reward.expiresAt < now) {
          expired.push(reward);
        } else if (reward.isActive) {
          active.push(reward);
        }
      });

      return {
        success: true,
        rewards: {
          active: active.sort((a, b) => b.earnedAt.getTime() - a.earnedAt.getTime()),
          used: used.sort((a, b) => b.usedAt!.getTime() - a.usedAt!.getTime()),
          expired: expired.sort((a, b) => b.earnedAt.getTime() - a.earnedAt.getTime())
        }
      };
    } catch (error) {
      console.error('Error getting user rewards:', error);
      throw error;
    }
  }

  /**
   * Clean up expired boosts (can be called periodically)
   */
  static async cleanupExpiredBoosts(): Promise<{ success: boolean; cleanedCount: number }> {
    try {
      const profiles = await RoamProfile.find({
        'gamification.activeBoosts.0': { $exists: true }
      });

      let cleanedCount = 0;

      for (const profile of profiles) {
        const originalBoostCount = profile.gamification.activeBoosts.length;
        profile.gamification.activeBoosts = profile.gamification.activeBoosts.filter(
          boost => boost.expiresAt > new Date()
        );
        
        if (profile.gamification.activeBoosts.length < originalBoostCount) {
          await profile.save();
          cleanedCount++;
        }
      }

      return { success: true, cleanedCount };
    } catch (error) {
      console.error('Error cleaning up expired boosts:', error);
      throw error;
    }
  }

  /**
   * Clean up expired rewards (can be called periodically)
   */
  static async cleanupExpiredRewards(): Promise<{ success: boolean; cleanedCount: number }> {
    try {
      const profiles = await RoamProfile.find({
        'gamification.rewards.0': { $exists: true }
      });

      let cleanedCount = 0;
      const now = new Date();

      for (const profile of profiles) {
        let hasExpiredRewards = false;
        
        profile.gamification.rewards.forEach(reward => {
          if (reward.isActive && reward.expiresAt && reward.expiresAt < now) {
            reward.isActive = false;
            hasExpiredRewards = true;
          }
        });
        
        if (hasExpiredRewards) {
          await profile.save();
          cleanedCount++;
        }
      }

      return { success: true, cleanedCount };
    } catch (error) {
      console.error('Error cleaning up expired rewards:', error);
      throw error;
    }
  }
}