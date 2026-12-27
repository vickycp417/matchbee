import mongoose from 'mongoose';
import { NotificationSettings } from '../../models/Notification';
import { NotificationPayload,NotificationService } from './core/notificationService';

export interface PriorityNotificationPayload extends NotificationPayload {
  compatibilityScore?: number;
  urgencyLevel?: 'low' | 'medium' | 'high' | 'urgent';
  batchable?: boolean;
  quietHoursOverride?: boolean;
}

export interface BatchNotificationGroup {
  userId: string;
  notifications: PriorityNotificationPayload[];
  totalScore: number;
  batchType: string;
}

export interface NotificationDeliveryOptions {
  respectQuietHours?: boolean;
  maxRetries?: number;
  delayBetweenRetries?: number;
  batchSimilar?: boolean;
  priorityThreshold?: number;
}

export class NotificationPriorityService {
  private static readonly PRIORITY_WEIGHTS = {
    compatibility: 0.4,
    urgency: 0.3,
    recency: 0.2,
    userEngagement: 0.1
  };

  private static readonly BATCH_DELAY_MS = 5 * 60 * 1000; // 5 minutes
  private static readonly HIGH_PRIORITY_THRESHOLD = 0.8;
  private static readonly URGENT_PRIORITY_THRESHOLD = 0.95;

  /**
   * Calculate priority score for a notification based on multiple factors
   */
  static calculatePriorityScore(notification: PriorityNotificationPayload, userContext?: any): number {
    let score = 0;

    // Compatibility score factor (0.4 weight)
    if (notification.compatibilityScore) {
      score += (notification.compatibilityScore / 100) * this.PRIORITY_WEIGHTS.compatibility;
    }

    // Urgency level factor (0.3 weight)
    const urgencyScores = { low: 0.2, medium: 0.5, high: 0.8, urgent: 1.0 };
    const urgencyScore = urgencyScores[notification.urgencyLevel || 'medium'];
    score += urgencyScore * this.PRIORITY_WEIGHTS.urgency;

    // Recency factor (0.2 weight) - newer notifications get higher priority
    const now = Date.now();
    const notificationAge = now - (notification.data?.timestamp || now);
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    const recencyScore = Math.max(0, 1 - (notificationAge / maxAge));
    score += recencyScore * this.PRIORITY_WEIGHTS.recency;

    // User engagement factor (0.1 weight)
    if (userContext?.engagementScore) {
      score += (userContext.engagementScore / 100) * this.PRIORITY_WEIGHTS.userEngagement;
    }

    // Type-specific priority adjustments
    score = this.adjustScoreByType(notification.type, score);

    return Math.min(1.0, Math.max(0.0, score));
  }

  /**
   * Adjust priority score based on notification type
   */
  private static adjustScoreByType(type: string, baseScore: number): number {
    const typeMultipliers: { [key: string]: number } = {
      'new_match': 1.2,
      'super_like_received': 1.3,
      'new_message': 1.1,
      'ninja_revealed': 1.25,
      'chat_expiring_soon': 1.15,
      'safety_alert': 1.5,
      'profile_under_review': 1.4,
      'someone_liked_you': 0.9,
      'profile_view': 0.7,
      'inactive_reminder': 0.6,
      'weekly_recap': 0.4,
      'profile_completion': 0.5
    };

    const multiplier = typeMultipliers[type] || 1.0;
    return baseScore * multiplier;
  }

  /**
   * Send notification with priority scoring and intelligent delivery
   */
  static async sendPriorityNotification(
    notification: PriorityNotificationPayload,
    options: NotificationDeliveryOptions = {}
  ) {
    try {
      // Get user context for priority calculation
      const userContext = await this.getUserContext(notification.userId);

      // Calculate priority score
      const priorityScore = this.calculatePriorityScore(notification, userContext);

      // Update notification priority based on score
      notification.priority = this.mapScoreToPriority(priorityScore);

      // Check if notification should be batched
      if (options.batchSimilar && notification.batchable !== false && priorityScore < (options.priorityThreshold || this.HIGH_PRIORITY_THRESHOLD)) {
        return await this.addToBatch(notification, priorityScore);
      }

      // Check quiet hours unless it's urgent or override is set
      if (options.respectQuietHours !== false && !notification.quietHoursOverride && priorityScore < this.URGENT_PRIORITY_THRESHOLD) {
        const settings = await NotificationService.getUserSettings(notification.userId);
        if (this.isQuietHours(settings)) {
          return await this.scheduleForLater(notification, settings);
        }
      }

      // Send immediately for high priority notifications
      const result = await NotificationService.sendToUser(notification);

      // Log priority metrics
      await this.logPriorityMetrics(notification, priorityScore, result);

      return {
        ...result,
        priorityScore,
        deliveryMethod: 'immediate'
      };
    } catch (error) {
      console.error('Error sending priority notification:', error);
      throw error;
    }
  }

  /**
   * Map priority score to notification priority level
   */
  private static mapScoreToPriority(score: number): 'low' | 'medium' | 'high' | 'highest' | 'system' {
    if (score >= this.URGENT_PRIORITY_THRESHOLD) return 'system';
    if (score >= this.HIGH_PRIORITY_THRESHOLD) return 'highest';
    if (score >= 0.6) return 'high';
    if (score >= 0.3) return 'medium';
    return 'low';
  }

  /**
   * Get user context for priority calculation
   */
  private static async getUserContext(userId: string) {
    try {
      const User = mongoose.model('User');
      const Match = mongoose.model('Match');

      // Get user engagement metrics
      const user = await User.findById(userId).select('lastActive createdAt');
      if (!user) return null;

      // Calculate engagement score based on recent activity
      const daysSinceLastActive = Math.floor((Date.now() - user.lastActive.getTime()) / (24 * 60 * 60 * 1000));
      const engagementScore = Math.max(0, 100 - (daysSinceLastActive * 10));

      // Get recent match success rate
      const recentMatches = await Match.find({
        $or: [{ userId }, { targetUserId: userId }],
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
      });

      const matchSuccessRate = recentMatches.length > 0
        ? (recentMatches.filter(m => m.isMatch).length / recentMatches.length) * 100
        : 50; // Default to 50% if no recent data

      return {
        engagementScore,
        matchSuccessRate,
        daysSinceLastActive,
        totalMatches: recentMatches.length
      };
    } catch (error) {
      console.error('Error getting user context:', error);
      return null;
    }
  }

  /**
   * Add notification to batch for later delivery
   */
  private static async addToBatch(notification: PriorityNotificationPayload, priorityScore: number) {
    // Implementation would use Redis or in-memory cache to batch notifications
    // For now, we'll simulate batching by delaying and then sending
    console.log(`Batching notification for user ${notification.userId} with score ${priorityScore}`);

    // In a real implementation, this would add to a batch queue
    setTimeout(async () => {
      try {
        await NotificationService.sendToUser(notification);
        console.log(`Batched notification sent to user ${notification.userId}`);
      } catch (error) {
        console.error('Error sending batched notification:', error);
      }
    }, this.BATCH_DELAY_MS);

    return {
      success: 1,
      failure: 0,
      priorityScore,
      deliveryMethod: 'batched',
      scheduledFor: new Date(Date.now() + this.BATCH_DELAY_MS)
    };
  }

  /**
   * Schedule notification for delivery after quiet hours
   */
  private static async scheduleForLater(notification: PriorityNotificationPayload, settings: any) {
    const nextDeliveryTime = this.calculateNextDeliveryTime(settings);

    console.log(`Scheduling notification for user ${notification.userId} at ${nextDeliveryTime}`);

    // In a real implementation, this would use a job queue like Bull or Agenda
    const delay = nextDeliveryTime.getTime() - Date.now();
    setTimeout(async () => {
      try {
        await NotificationService.sendToUser(notification);
        console.log(`Scheduled notification sent to user ${notification.userId}`);
      } catch (error) {
        console.error('Error sending scheduled notification:', error);
      }
    }, delay);

    return {
      success: 1,
      failure: 0,
      deliveryMethod: 'scheduled',
      scheduledFor: nextDeliveryTime
    };
  }

  /**
   * Calculate next delivery time based on user's quiet hours
   */
  private static calculateNextDeliveryTime(settings: any): Date {
    const now = new Date();
    const nextDelivery = new Date(now);

    if (settings.quietHoursEnd) {
      const [endHour, endMin] = settings.quietHoursEnd.split(':').map(Number);
      nextDelivery.setHours(endHour, endMin, 0, 0);

      // If end time is today but already passed, schedule for tomorrow
      if (nextDelivery <= now) {
        nextDelivery.setDate(nextDelivery.getDate() + 1);
      }
    } else {
      // Default to 8 AM next day if no quiet hours end time
      nextDelivery.setDate(nextDelivery.getDate() + 1);
      nextDelivery.setHours(8, 0, 0, 0);
    }

    return nextDelivery;
  }

  /**
   * Check if current time is within user's quiet hours
   */
  private static isQuietHours(settings: any): boolean {
    if (!settings.quietHoursStart || !settings.quietHoursEnd) {
      return false;
    }

    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();

    const [startHour, startMin] = settings.quietHoursStart.split(':').map(Number);
    const [endHour, endMin] = settings.quietHoursEnd.split(':').map(Number);

    const startTime = startHour * 60 + startMin;
    const endTime = endHour * 60 + endMin;

    if (startTime <= endTime) {
      return currentTime >= startTime && currentTime <= endTime;
    } else {
      // Quiet hours span midnight
      return currentTime >= startTime || currentTime <= endTime;
    }
  }

  /**
   * Enhanced batch notification processing
   */
  static async sendBatchNotifications(
    notifications: PriorityNotificationPayload[],
    options: NotificationDeliveryOptions = {}
  ) {
    try {
      // Group notifications by user and calculate batch priorities
      const userGroups = this.groupNotificationsByUser(notifications);

      // Sort groups by priority
      const sortedGroups = userGroups.sort((a, b) => b.totalScore - a.totalScore);

      const results = [];

      for (const group of sortedGroups) {
        if (group.notifications.length === 1) {
          // Send single notifications immediately
          const result = await this.sendPriorityNotification(group.notifications[0], options);
          results.push(result);
        } else {
          // Process batch for this user
          const batchResult = await this.processBatchForUser(group, options);
          results.push(batchResult);
        }
      }

      return {
        successful: results.filter(r => r.success > 0).length,
        failed: results.filter(r => r.failure > 0).length,
        results,
        totalProcessed: notifications.length
      };
    } catch (error) {
      console.error('Error sending batch notifications:', error);
      throw error;
    }
  }

  /**
   * Group notifications by user for batch processing
   */
  private static groupNotificationsByUser(notifications: PriorityNotificationPayload[]): BatchNotificationGroup[] {
    const groups: { [userId: string]: BatchNotificationGroup } = {};

    for (const notification of notifications) {
      if (!groups[notification.userId]) {
        groups[notification.userId] = {
          userId: notification.userId,
          notifications: [],
          totalScore: 0,
          batchType: 'mixed'
        };
      }

      const priorityScore = this.calculatePriorityScore(notification);
      groups[notification.userId].notifications.push(notification);
      groups[notification.userId].totalScore += priorityScore;
    }

    // Calculate average scores and determine batch types
    return Object.values(groups).map(group => ({
      ...group,
      totalScore: group.totalScore / group.notifications.length,
      batchType: this.determineBatchType(group.notifications)
    }));
  }

  /**
   * Determine the type of batch based on notification types
   */
  private static determineBatchType(notifications: PriorityNotificationPayload[]): string {
    const types = [...new Set(notifications.map(n => n.type))];

    if (types.length === 1) return types[0];
    if (types.every(t => ['someone_liked_you', 'profile_view'].includes(t))) return 'engagement';
    if (types.every(t => ['new_message', 'chat_expiring_soon'].includes(t))) return 'messaging';
    if (types.every(t => ['new_match', 'super_like_received'].includes(t))) return 'matching';

    return 'mixed';
  }

  /**
   * Process batch notifications for a single user
   */
  private static async processBatchForUser(
    group: BatchNotificationGroup,
    options: NotificationDeliveryOptions
  ) {
    try {
      // Check if any notification in the batch is high priority
      const hasHighPriority = group.notifications.some(n =>
        this.calculatePriorityScore(n) >= this.HIGH_PRIORITY_THRESHOLD
      );

      if (hasHighPriority) {
        // Send high priority notifications immediately, batch the rest
        const highPriorityNotifications = group.notifications.filter(n =>
          this.calculatePriorityScore(n) >= this.HIGH_PRIORITY_THRESHOLD
        );
        const lowPriorityNotifications = group.notifications.filter(n =>
          this.calculatePriorityScore(n) < this.HIGH_PRIORITY_THRESHOLD
        );

        // Send high priority immediately
        const highPriorityResults = await Promise.all(
          highPriorityNotifications.map(n => this.sendPriorityNotification(n, options))
        );

        // Batch low priority
        let batchResult = null;
        if (lowPriorityNotifications.length > 0) {
          batchResult = await this.createBatchNotification(group.userId, lowPriorityNotifications);
        }

        return {
          success: highPriorityResults.filter(r => r.success > 0).length + (batchResult?.success || 0),
          failure: highPriorityResults.filter(r => r.failure > 0).length + (batchResult?.failure || 0),
          deliveryMethod: 'mixed',
          highPriorityCount: highPriorityNotifications.length,
          batchedCount: lowPriorityNotifications.length
        };
      } else {
        // Batch all notifications
        return await this.createBatchNotification(group.userId, group.notifications);
      }
    } catch (error) {
      console.error('Error processing batch for user:', error);
      return { success: 0, failure: group.notifications.length, error: (error as Error).message };
    }
  }

  /**
   * Create a single batched notification from multiple notifications
   */
  private static async createBatchNotification(userId: string, notifications: PriorityNotificationPayload[]) {
    try {
      const batchType = this.determineBatchType(notifications);
      const batchNotification = this.createBatchMessage(batchType, notifications);

      const result = await NotificationService.sendToUser({
        ...batchNotification,
        userId,
        priority: 'medium',
        data: {
          batchedNotifications: notifications.map(n => ({
            type: n.type,
            title: n.title,
            data: n.data
          }))
        }
      });

      return {
        ...result,
        deliveryMethod: 'batched',
        batchedCount: notifications.length
      };
    } catch (error) {
      console.error('Error creating batch notification:', error);
      throw error;
    }
  }

  /**
   * Create batched message content based on notification types
   */
  private static createBatchMessage(batchType: string, notifications: PriorityNotificationPayload[]) {
    const count = notifications.length;

    switch (batchType) {
      case 'engagement':
        return {
          type: 'batch_engagement',
          title: `${count} new interactions! 💕`,
          body: `You have ${count} new likes and profile views`
        };

      case 'messaging':
        return {
          type: 'batch_messaging',
          title: `${count} message updates 💬`,
          body: `You have new messages and chat updates`
        };

      case 'matching':
        return {
          type: 'batch_matching',
          title: `${count} new matches! 🎉`,
          body: `You have new matches waiting for you`
        };

      default:
        return {
          type: 'batch_mixed',
          title: `${count} new updates! 🔔`,
          body: `You have ${count} new notifications`
        };
    }
  }

  /**
   * Log priority metrics for analytics
   */
  private static async logPriorityMetrics(
    notification: PriorityNotificationPayload,
    priorityScore: number,
    result: any
  ) {
    try {
      // In a real implementation, this would log to analytics service
      console.log('Priority Metrics:', {
        userId: notification.userId,
        type: notification.type,
        priorityScore: priorityScore.toFixed(3),
        finalPriority: notification.priority,
        compatibilityScore: notification.compatibilityScore,
        urgencyLevel: notification.urgencyLevel,
        deliverySuccess: result.success > 0,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error logging priority metrics:', error);
    }
  }

  /**
   * Get notification delivery statistics
   */
  static async getDeliveryStats(userId?: string, days: number = 7) {
    try {
      // This would integrate with the existing NotificationService stats
      const baseStats = await NotificationService.getDeliveryStats(days);

      // Add priority-specific metrics
      return {
        ...baseStats,
        priorityDistribution: {
          system: 0, // Would be calculated from actual data
          highest: 0,
          high: 0,
          medium: 0,
          low: 0
        },
        deliveryMethods: {
          immediate: 0,
          batched: 0,
          scheduled: 0
        },
        averagePriorityScore: 0.5 // Would be calculated from actual data
      };
    } catch (error) {
      console.error('Error getting delivery stats:', error);
      throw error;
    }
  }

  /**
   * Update user notification preferences with priority settings
   */
  static async updatePriorityPreferences(userId: string, preferences: {
    quietHoursStart?: string;
    quietHoursEnd?: string;
    batchSimilarNotifications?: boolean;
    highPriorityOverride?: boolean;
    maxNotificationsPerHour?: number;
  }) {
    try {
      const settings = await NotificationSettings.findOneAndUpdate(
        { userId },
        {
          ...preferences,
          updatedAt: new Date()
        },
        { upsert: true, new: true }
      );

      return settings;
    } catch (error) {
      console.error('Error updating priority preferences:', error);
      throw error;
    }
  }
}