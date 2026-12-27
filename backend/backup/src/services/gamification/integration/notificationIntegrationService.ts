import { BaseGamificationService } from '../core/baseService';
import { NotificationService } from '../../notifications/core/notificationService';

/**
 * Notification Integration Service
 * Handles gamification-specific notifications and integrates with existing notification system
 */
export class NotificationIntegrationService extends BaseGamificationService {
  
  constructor() {
    super('NotificationIntegrationService');
  }

  protected async onInitialize(): Promise<void> {
    this.log('info', 'Initializing NotificationIntegrationService');
  }

  /**
   * Send points earned notification
   */
  async sendPointsEarnedNotification(
    userId: string, 
    points: number, 
    reason: string, 
    metadata?: any
  ): Promise<void> {
    try {
      await NotificationService.sendToUser({
        type: 'gamification_points_earned',
        title: `+${points} Points! 🎯`,
        body: this.getPointsEarnedMessage(reason, points),
        data: {
          points,
          reason,
          ...metadata
        },
        priority: 'medium',
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send points earned notification: ${error}`);
    }
  }

  /**
   * Send challenge completed notification
   */
  async sendChallengeCompletedNotification(
    userId: string, 
    challengeTitle: string, 
    reward: number,
    challengeType: 'daily' | 'weekly' | 'mega'
  ): Promise<void> {
    try {
      const emoji = challengeType === 'mega' ? '🏆' : challengeType === 'weekly' ? '⭐' : '✅';
      
      await NotificationService.sendToUser({
        type: 'gamification_challenge_completed',
        title: `${emoji} Challenge Complete!`,
        body: `"${challengeTitle}" completed! Earned ${reward} points.`,
        data: {
          challengeTitle,
          reward,
          challengeType
        },
        priority: challengeType === 'mega' ? 'high' : 'medium',
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send challenge completed notification: ${error}`);
    }
  }

  /**
   * Send streak milestone notification
   */
  async sendStreakMilestoneNotification(
    userId: string, 
    streakType: 'login' | 'challenge' | 'quiz' | 'content',
    streakCount: number,
    bonus: number
  ): Promise<void> {
    try {
      const streakEmojis = {
        login: '🔥',
        challenge: '💪',
        quiz: '🧠',
        content: '📸'
      };

      await NotificationService.sendToUser({
        type: 'gamification_streak_milestone',
        title: `${streakEmojis[streakType]} ${streakCount}-Day Streak!`,
        body: `Amazing ${streakType} streak! Bonus: ${bonus} points.`,
        data: {
          streakType,
          streakCount,
          bonus
        },
        priority: 'high',
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send streak milestone notification: ${error}`);
    }
  }

  /**
   * Send quiz available notification
   */
  async sendDailyQuizNotification(userId: string, quizQuestion: string): Promise<void> {
    try {
      await NotificationService.sendToUser({
        type: 'gamification_daily_quiz',
        title: '🧠 Daily Quiz Available!',
        body: 'Test your dating knowledge and earn points!',
        data: {
          quizQuestion: quizQuestion.substring(0, 100) + '...'
        },
        priority: 'medium',
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send daily quiz notification: ${error}`);
    }
  }

  /**
   * Send swipes running low notification
   */
  async sendSwipesRunningLowNotification(
    userId: string, 
    remainingSwipes: number,
    pointsBalance: number
  ): Promise<void> {
    try {
      const message = remainingSwipes === 0 
        ? `Out of swipes! ${pointsBalance >= 10 ? 'Use points to get more' : 'Complete challenges to earn points'}.`
        : `Only ${remainingSwipes} swipes left! Earn points to get more.`;

      await NotificationService.sendToUser({
        type: 'gamification_swipes_low',
        title: '⚡ Running Low on Swipes',
        body: message,
        data: {
          remainingSwipes,
          pointsBalance,
          canPurchase: pointsBalance >= 10
        },
        priority: 'medium',
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send swipes running low notification: ${error}`);
    }
  }

  /**
   * Send emergency swipes available notification
   */
  async sendEmergencySwipesAvailableNotification(
    userId: string, 
    availableOptions: string[]
  ): Promise<void> {
    try {
      await NotificationService.sendToUser({
        type: 'gamification_emergency_swipes',
        title: '🆘 Emergency Swipes Available!',
        body: `Get more swipes by ${availableOptions.join(', ')}.`,
        data: {
          availableOptions
        },
        priority: 'medium',
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send emergency swipes notification: ${error}`);
    }
  }

  /**
   * Send weekly milestone notification
   */
  async sendWeeklyMilestoneNotification(
    userId: string, 
    milestone: string, 
    reward: number
  ): Promise<void> {
    try {
      await NotificationService.sendToUser({
        type: 'gamification_weekly_milestone',
        title: '🎯 Weekly Milestone Achieved!',
        body: `${milestone} completed! Earned ${reward} points.`,
        data: {
          milestone,
          reward
        },
        priority: 'high',
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send weekly milestone notification: ${error}`);
    }
  }

  /**
   * Send points limit reached notification
   */
  async sendPointsLimitReachedNotification(userId: string): Promise<void> {
    try {
      await NotificationService.sendToUser({
        type: 'gamification_points_limit',
        title: '💰 Points Wallet Full!',
        body: 'You\'ve reached the 1000 point limit. Spend some points to earn more!',
        data: {
          currentPoints: 1000,
          maxPoints: 1000
        },
        priority: 'medium',
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send points limit notification: ${error}`);
    }
  }

  /**
   * Send level up notification (if implementing levels in future)
   */
  async sendLevelUpNotification(
    userId: string, 
    newLevel: number, 
    reward: number
  ): Promise<void> {
    try {
      await NotificationService.sendToUser({
        type: 'gamification_level_up',
        title: `🎉 Level ${newLevel} Reached!`,
        body: `Congratulations! You've earned ${reward} bonus points.`,
        data: {
          newLevel,
          reward
        },
        priority: 'highest',
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send level up notification: ${error}`);
    }
  }

  /**
   * Send daily reset notification
   */
  async sendDailyResetNotification(userId: string): Promise<void> {
    try {
      await NotificationService.sendToUser({
        type: 'gamification_daily_reset',
        title: '🌅 New Day, New Opportunities!',
        body: 'Your daily swipes have been refreshed. New challenges await!',
        data: {
          freeSwipes: 30,
          newChallenges: true
        },
        priority: 'low',
        userId
      });
    } catch (error) {
      this.log('error', `Failed to send daily reset notification: ${error}`);
    }
  }

  /**
   * Send batch notifications for multiple users
   */
  async sendBatchGamificationNotifications(
    notifications: Array<{
      userId: string;
      type: string;
      title: string;
      body: string;
      data?: any;
      priority?: 'low' | 'medium' | 'high' | 'highest';
    }>
  ): Promise<void> {
    try {
      const notificationPayloads = notifications.map(notification => ({
        type: notification.type,
        title: notification.title,
        body: notification.body,
        data: notification.data || {},
        priority: notification.priority || 'medium',
        userId: notification.userId
      }));

      await NotificationService.sendBatchNotifications(notificationPayloads);
    } catch (error) {
      this.log('error', `Failed to send batch gamification notifications: ${error}`);
    }
  }

  /**
   * Get appropriate message for points earned
   */
  private getPointsEarnedMessage(reason: string, points: number): string {
    const messages: { [key: string]: string } = {
      'daily_login': `Daily login bonus: ${points} points!`,
      'profile_completion': `Profile completed: ${points} points!`,
      'bio_update': `Bio updated: ${points} points!`,
      'photo_upload': `Photo uploaded: ${points} points!`,
      'video_upload': `Video uploaded: ${points} points!`,
      'story_upload': `Story shared: ${points} points!`,
      'first_message': `First message sent: ${points} points!`,
      'message_reply': `Message replied: ${points} points!`,
      'match_made': `New match: ${points} points!`,
      'like_received': `Someone liked you: ${points} points!`,
      'swipe_activity': `Swiping activity: ${points} points!`,
      'challenge_completion': `Challenge completed: ${points} points!`,
      'quiz_correct': `Quiz answered correctly: ${points} points!`,
      'quiz_participation': `Quiz participation: ${points} points!`,
      'weekly_milestone': `Weekly milestone: ${points} points!`,
      'streak_bonus': `Streak bonus: ${points} points!`,
      'content_engagement': `Content engagement: ${points} points!`,
      'quality_bonus': `Quality content bonus: ${points} points!`
    };

    return messages[reason] || `Earned ${points} points!`;
  }

  /**
   * Register gamification notification types with the notification system
   */
  static registerGamificationNotificationTypes(): void {
    // This method would extend the notification system's type mappings
    // to include gamification-specific notification types
    // Implementation depends on how the notification system handles type registration
  }
}

// Export singleton instance
export const notificationIntegrationService = new NotificationIntegrationService();