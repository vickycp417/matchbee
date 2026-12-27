import { BaseGamificationService } from '../core/baseService';
import { ActivityRewardService } from '../core/activityRewardService';
import { ChallengeProgressService } from '../challenges/challengeProgressService';

/**
 * Chat Integration Service
 * Handles integration between gamification system and chat/messaging systems
 */
export class ChatIntegrationService extends BaseGamificationService {
  private activityService: ActivityRewardService;
  private challengeProgressService: ChallengeProgressService;

  constructor() {
    super('ChatIntegrationService');
    this.activityService = new ActivityRewardService(new (require('../core/pointsService')).PointsService());
    this.challengeProgressService = new ChallengeProgressService();
  }

  async initialize(): Promise<void> {
    await super.initialize();
    await Promise.all([
      this.activityService.initialize(),
      // Services initialize themselves when needed
    ]);
  }

  /**
   * Award points for sending first message
   */
  async awardFirstMessageReward(userId: string, matchId: string, mode: string): Promise<{
    pointsAwarded: number;
    challengeProgress?: any;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId, matchId, mode }, ['userId', 'matchId', 'mode']);

    try {
      // Award first message reward
      const messageReward = await this.activityService.awardSocialMilestoneReward(userId, 'first_message');

      // Track challenge progress
      let challengeProgress;
      try {
        await this.challengeProgressService.trackProgress(userId, 'first_message', {
          matchId,
          mode,
          timestamp: new Date()
        });

        // Track conversation started
        await this.challengeProgressService.trackProgress(userId, 'conversation_started', {
          matchId,
          mode,
          timestamp: new Date()
        });

      } catch (challengeError) {
        console.warn('Failed to track challenge progress for first message:', challengeError);
      }

      return {
        pointsAwarded: messageReward?.amount || 0,
        challengeProgress
      };

    } catch (error) {
      throw this.handleError(error, 'awardFirstMessageReward');
    }
  }

  /**
   * Award points for replying to message
   */
  async awardMessageReplyReward(userId: string, matchId: string, mode: string): Promise<{
    pointsAwarded: number;
    challengeProgress?: any;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId, matchId, mode }, ['userId', 'matchId', 'mode']);

    try {
      // Award message reply reward
      const replyReward = await this.activityService.awardSocialMilestoneReward(userId, 'reply_message');

      // Track challenge progress
      let challengeProgress;
      try {
        await this.challengeProgressService.trackProgress(userId, 'message_reply', {
          matchId,
          mode,
          timestamp: new Date()
        });

        // Track active conversation
        await this.challengeProgressService.trackProgress(userId, 'active_conversation', {
          matchId,
          mode,
          timestamp: new Date()
        });

      } catch (challengeError) {
        console.warn('Failed to track challenge progress for message reply:', challengeError);
      }

      return {
        pointsAwarded: replyReward?.amount || 0,
        challengeProgress
      };

    } catch (error) {
      throw this.handleError(error, 'awardMessageReplyReward');
    }
  }

  /**
   * Track message sending for challenge progress (without points)
   */
  async trackMessageSent(userId: string, matchId: string, mode: string, messageType: 'text' | 'media' | 'voice' = 'text'): Promise<{
    challengeProgress?: any;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId, matchId, mode }, ['userId', 'matchId', 'mode']);

    try {
      // Track challenge progress for message sending
      let challengeProgress;
      try {
        await this.challengeProgressService.trackProgress(userId, 'message_sent', {
          matchId,
          mode,
          messageType,
          timestamp: new Date()
        });

        // Track specific message types
        if (messageType !== 'text') {
          await this.challengeProgressService.trackProgress(userId, `${messageType}_message_sent`, {
            matchId,
            mode,
            timestamp: new Date()
          });
        }

        // Track mode-specific messaging
        await this.challengeProgressService.trackProgress(userId, `${mode}_message`, {
          matchId,
          messageType,
          timestamp: new Date()
        });

      } catch (challengeError) {
        console.warn('Failed to track challenge progress for message sent:', challengeError);
      }

      return {
        challengeProgress
      };

    } catch (error) {
      throw this.handleError(error, 'trackMessageSent');
    }
  }

  /**
   * Track conversation milestone achievements
   */
  async trackConversationMilestone(
    userId: string, 
    matchId: string, 
    mode: string, 
    milestone: 'first_exchange' | 'long_conversation' | 'daily_chat' | 'week_long_chat'
  ): Promise<{
    challengeProgress?: any;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId, matchId, mode, milestone }, ['userId', 'matchId', 'mode', 'milestone']);

    try {
      // Track challenge progress for conversation milestones
      let challengeProgress;
      try {
        await this.challengeProgressService.trackProgress(userId, `conversation_${milestone}`, {
          matchId,
          mode,
          timestamp: new Date()
        });

      } catch (challengeError) {
        console.warn('Failed to track challenge progress for conversation milestone:', challengeError);
      }

      return {
        challengeProgress
      };

    } catch (error) {
      throw this.handleError(error, 'trackConversationMilestone');
    }
  }

  /**
   * Track ninja-specific chat actions (reveals, secret messages, etc.)
   */
  async trackNinjaChatAction(
    userId: string, 
    matchId: string, 
    action: 'secret_message' | 'reveal_request' | 'reveal_accept' | 'reveal_decline'
  ): Promise<{
    challengeProgress?: any;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId, matchId, action }, ['userId', 'matchId', 'action']);

    try {
      // Track challenge progress for ninja chat actions
      let challengeProgress;
      try {
        await this.challengeProgressService.trackProgress(userId, `ninja_${action}`, {
          matchId,
          timestamp: new Date()
        });

        // Track general ninja activity
        await this.challengeProgressService.trackProgress(userId, 'ninja_activity', {
          matchId,
          action,
          timestamp: new Date()
        });

      } catch (challengeError) {
        console.warn('Failed to track challenge progress for ninja chat action:', challengeError);
      }

      return {
        challengeProgress
      };

    } catch (error) {
      throw this.handleError(error, 'trackNinjaChatAction');
    }
  }

  /**
   * Get chat activity stats for user
   */
  async getChatActivityStats(userId: string): Promise<{
    conversationsStarted: number;
    messagesReplied: number;
    activeConversations: number;
    lastMessageTime?: Date;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      // This would typically query the challenge progress or user activity data
      // For now, return placeholder data
      return {
        conversationsStarted: 0,
        messagesReplied: 0,
        activeConversations: 0,
        lastMessageTime: undefined
      };

    } catch (error) {
      throw this.handleError(error, 'getChatActivityStats');
    }
  }
}

// Export singleton instance
export const chatIntegrationService = new ChatIntegrationService();