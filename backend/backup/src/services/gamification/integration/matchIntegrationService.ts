import { BaseGamificationService } from '../core/baseService';
import { SwipeIntegrationService } from './swipeIntegrationService';
import { ActivityRewardService } from '../core/activityRewardService';
import { ChallengeProgressService } from '../challenges/challengeProgressService';
import { NotificationService } from '../../notifications/core/notificationService';

/**
 * Match Integration Service
 * Handles integration between gamification system and existing match/swipe mechanics
 */
export class MatchIntegrationService extends BaseGamificationService {
  private swipeIntegrationService: SwipeIntegrationService;
  private activityRewardService: ActivityRewardService;
  private challengeProgressService: ChallengeProgressService;
  private pointsService: any;

  constructor() {
    super('MatchIntegrationService');
    this.swipeIntegrationService = new SwipeIntegrationService();
    this.pointsService = new (require('../core/pointsService')).PointsService();
    this.activityRewardService = new ActivityRewardService(this.pointsService);
    this.challengeProgressService = new ChallengeProgressService();
  }

  protected async onInitialize(): Promise<void> {
    await Promise.all([
      this.swipeIntegrationService.initialize(),
      this.activityRewardService.initialize(),
      this.challengeProgressService.initialize()
    ]);
  }

  /**
   * Handle swipe action with gamification integration
   */
  async handleSwipeAction(
    userId: string, 
    targetUserId: string, 
    swipeType: 'like' | 'pass', 
    mode: string,
    matchResult?: any
  ): Promise<{
    swipeProcessed: boolean;
    pointsAwarded: number;
    challengeProgress: any[];
    swipesRemaining: { free: number; purchased: number };
    notifications: string[];
  }> {
    try {
      this.log('info', `Processing swipe action: ${userId} -> ${targetUserId} (${swipeType}) in ${mode}`);

      // Process the swipe through swipe integration service
      const swipeResult = await this.swipeIntegrationService.processSwipeAction(
        userId, 
        targetUserId, 
        swipeType, 
        mode
      );

      if (!swipeResult.success) {
        return {
          swipeProcessed: false,
          pointsAwarded: 0,
          challengeProgress: [],
          swipesRemaining: { free: 0, purchased: 0 },
          notifications: ['Swipe processing failed']
        };
      }

      const notifications: string[] = [];
      let totalPointsAwarded = 0;

      // Award activity points for swiping
      if (swipeType === 'like') {
        try {
          const swipeReward = await this.activityRewardService.awardSwipePoints(userId, mode);
          if (swipeReward && swipeReward.amount > 0) {
            totalPointsAwarded += swipeReward.amount;
            notifications.push(`Earned ${swipeReward.amount} points for swiping!`);
          }
        } catch (error) {
          this.log('error', `Failed to award swipe points: ${error}`);
        }
      }

      // Handle match rewards if this swipe resulted in a match
      if (matchResult && matchResult.isMatch) {
        try {
          const matchReward = await this.activityRewardService.awardMatchPoints(userId, mode);
          if (matchReward && matchReward.amount > 0) {
            totalPointsAwarded += matchReward.amount;
            notifications.push(`🎉 Match bonus: ${matchReward.amount} points!`);
          }

          // Send gamification notification for match
          await this.sendMatchNotification(userId, matchResult);
        } catch (error) {
          this.log('error', `Failed to award match points: ${error}`);
        }
      }

      // Update challenge progress
      const challengeUpdates = await this.updateChallengeProgress(
        userId, 
        swipeType, 
        mode, 
        matchResult?.isMatch || false
      );

      // Award challenge completion bonuses
      for (const update of challengeUpdates) {
        if (update.completed && update.reward > 0) {
          totalPointsAwarded += update.reward;
          notifications.push(`🏆 Challenge completed: ${update.reward} points!`);
        }
      }

      return {
        swipeProcessed: true,
        pointsAwarded: totalPointsAwarded,
        challengeProgress: challengeUpdates,
        swipesRemaining: {
          free: swipeResult.remainingSwipes.free,
          purchased: swipeResult.remainingSwipes.purchased
        },
        notifications
      };

    } catch (error) {
      this.log('error', `Error handling swipe action: ${error}`);
      throw error;
    }
  }

  /**
   * Handle message sending with gamification integration
   */
  async handleMessageSent(
    userId: string, 
    recipientId: string, 
    messageType: 'first' | 'reply',
    mode: string
  ): Promise<{
    pointsAwarded: number;
    challengeProgress: any[];
    notifications: string[];
  }> {
    try {
      this.log('info', `Processing message sent: ${userId} -> ${recipientId} (${messageType}) in ${mode}`);

      const notifications: string[] = [];
      let totalPointsAwarded = 0;

      // Award points for messaging activity
      try {
        const messageReward = messageType === 'first' 
          ? await this.activityRewardService.awardFirstMessagePoints(userId, mode)
          : await this.activityRewardService.awardReplyPoints(userId, mode);

        if (messageReward && messageReward.amount > 0) {
          totalPointsAwarded += messageReward.amount;
          notifications.push(`Earned ${messageReward.amount} points for messaging!`);
        }
      } catch (error) {
        this.log('error', `Failed to award message points: ${error}`);
      }

      // Update challenge progress for messaging
      const challengeUpdates = await this.updateChallengeProgress(
        userId, 
        messageType === 'first' ? 'first_message' : 'reply_message', 
        mode, 
        false
      );

      // Award challenge completion bonuses
      for (const update of challengeUpdates) {
        if (update.completed && update.reward > 0) {
          totalPointsAwarded += update.reward;
          notifications.push(`🏆 Challenge completed: ${update.reward} points!`);
        }
      }

      return {
        pointsAwarded: totalPointsAwarded,
        challengeProgress: challengeUpdates,
        notifications
      };

    } catch (error) {
      this.log('error', `Error handling message sent: ${error}`);
      throw error;
    }
  }

  /**
   * Handle content upload with gamification integration
   */
  async handleContentUpload(
    userId: string, 
    contentType: 'photo' | 'video' | 'story_photo' | 'story_video',
    contentUrl: string,
    mode?: string
  ): Promise<{
    pointsAwarded: number;
    challengeProgress: any[];
    notifications: string[];
  }> {
    try {
      this.log('info', `Processing content upload: ${userId} uploaded ${contentType}`);

      const notifications: string[] = [];
      let totalPointsAwarded = 0;

      // Award points for content upload
      try {
        const uploadReward = await this.activityRewardService.awardContentUploadPoints(
          userId, 
          contentType, 
          contentUrl
        );

        if (uploadReward && uploadReward.amount > 0) {
          totalPointsAwarded += uploadReward.amount;
          notifications.push(`Earned ${uploadReward.amount} points for uploading ${contentType}!`);
        }
      } catch (error) {
        this.log('error', `Failed to award upload points: ${error}`);
      }

      // Update challenge progress for content upload
      const challengeUpdates = await this.updateChallengeProgress(
        userId, 
        'content_upload', 
        mode || 'universal', 
        false,
        { contentType }
      );

      // Award challenge completion bonuses
      for (const update of challengeUpdates) {
        if (update.completed && update.reward > 0) {
          totalPointsAwarded += update.reward;
          notifications.push(`🏆 Challenge completed: ${update.reward} points!`);
        }
      }

      return {
        pointsAwarded: totalPointsAwarded,
        challengeProgress: challengeUpdates,
        notifications
      };

    } catch (error) {
      this.log('error', `Error handling content upload: ${error}`);
      throw error;
    }
  }

  /**
   * Handle profile update with gamification integration
   */
  async handleProfileUpdate(
    userId: string, 
    updateType: 'bio' | 'completion' | 'photo' | 'basic_info'
  ): Promise<{
    pointsAwarded: number;
    challengeProgress: any[];
    notifications: string[];
  }> {
    try {
      this.log('info', `Processing profile update: ${userId} updated ${updateType}`);

      const notifications: string[] = [];
      let totalPointsAwarded = 0;

      // Award points for profile updates
      try {
        let updateReward;
        switch (updateType) {
          case 'bio':
            updateReward = await this.activityRewardService.awardBioUpdatePoints(userId);
            break;
          case 'completion':
            updateReward = await this.activityRewardService.awardProfileCompletionPoints(userId);
            break;
          default:
            updateReward = { pointsAwarded: 0 };
        }

        if (updateReward && ('amount' in updateReward ? updateReward.amount : updateReward.pointsAwarded) > 0) {
          const points = 'amount' in updateReward ? updateReward.amount : updateReward.pointsAwarded;
          totalPointsAwarded += points;
          notifications.push(`Earned ${points} points for updating your profile!`);
        }
      } catch (error) {
        this.log('error', `Failed to award profile update points: ${error}`);
      }

      // Update challenge progress for profile updates
      const challengeUpdates = await this.updateChallengeProgress(
        userId, 
        'profile_update', 
        'universal', 
        false,
        { updateType }
      );

      // Award challenge completion bonuses
      for (const update of challengeUpdates) {
        if (update.completed && update.reward > 0) {
          totalPointsAwarded += update.reward;
          notifications.push(`🏆 Challenge completed: ${update.reward} points!`);
        }
      }

      return {
        pointsAwarded: totalPointsAwarded,
        challengeProgress: challengeUpdates,
        notifications
      };

    } catch (error) {
      this.log('error', `Error handling profile update: ${error}`);
      throw error;
    }
  }

  /**
   * Update challenge progress for various actions
   */
  private async updateChallengeProgress(
    userId: string, 
    actionType: string, 
    mode: string, 
    isMatch: boolean,
    metadata?: any
  ): Promise<any[]> {
    try {
      const updates = await this.challengeProgressService.updateProgress(
        userId,
        actionType,
        mode,
        { isMatch, ...metadata }
      );

      return updates || [];
    } catch (error) {
      this.log('error', `Failed to update challenge progress: ${error}`);
      return [];
    }
  }

  /**
   * Send gamification notification for match
   */
  private async sendMatchNotification(userId: string, matchResult: any): Promise<void> {
    try {
      const templates = NotificationService.getNotificationTemplates();
      const matchNotification = templates.new_match({
        targetUserName: matchResult.targetUserName || 'Someone',
        matchId: matchResult.matchId,
        mode: matchResult.mode
      });

      await NotificationService.sendToUser({
        ...matchNotification,
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send match notification: ${error}`);
    }
  }

  /**
   * Get user's current swipe status
   */
  async getUserSwipeStatus(userId: string): Promise<{
    freeSwipesRemaining: number;
    purchasedSwipesRemaining: number;
    pointsBalance: number;
    canSwipe: boolean;
    nextFreeSwipeReset: Date;
  }> {
    try {
      const swipeStatus = await this.swipeIntegrationService.getUserSwipeStatus(userId);
      const userBalance = await this.pointsService.getUserBalance(userId);
      
      return {
        freeSwipesRemaining: swipeStatus.freeSwipesRemaining,
        purchasedSwipesRemaining: swipeStatus.purchasedSwipesRemaining,
        pointsBalance: userBalance.currentPoints,
        canSwipe: swipeStatus.canSwipe,
        nextFreeSwipeReset: swipeStatus.nextResetTime
      };
    } catch (error) {
      this.log('error', `Error getting user swipe status: ${error}`);
      throw error;
    }
  }

  /**
   * Handle daily login with gamification rewards
   */
  async handleDailyLogin(userId: string): Promise<{
    pointsAwarded: number;
    streakBonus: number;
    notifications: string[];
  }> {
    try {
      this.log('info', `Processing daily login for user: ${userId}`);

      const loginReward = await this.activityRewardService.awardLoginPoints(userId);
      const notifications: string[] = [];

      const pointsAwarded = loginReward?.amount || 0;
      const streakBonus = loginReward?.streakBonus || 0;

      if (pointsAwarded > 0) {
        notifications.push(`Welcome back! Earned ${pointsAwarded} points for logging in!`);
      }

      if (streakBonus > 0) {
        notifications.push(`🔥 Login streak bonus: ${streakBonus} points!`);
      }

      return {
        pointsAwarded,
        streakBonus,
        notifications
      };

    } catch (error) {
      this.log('error', `Error handling daily login: ${error}`);
      throw error;
    }
  }
}

// Export singleton instance
export const matchIntegrationService = new MatchIntegrationService();