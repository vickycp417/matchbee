import { NotificationHistory } from '../../../models/Notification';
import mongoose from 'mongoose';

export interface DeliveryAttempt {
  attemptNumber: number;
  timestamp: Date;
  status: 'pending' | 'sent' | 'failed' | 'delivered' | 'opened';
  errorMessage?: string;
  responseTime?: number;
  fcmMessageId?: string;
  deviceToken?: string;
}

export interface DeliveryTrackingOptions {
  maxRetries?: number;
  retryDelays?: number[]; // Custom delays for each retry attempt
  exponentialBackoff?: boolean;
  baseDelay?: number;
  maxDelay?: number;
  trackOpens?: boolean;
  trackClicks?: boolean;
}

export interface DeliveryStats {
  totalSent: number;
  totalDelivered: number;
  totalOpened: number;
  totalFailed: number;
  deliveryRate: number;
  openRate: number;
  averageDeliveryTime: number;
  retryStats: {
    totalRetries: number;
    successfulRetries: number;
    failedRetries: number;
  };
}

export class NotificationDeliveryTracker {
  private static readonly DEFAULT_MAX_RETRIES = 3;
  private static readonly DEFAULT_BASE_DELAY = 1000; // 1 second
  private static readonly DEFAULT_MAX_DELAY = 300000; // 5 minutes
  private static readonly DEFAULT_RETRY_DELAYS = [1000, 5000, 30000]; // 1s, 5s, 30s

  /**
   * Track notification delivery with retry mechanism
   */
  static async trackDelivery(
    notificationId: string,
    deliveryResult: any,
    options: DeliveryTrackingOptions = {}
  ) {
    try {
      const maxRetries = options.maxRetries || this.DEFAULT_MAX_RETRIES;
      const trackingData = {
        notificationId,
        deliveryAttempts: [] as DeliveryAttempt[],
        status: 'pending' as const,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Initial delivery attempt
      const initialAttempt: DeliveryAttempt = {
        attemptNumber: 1,
        timestamp: new Date(),
        status: deliveryResult.success > 0 ? 'sent' : 'failed',
        errorMessage: deliveryResult.error,
        responseTime: (deliveryResult as any).responseTime || undefined,
        fcmMessageId: (deliveryResult as any).messageId || undefined,
        deviceToken: (deliveryResult as any).token || undefined
      };

      trackingData.deliveryAttempts.push(initialAttempt);
      trackingData.status = initialAttempt.status as any;

      // Update notification history with tracking data
      await NotificationHistory.findByIdAndUpdate(notificationId, {
        deliveryTracking: trackingData,
        status: initialAttempt.status
      });

      // If initial delivery failed and retries are enabled, schedule retries
      if (initialAttempt.status === 'failed' && maxRetries > 1) {
        await this.scheduleRetries(notificationId, trackingData, options);
      }

      return trackingData;
    } catch (error) {
      console.error('Error tracking notification delivery:', error);
      throw error;
    }
  }

  /**
   * Schedule retry attempts with exponential backoff
   */
  private static async scheduleRetries(
    notificationId: string,
    trackingData: any,
    options: DeliveryTrackingOptions
  ) {
    const maxRetries = options.maxRetries || this.DEFAULT_MAX_RETRIES;
    const retryDelays = options.retryDelays || this.DEFAULT_RETRY_DELAYS;
    const useExponentialBackoff = options.exponentialBackoff !== false;
    const baseDelay = options.baseDelay || this.DEFAULT_BASE_DELAY;
    const maxDelay = options.maxDelay || this.DEFAULT_MAX_DELAY;

    for (let attempt = 2; attempt <= maxRetries; attempt++) {
      let delay: number;

      if (retryDelays && retryDelays[attempt - 2]) {
        // Use custom delay
        delay = retryDelays[attempt - 2];
      } else if (useExponentialBackoff) {
        // Exponential backoff: delay = baseDelay * 2^(attempt-2)
        delay = Math.min(baseDelay * Math.pow(2, attempt - 2), maxDelay);
      } else {
        // Linear backoff
        delay = baseDelay * attempt;
      }

      // Schedule retry
      setTimeout(async () => {
        try {
          await this.executeRetry(notificationId, attempt, trackingData);
        } catch (error) {
          console.error(`Error executing retry ${attempt} for notification ${notificationId}:`, error);
        }
      }, delay);

      console.log(`Scheduled retry ${attempt} for notification ${notificationId} in ${delay}ms`);
    }
  }

  /**
   * Execute a retry attempt
   */
  private static async executeRetry(notificationId: string, attemptNumber: number, trackingData: any) {
    try {
      // Get the original notification data
      const notification = await NotificationHistory.findById(notificationId);
      if (!notification) {
        console.error(`Notification ${notificationId} not found for retry`);
        return;
      }

      // Check if notification was already successfully delivered
      if (trackingData.status === 'sent' || trackingData.status === 'delivered') {
        console.log(`Notification ${notificationId} already delivered, skipping retry ${attemptNumber}`);
        return;
      }

      console.log(`Executing retry ${attemptNumber} for notification ${notificationId}`);

      // Attempt to resend the notification
      const { NotificationService } = await import('../core/notificationService');
      const retryResult = await NotificationService.sendToUser({
        type: notification.type,
        title: notification.title,
        body: notification.body,
        data: notification.data,
        priority: notification.priority,
        userId: notification.userId
      });

      // Record the retry attempt
      const retryAttempt: DeliveryAttempt = {
        attemptNumber,
        timestamp: new Date(),
        status: retryResult.success > 0 ? 'sent' : 'failed',
        errorMessage: retryResult.error,
        responseTime: (retryResult as any).responseTime || undefined,
        fcmMessageId: (retryResult as any).messageId || undefined,
        deviceToken: (retryResult as any).token || undefined
      };

      trackingData.deliveryAttempts.push(retryAttempt);
      trackingData.status = retryAttempt.status;
      trackingData.updatedAt = new Date();

      // Update the database
      await NotificationHistory.findByIdAndUpdate(notificationId, {
        deliveryTracking: trackingData,
        status: retryAttempt.status
      });

      console.log(`Retry ${attemptNumber} for notification ${notificationId}: ${retryAttempt.status}`);
    } catch (error) {
      console.error(`Error in retry ${attemptNumber} for notification ${notificationId}:`, error);

      // Record failed retry attempt
      const failedAttempt: DeliveryAttempt = {
        attemptNumber,
        timestamp: new Date(),
        status: 'failed',
        errorMessage: (error as Error).message
      };

      trackingData.deliveryAttempts.push(failedAttempt);
      trackingData.updatedAt = new Date();

      await NotificationHistory.findByIdAndUpdate(notificationId, {
        deliveryTracking: trackingData
      });
    }
  }

  /**
   * Update delivery status when FCM provides delivery confirmation
   */
  static async updateDeliveryStatus(
    notificationId: string,
    status: 'delivered' | 'opened' | 'clicked',
    metadata?: any
  ) {
    try {
      const notification = await NotificationHistory.findById(notificationId);
      if (!notification) {
        console.error(`Notification ${notificationId} not found for status update`);
        return;
      }

      const updateData: any = {
        status,
        updatedAt: new Date()
      };

      if (status === 'delivered') {
        updateData.deliveredAt = new Date();
      } else if (status === 'opened') {
        updateData.openedAt = new Date();
      } else if (status === 'clicked') {
        updateData.clickedAt = new Date();
      }

      if (metadata) {
        updateData.deliveryMetadata = metadata;
      }

      // Update delivery tracking
      if ((notification as any).deliveryTracking) {
        const trackingData = (notification as any).deliveryTracking;
        trackingData.status = status;
        trackingData.updatedAt = new Date();

        if (status === 'delivered' && !trackingData.deliveredAt) {
          trackingData.deliveredAt = new Date();
        }

        updateData.deliveryTracking = trackingData;
      }

      await NotificationHistory.findByIdAndUpdate(notificationId, updateData);

      console.log(`Updated notification ${notificationId} status to ${status}`);
    } catch (error) {
      console.error('Error updating delivery status:', error);
      throw error;
    }
  }

  /**
   * Get delivery statistics for a user or globally
   */
  static async getDeliveryStats(
    userId?: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<DeliveryStats> {
    try {
      const matchQuery: any = {};

      if (userId) {
        matchQuery.userId = userId;
      }

      if (startDate || endDate) {
        matchQuery.createdAt = {};
        if (startDate) matchQuery.createdAt.$gte = startDate;
        if (endDate) matchQuery.createdAt.$lte = endDate;
      }

      const stats = await NotificationHistory.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: null,
            totalSent: { $sum: 1 },
            totalDelivered: {
              $sum: {
                $cond: [
                  { $in: ['$status', ['sent', 'delivered', 'opened']] },
                  1,
                  0
                ]
              }
            },
            totalOpened: {
              $sum: {
                $cond: [
                  { $eq: ['$status', 'opened'] },
                  1,
                  0
                ]
              }
            },
            totalFailed: {
              $sum: {
                $cond: [
                  { $eq: ['$status', 'failed'] },
                  1,
                  0
                ]
              }
            },
            totalRetries: {
              $sum: {
                $cond: [
                  { $gt: [{ $size: { $ifNull: ['$deliveryTracking.deliveryAttempts', []] } }, 1] },
                  { $subtract: [{ $size: { $ifNull: ['$deliveryTracking.deliveryAttempts', []] } }, 1] },
                  0
                ]
              }
            },
            successfulRetries: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gt: [{ $size: { $ifNull: ['$deliveryTracking.deliveryAttempts', []] } }, 1] },
                      { $in: ['$status', ['sent', 'delivered', 'opened']] }
                    ]
                  },
                  1,
                  0
                ]
              }
            },
            averageDeliveryTime: {
              $avg: {
                $cond: [
                  { $and: ['$deliveredAt', '$createdAt'] },
                  { $subtract: ['$deliveredAt', '$createdAt'] },
                  null
                ]
              }
            }
          }
        }
      ]);

      const result = stats[0] || {
        totalSent: 0,
        totalDelivered: 0,
        totalOpened: 0,
        totalFailed: 0,
        totalRetries: 0,
        successfulRetries: 0,
        averageDeliveryTime: 0
      };

      return {
        totalSent: result.totalSent,
        totalDelivered: result.totalDelivered,
        totalOpened: result.totalOpened,
        totalFailed: result.totalFailed,
        deliveryRate: result.totalSent > 0 ? (result.totalDelivered / result.totalSent) * 100 : 0,
        openRate: result.totalDelivered > 0 ? (result.totalOpened / result.totalDelivered) * 100 : 0,
        averageDeliveryTime: result.averageDeliveryTime || 0,
        retryStats: {
          totalRetries: result.totalRetries,
          successfulRetries: result.successfulRetries,
          failedRetries: result.totalRetries - result.successfulRetries
        }
      };
    } catch (error) {
      console.error('Error getting delivery stats:', error);
      throw error;
    }
  }

  /**
   * Get detailed delivery report for a specific notification
   */
  static async getDeliveryReport(notificationId: string) {
    try {
      const notification = await NotificationHistory.findById(notificationId);
      if (!notification) {
        throw new Error(`Notification ${notificationId} not found`);
      }

      const report = {
        notificationId,
        userId: notification.userId,
        type: notification.type,
        title: notification.title,
        status: notification.status,
        createdAt: notification.createdAt,
        deliveredAt: notification.deliveredAt,
        openedAt: notification.openedAt,
        clickedAt: (notification as any).clickedAt,
        deliveryTracking: (notification as any).deliveryTracking,
        totalAttempts: (notification as any).deliveryTracking?.deliveryAttempts?.length || 1,
        finalStatus: notification.status,
        deliveryTime: notification.deliveredAt && notification.createdAt
          ? notification.deliveredAt.getTime() - notification.createdAt.getTime()
          : null
      };

      return report;
    } catch (error) {
      console.error('Error getting delivery report:', error);
      throw error;
    }
  }

  /**
   * Clean up old delivery tracking data
   */
  static async cleanupOldTrackingData(daysToKeep: number = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      const result = await NotificationHistory.updateMany(
        {
          createdAt: { $lt: cutoffDate },
          deliveryTracking: { $exists: true }
        },
        {
          $unset: { deliveryTracking: 1 }
        }
      );

      console.log(`Cleaned up delivery tracking data for ${result.modifiedCount} old notifications`);
      return result.modifiedCount;
    } catch (error) {
      console.error('Error cleaning up old tracking data:', error);
      throw error;
    }
  }

  /**
   * Get notifications that failed delivery and need manual review
   */
  static async getFailedNotifications(
    userId?: string,
    limit: number = 100,
    startDate?: Date
  ) {
    try {
      const matchQuery: any = {
        status: 'failed',
        'deliveryTracking.deliveryAttempts.2': { $exists: true }
      };

      if (userId) {
        matchQuery.userId = userId;
      }

      if (startDate) {
        matchQuery.createdAt = { $gte: startDate };
      }

      const failedNotifications = await NotificationHistory.find(matchQuery)
        .sort({ createdAt: -1 })
        .limit(limit)
        .select('userId type title status createdAt deliveryTracking errorMessage');

      return failedNotifications.map(notification => ({
        id: notification._id,
        userId: notification.userId,
        type: notification.type,
        title: notification.title,
        status: notification.status,
        createdAt: notification.createdAt,
        attempts: (notification as any).deliveryTracking?.deliveryAttempts?.length || 0,
        lastError: (notification as any).deliveryTracking?.deliveryAttempts?.slice(-1)[0]?.errorMessage || (notification as any).errorMessage
      }));
    } catch (error) {
      console.error('Error getting failed notifications:', error);
      throw error;
    }
  }

  /**
   * Retry failed notifications manually
   */
  static async retryFailedNotifications(notificationIds: string[]) {
    try {
      const results = [];

      for (const notificationId of notificationIds) {
        try {
          const notification = await NotificationHistory.findById(notificationId);
          if (!notification) {
            results.push({ notificationId, status: 'not_found' });
            continue;
          }

          // Reset delivery tracking for manual retry
          const trackingData = {
            notificationId,
            deliveryAttempts: [] as DeliveryAttempt[],
            status: 'pending' as const,
            createdAt: notification.createdAt,
            updatedAt: new Date()
          };

          // Attempt to resend
          const { NotificationService } = await import('../core/notificationService');
          const retryResult = await NotificationService.sendToUser({
            type: notification.type,
            title: notification.title,
            body: notification.body,
            data: notification.data,
            priority: notification.priority,
            userId: notification.userId
          });

          const attempt: DeliveryAttempt = {
            attemptNumber: 1,
            timestamp: new Date(),
            status: retryResult.success > 0 ? 'sent' : 'failed',
            errorMessage: retryResult.error,
            fcmMessageId: (retryResult as any).messageId || undefined
          };

          trackingData.deliveryAttempts.push(attempt);
          trackingData.status = attempt.status as any;

          await NotificationHistory.findByIdAndUpdate(notificationId, {
            deliveryTracking: trackingData,
            status: attempt.status
          });

          results.push({
            notificationId,
            status: attempt.status,
            success: retryResult.success > 0
          });
        } catch (error) {
          results.push({
            notificationId,
            status: 'error',
            error: (error as Error).message
          });
        }
      }

      return {
        totalProcessed: notificationIds.length,
        successful: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        results
      };
    } catch (error) {
      console.error('Error retrying failed notifications:', error);
      throw error;
    }
  }
}