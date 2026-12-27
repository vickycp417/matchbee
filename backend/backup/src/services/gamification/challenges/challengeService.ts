import { 
  IChallengeService, 
  Challenge, 
  MegaChallenge, 
  UserChallenges, 
  ChallengeStreak, 
  ChallengeCompletion,
  ChallengeProgress
} from './interfaces';
import { ChallengeGeneratorService } from './challengeGeneratorService';
import { ChallengeProgressService } from './challengeProgressService';
import UserChallengeModel from '../../../models/UserChallenge';
import { StreakService } from '../core/streakService';

export class ChallengeService implements IChallengeService {
  private generatorService: ChallengeGeneratorService;
  private progressService: ChallengeProgressService;
  private streakService: StreakService;
  
  constructor() {
    this.generatorService = new ChallengeGeneratorService();
    this.progressService = new ChallengeProgressService();
    this.streakService = new StreakService(new (require('../core/pointsService')).PointsService());
  }
  
  /**
   * Generate daily challenges for a user (3 per day)
   */
  async generateDailyCharlenges(userId: string): Promise<Challenge[]> {
    try {
      // Check if user already has daily challenges for today
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const existingChallenges = await UserChallengeModel.find({
        userId,
        type: 'daily',
        assignedAt: {
          $gte: today,
          $lt: tomorrow
        }
      });
      
      if (existingChallenges.length > 0) {
        // Return existing challenges
        return existingChallenges.map(challenge => this.convertToChallenge(challenge));
      }
      
      // Generate new daily challenges
      const challenges = await this.generatorService.generateDailyChallenges(userId, 3);
      
      // Save challenges to database
      for (const challenge of challenges) {
        await this.saveChallengeToDatabase(userId, challenge);
      }
      
      return challenges;
    } catch (error) {
      console.error('Error generating daily challenges:', error);
      throw error;
    }
  }
  
  /**
   * Generate weekly mega challenges for a user (1-2 per week)
   */
  async generateWeeklyMegaChallenges(userId: string): Promise<MegaChallenge[]> {
    try {
      // Check if user already has weekly challenges for this week
      const startOfWeek = this.getStartOfWeek(new Date());
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(endOfWeek.getDate() + 7);
      
      const existingChallenges = await UserChallengeModel.find({
        userId,
        type: { $in: ['weekly', 'mega'] },
        assignedAt: {
          $gte: startOfWeek,
          $lt: endOfWeek
        }
      });
      
      if (existingChallenges.length > 0) {
        // Return existing challenges
        return existingChallenges.map(challenge => this.convertToMegaChallenge(challenge));
      }
      
      // Generate new weekly challenges
      const challenges = await this.generatorService.generateWeeklyChallenges(userId, 2);
      
      // Save challenges to database
      for (const challenge of challenges) {
        await this.saveChallengeToDatabase(userId, challenge);
      }
      
      return challenges;
    } catch (error) {
      console.error('Error generating weekly mega challenges:', error);
      throw error;
    }
  }
  
  /**
   * Update challenge progress
   */
  async updateChallengeProgress(
    userId: string, 
    challengeId: string, 
    progress: ChallengeProgress
  ): Promise<void> {
    return this.progressService.updateChallengeProgress(userId, challengeId, progress);
  }
  
  /**
   * Complete a challenge and award rewards
   */
  async completeChallenge(userId: string, challengeId: string): Promise<ChallengeCompletion> {
    return this.progressService.awardChallengeReward(userId, challengeId);
  }
  
  /**
   * Get all challenges for a user
   */
  async getUserChallenges(userId: string): Promise<UserChallenges> {
    try {
      const activeChallenges = await UserChallengeModel.findActiveForUser(userId);
      
      const daily: Challenge[] = [];
      const weekly: Challenge[] = [];
      const mega: MegaChallenge[] = [];
      
      for (const challenge of activeChallenges) {
        if (challenge.type === 'daily') {
          daily.push(this.convertToChallenge(challenge));
        } else if (challenge.type === 'weekly') {
          weekly.push(this.convertToChallenge(challenge));
        } else if (challenge.type === 'mega') {
          mega.push(this.convertToMegaChallenge(challenge));
        }
      }
      
      // Get completion counts
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const completedToday = await UserChallengeModel.countDocuments({
        userId,
        status: 'completed',
        completedAt: {
          $gte: today,
          $lt: tomorrow
        }
      });
      
      const startOfWeek = this.getStartOfWeek(new Date());
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(endOfWeek.getDate() + 7);
      
      const completedThisWeek = await UserChallengeModel.countDocuments({
        userId,
        status: 'completed',
        completedAt: {
          $gte: startOfWeek,
          $lt: endOfWeek
        }
      });
      
      return {
        daily,
        weekly,
        mega,
        completedToday,
        completedThisWeek
      };
    } catch (error) {
      console.error('Error getting user challenges:', error);
      throw error;
    }
  }
  
  /**
   * Get challenge streak information for a user
   */
  async getChallengeStreak(userId: string): Promise<ChallengeStreak> {
    try {
      const streakData = await this.streakService.getUserStreaks(userId);
      const challengeStreak = streakData.challenges;
      
      return {
        current: challengeStreak.current,
        longest: challengeStreak.longest,
        lastCompletionDate: challengeStreak.lastActivity,
        bonusMultiplier: challengeStreak.multiplier,
        nextMilestone: challengeStreak.nextMilestone,
        milestoneRewards: [
          { days: 3, bonus: 50 },
          { days: 7, bonus: 150 },
          { days: 14, bonus: 300 },
          { days: 30, bonus: 500 }
        ]
      };
    } catch (error) {
      console.error('Error getting challenge streak:', error);
      throw error;
    }
  }
  
  /**
   * Track user action for challenge progress
   */
  async trackUserAction(userId: string, action: string, metadata?: any): Promise<void> {
    return this.progressService.trackProgress(userId, action, metadata);
  }
  
  /**
   * Clean up expired challenges
   */
  async cleanupExpiredChallenges(): Promise<void> {
    try {
      const expiredChallenges = await UserChallengeModel.findExpiredChallenges();
      
      for (const challenge of expiredChallenges) {
        challenge.status = 'expired';
        await challenge.save();
        
        // Update streak for failed challenge
        await this.streakService.updateChallengeStreak(challenge.userId.toString(), false);
      }
      
      console.log(`Cleaned up ${expiredChallenges.length} expired challenges`);
    } catch (error) {
      console.error('Error cleaning up expired challenges:', error);
    }
  }
  
  /**
   * Save challenge to database
   */
  private async saveChallengeToDatabase(userId: string, challenge: Challenge): Promise<void> {
    try {
      const userChallenge = new UserChallengeModel({
        userId,
        challengeId: challenge.id,
        templateId: null, // Will be set if we have template reference
        type: challenge.type,
        mode: challenge.mode,
        title: challenge.title,
        description: challenge.description,
        status: 'active',
        progress: challenge.progress?.map(p => ({
          requirement: p.requirement,
          current: p.current,
          target: p.target,
          completed: p.completed,
          lastUpdated: new Date()
        })) || [],
        reward: {
          basePoints: challenge.reward,
          streakBonus: 0,
          difficultyBonus: this.calculateDifficultyBonus(challenge.difficulty),
          totalPoints: challenge.reward + this.calculateDifficultyBonus(challenge.difficulty)
        },
        assignedAt: new Date(),
        expiresAt: challenge.expiresAt,
        tracking: {
          viewCount: 0,
          lastViewed: new Date(),
          progressUpdates: [],
          timeSpent: 0
        }
      });
      
      await userChallenge.save();
    } catch (error) {
      console.error('Error saving challenge to database:', error);
      throw error;
    }
  }
  
  /**
   * Convert database challenge to interface format
   */
  private convertToChallenge(dbChallenge: any): Challenge {
    return {
      id: dbChallenge.challengeId,
      type: dbChallenge.type,
      mode: dbChallenge.mode,
      title: dbChallenge.title,
      description: dbChallenge.description,
      requirements: dbChallenge.progress.map((p: any) => ({
        action: p.requirement,
        target: p.target,
        timeframe: 'daily' // Default timeframe
      })),
      reward: dbChallenge.reward.totalPoints,
      difficulty: this.inferDifficulty(dbChallenge.reward.basePoints),
      expiresAt: dbChallenge.expiresAt,
      progress: dbChallenge.progress.map((p: any) => ({
        requirement: p.requirement,
        current: p.current,
        target: p.target,
        completed: p.completed
      }))
    };
  }
  
  /**
   * Convert database challenge to mega challenge format
   */
  private convertToMegaChallenge(dbChallenge: any): MegaChallenge {
    const baseChallenge = this.convertToChallenge(dbChallenge);
    
    return {
      ...baseChallenge,
      type: 'mega',
      weeklyBonus: Math.floor(dbChallenge.reward.basePoints * 0.5),
      championBonus: Math.floor(dbChallenge.reward.basePoints * 1.0)
    };
  }
  
  /**
   * Calculate difficulty bonus points
   */
  private calculateDifficultyBonus(difficulty: string): number {
    switch (difficulty) {
      case 'easy':
        return 0;
      case 'medium':
        return 10;
      case 'hard':
        return 25;
      default:
        return 0;
    }
  }
  
  /**
   * Infer difficulty from reward points
   */
  private inferDifficulty(basePoints: number): 'easy' | 'medium' | 'hard' {
    if (basePoints <= 50) {
      return 'easy';
    } else if (basePoints <= 100) {
      return 'medium';
    } else {
      return 'hard';
    }
  }
  
  /**
   * Get start of week (Monday)
   */
  private getStartOfWeek(date: Date): Date {
    const startOfWeek = new Date(date);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
    startOfWeek.setDate(diff);
    startOfWeek.setHours(0, 0, 0, 0);
    return startOfWeek;
  }
}