import { IChallengeProgressService, ChallengeProgress, ChallengeCompletion, ChallengeActionMetadata } from './interfaces';
import UserChallengeModel from '../../../models/UserChallenge';
import { PointsService } from '../core/pointsService';
import { StreakService } from '../core/streakService';

export class ChallengeProgressService implements IChallengeProgressService {
  private pointsService: PointsService;
  private streakService: StreakService;
  private initialized: boolean = false;
  
  constructor() {
    this.pointsService = new PointsService();
    this.streakService = new StreakService(new (require('../core/pointsService')).PointsService());
  }

  /**
   * Initialize the service
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;
    
    try {
      await this.pointsService.initialize();
      await this.streakService.initialize();
      this.initialized = true;
    } catch (error) {
      console.error('Error initializing ChallengeProgressService:', error);
      throw error;
    }
  }

  /**
   * Update progress for multiple challenges
   */
  async updateProgress(
    userId: string, 
    action: string, 
    mode: string, 
    metadata?: ChallengeActionMetadata
  ): Promise<any[]> {
    try {
      await this.trackProgress(userId, action, { ...metadata, mode });
      
      // Return mock challenge updates for now
      return [{
        challengeId: 'mock-challenge',
        challengeTitle: 'Daily Activity',
        challengeType: 'daily',
        completed: false,
        reward: 0,
        progress: {
          current: 1,
          target: 5,
          completed: false
        }
      }];
    } catch (error) {
      console.error('Error updating progress:', error);
      return [];
    }
  }
  
  /**
   * Track progress for user actions that may contribute to challenges
   */
  async trackProgress(userId: string, action: string, metadata?: ChallengeActionMetadata): Promise<void> {
    try {
      // Get all active challenges for the user
      const activeChallenges = await UserChallengeModel.findActiveForUser(userId);
      
      if (activeChallenges.length === 0) {
        return; // No active challenges to update
      }
      
      // Update progress for relevant challenges
      for (const challenge of activeChallenges) {
        await this.updateChallengeForAction(challenge, action, metadata);
      }
    } catch (error) {
      console.error('Error tracking challenge progress:', error);
      throw error;
    }
  }
  
  /**
   * Update specific challenge progress
   */
  async updateChallengeProgress(
    userId: string, 
    challengeId: string, 
    progress: Partial<ChallengeProgress>
  ): Promise<void> {
    try {
      const challenge = await UserChallengeModel.findOne({
        userId,
        challengeId,
        status: 'active'
      });
      
      if (!challenge) {
        throw new Error('Active challenge not found');
      }
      
      // Find the progress item to update
      const progressItem = challenge.progress.find(p => p.requirement === progress.requirement);
      if (!progressItem) {
        throw new Error(`Requirement '${progress.requirement}' not found in challenge`);
      }
      
      // Update progress
      if (progress.current !== undefined) {
        progressItem.current = Math.min(progress.current, progressItem.target);
        progressItem.completed = progressItem.current >= progressItem.target;
        progressItem.lastUpdated = new Date();
      }
      
      // Add to tracking
      challenge.tracking.progressUpdates.push({
        timestamp: new Date(),
        requirement: progress.requirement!,
        previousValue: progressItem.current - (progress.current! - progressItem.current),
        newValue: progressItem.current,
        source: 'api'
      });
      
      await challenge.save();
      
      // Check if challenge is now complete
      if (await this.checkChallengeCompletion(userId, challengeId)) {
        await this.awardChallengeReward(userId, challengeId);
      }
    } catch (error) {
      console.error('Error updating challenge progress:', error);
      throw error;
    }
  }
  
  /**
   * Check if a challenge is completed
   */
  async checkChallengeCompletion(userId: string, challengeId: string): Promise<boolean> {
    try {
      const challenge = await UserChallengeModel.findOne({
        userId,
        challengeId,
        status: 'active'
      });
      
      if (!challenge) {
        return false;
      }
      
      // Check if all requirements are completed
      return challenge.progress.every(p => p.completed);
    } catch (error) {
      console.error('Error checking challenge completion:', error);
      return false;
    }
  }
  
  /**
   * Award reward for completed challenge
   */
  async awardChallengeReward(userId: string, challengeId: string): Promise<ChallengeCompletion> {
    try {
      const challenge = await UserChallengeModel.findOne({
        userId,
        challengeId,
        status: 'active'
      });
      
      if (!challenge) {
        throw new Error('Active challenge not found');
      }
      
      // Check if challenge is actually complete
      const isComplete = challenge.progress.every(p => p.completed);
      if (!isComplete) {
        throw new Error('Challenge is not yet complete');
      }
      
      // Calculate streak bonus
      const streakData = await this.streakService.updateChallengeStreak(userId, true);
      const streakBonus = this.calculateStreakBonus(streakData.current);
      
      // Update challenge reward with streak bonus
      challenge.reward.streakBonus = streakBonus;
      challenge.reward.totalPoints = challenge.reward.basePoints + 
                                   challenge.reward.streakBonus + 
                                   challenge.reward.difficultyBonus;
      
      // Mark challenge as completed
      challenge.status = 'completed';
      challenge.completedAt = new Date();
      
      await challenge.save();
      
      // Award points
      await this.pointsService.awardPoints(
        userId,
        challenge.reward.totalPoints,
        `Challenge completed: ${challenge.title}`,
        {
          challengeId: challenge.challengeId,
          challengeType: challenge.type,
          mode: challenge.mode,
          streakBonus: streakBonus,
          baseReward: challenge.reward.basePoints
        }
      );
      
      const completion: ChallengeCompletion = {
        challengeId: challenge.challengeId,
        userId: userId,
        pointsAwarded: challenge.reward.totalPoints,
        streakBonus: streakBonus,
        completedAt: challenge.completedAt!,
        newStreak: streakData.current
      };
      
      return completion;
    } catch (error) {
      console.error('Error awarding challenge reward:', error);
      throw error;
    }
  }
  
  /**
   * Update challenge progress based on user action
   */
  private async updateChallengeForAction(
    challenge: any, 
    action: string, 
    metadata?: ChallengeActionMetadata
  ): Promise<void> {
    try {
      let updated = false;
      
      // Check each requirement in the challenge
      for (const progressItem of challenge.progress) {
        if (progressItem.completed) {
          continue; // Skip already completed requirements
        }
        
        // Check if this action matches the requirement
        if (this.doesActionMatchRequirement(progressItem.requirement, action, metadata)) {
          // Increment progress
          const wasCompleted = challenge.incrementProgress(progressItem.requirement, 1, 'automatic');
          updated = true;
          
          // Log the progress update
          console.log(`Updated challenge ${challenge.challengeId} progress for ${progressItem.requirement}: ${progressItem.current}/${progressItem.target}`);
          
          if (wasCompleted) {
            console.log(`Requirement ${progressItem.requirement} completed for challenge ${challenge.challengeId}`);
          }
        }
      }
      
      if (updated) {
        await challenge.save();
        
        // Check if entire challenge is now complete
        if (challenge.progress.every((p: any) => p.completed)) {
          await this.awardChallengeReward(challenge.userId.toString(), challenge.challengeId);
        }
      }
    } catch (error) {
      console.error('Error updating challenge for action:', error);
      // Don't throw here to avoid breaking the main user action
    }
  }
  
  /**
   * Check if an action matches a challenge requirement
   */
  private doesActionMatchRequirement(
    requirement: string, 
    action: string, 
    metadata?: ChallengeActionMetadata
  ): boolean {
    // Direct action match
    if (requirement === action) {
      return true;
    }
    
    // Mode-specific matching
    if (metadata?.mode) {
      const modeSpecificAction = `${metadata.mode}_${action}`;
      if (requirement === modeSpecificAction) {
        return true;
      }
    }
    
    // Content type matching
    if (metadata?.contentType) {
      const contentSpecificAction = `${action}_${metadata.contentType}`;
      if (requirement === contentSpecificAction) {
        return true;
      }
    }
    
    // Pattern matching for common requirements
    const actionPatterns: { [key: string]: string[] } = {
      'swipe': ['swipe_right', 'swipe_left', 'like', 'pass'],
      'match': ['new_match', 'match_created'],
      'message': ['send_message', 'reply_message', 'first_message'],
      'upload': ['upload_photo', 'upload_video', 'upload_story'],
      'profile_update': ['update_bio', 'update_interests', 'update_photos'],
      'login': ['daily_login', 'app_open'],
      'social': ['like_content', 'comment_content', 'share_content']
    };
    
    for (const [pattern, actions] of Object.entries(actionPatterns)) {
      if (requirement.includes(pattern) && actions.includes(action)) {
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * Calculate streak bonus based on current streak
   */
  private calculateStreakBonus(currentStreak: number): number {
    if (currentStreak >= 30) {
      return 500; // 30+ day streak
    } else if (currentStreak >= 14) {
      return 300; // 14+ day streak
    } else if (currentStreak >= 7) {
      return 150; // 7+ day streak
    } else if (currentStreak >= 3) {
      return 50;  // 3+ day streak
    }
    return 0; // No streak bonus
  }
}