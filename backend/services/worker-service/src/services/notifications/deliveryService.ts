import nodemailer from 'nodemailer';
import admin from '../../config/firebase';
import { NotificationHistory } from '../../models/Notification';
import { NotificationService } from './notificationService';

export interface DeliveryChannel {
  type: 'push' | 'email' | 'inapp';
  enabled: boolean;
  config?: any;
}

export interface DeliveryResult {
  channel: string;
  success: boolean;
  messageId?: string;
  error?: string;
  timestamp: Date;
}

export class DeliveryService {
  private static emailTransporter: nodemailer.Transporter | null = null;

  /**
   * Initialize email transporter
   */
  private static initializeEmailTransporter() {
    if (this.emailTransporter) {
      return this.emailTransporter;
    }

    try {
      this.emailTransporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASSWORD
        }
      });

      console.log('Email transporter initialized');
      return this.emailTransporter;
    } catch (error) {
      console.error('Failed to initialize email transporter:', error);
      return null;
    }
  }

  /**
   * Deliver notification via Firebase push
   */
  static async deliverViaPush(
    userId: string,
    notificationId: string,
    title: string,
    body: string,
    data?: any
  ): Promise<DeliveryResult> {
    try {
      const result = await NotificationService.sendToUser({
        userId,
        type: data?.type || 'general',
        title,
        body,
        data,
        priority: data?.priority || 'medium'
      });

      return {
        channel: 'push',
        success: result.success > 0,
        messageId: (result as any).historyId?.toString(),
        timestamp: new Date()
      };
    } catch (error) {
      console.error('Error delivering push notification:', error);
      return {
        channel: 'push',
        success: false,
        error: (error as Error).message,
        timestamp: new Date()
      };
    }
  }

  /**
   * Deliver notification via email
   */
  static async deliverViaEmail(
    userEmail: string,
    title: string,
    body: string,
    data?: any
  ): Promise<DeliveryResult> {
    try {
      const transporter = this.initializeEmailTransporter();
      if (!transporter) {
        throw new Error('Email transporter not initialized');
      }

      const htmlContent = this.generateEmailHTML(title, body, data);

      const mailOptions = {
        from: process.env.SMTP_FROM_EMAIL || 'noreply@datingapp.com',
        to: userEmail,
        subject: title,
        html: htmlContent
      };

      const info = await transporter.sendMail(mailOptions);

      console.log('Email sent:', info.messageId);

      return {
        channel: 'email',
        success: true,
        messageId: info.messageId,
        timestamp: new Date()
      };
    } catch (error) {
      console.error('Error delivering email notification:', error);
      return {
        channel: 'email',
        success: false,
        error: (error as Error).message,
        timestamp: new Date()
      };
    }
  }

  /**
   * Deliver notification via in-app system
   */
  static async deliverViaInApp(
    userId: string,
    notificationId: string,
    title: string,
    body: string,
    data?: any
  ): Promise<DeliveryResult> {
    try {
      // Create in-app notification record
      const inAppNotification = new NotificationHistory({
        userId,
        type: data?.type || 'general',
        title,
        body,
        data: {
          ...data,
          deliveryChannel: 'inapp',
          notificationId
        },
        priority: data?.priority || 'medium',
        status: 'delivered'
      });

      await inAppNotification.save();

      console.log('In-app notification created:', inAppNotification._id);

      return {
        channel: 'inapp',
        success: true,
        messageId: inAppNotification._id.toString(),
        timestamp: new Date()
      };
    } catch (error) {
      console.error('Error delivering in-app notification:', error);
      return {
        channel: 'inapp',
        success: false,
        error: (error as Error).message,
        timestamp: new Date()
      };
    }
  }

  /**
   * Deliver notification via multiple channels
   */
  static async deliverViaMultipleChannels(
    userId: string,
    userEmail: string,
    notificationId: string,
    title: string,
    body: string,
    channels: string[] = ['push', 'inapp'],
    data?: any
  ): Promise<DeliveryResult[]> {
    const results: DeliveryResult[] = [];

    for (const channel of channels) {
      try {
        let result: DeliveryResult;

        switch (channel) {
          case 'push':
            result = await this.deliverViaPush(userId, notificationId, title, body, data);
            break;

          case 'email':
            result = await this.deliverViaEmail(userEmail, title, body, data);
            break;

          case 'inapp':
            result = await this.deliverViaInApp(userId, notificationId, title, body, data);
            break;

          default:
            result = {
              channel,
              success: false,
              error: `Unknown delivery channel: ${channel}`,
              timestamp: new Date()
            };
        }

        results.push(result);
      } catch (error) {
        results.push({
          channel,
          success: false,
          error: (error as Error).message,
          timestamp: new Date()
        });
      }
    }

    return results;
  }

  /**
   * Generate HTML email content
   */
  private static generateEmailHTML(title: string, body: string, data?: any): string {
    const appName = process.env.APP_NAME || 'Dating App';
    const appUrl = process.env.APP_URL || 'https://app.example.com';

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body {
              font-family: Arial, sans-serif;
              line-height: 1.6;
              color: #333;
            }
            .container {
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
              background-color: #f9f9f9;
            }
            .header {
              background-color: #ff6b6b;
              color: white;
              padding: 20px;
              text-align: center;
              border-radius: 5px 5px 0 0;
            }
            .content {
              background-color: white;
              padding: 20px;
              border-radius: 0 0 5px 5px;
            }
            .title {
              font-size: 24px;
              font-weight: bold;
              margin-bottom: 10px;
            }
            .body {
              font-size: 16px;
              margin-bottom: 20px;
            }
            .cta-button {
              display: inline-block;
              background-color: #ff6b6b;
              color: white;
              padding: 12px 30px;
              text-decoration: none;
              border-radius: 5px;
              margin-top: 20px;
            }
            .footer {
              text-align: center;
              font-size: 12px;
              color: #999;
              margin-top: 20px;
              padding-top: 20px;
              border-top: 1px solid #eee;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>${appName}</h1>
            </div>
            <div class="content">
              <div class="title">${this.escapeHtml(title)}</div>
              <div class="body">${this.escapeHtml(body)}</div>
              ${data?.actionUrl ? `
                <a href="${data.actionUrl}" class="cta-button">
                  ${data.actionText || 'View Now'}
                </a>
              ` : ''}
            </div>
            <div class="footer">
              <p>You received this email because you have notifications enabled in ${appName}.</p>
              <p><a href="${appUrl}/settings/notifications">Manage your notification preferences</a></p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  /**
   * Escape HTML special characters
   */
  private static escapeHtml(text: string): string {
    const map: { [key: string]: string } = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }

  /**
   * Get delivery status for a notification
   */
  static async getDeliveryStatus(notificationId: string) {
    try {
      const notification = await NotificationHistory.findById(notificationId);
      if (!notification) {
        throw new Error(`Notification ${notificationId} not found`);
      }

      return {
        notificationId,
        status: notification.status,
        type: notification.type,
        title: notification.title,
        createdAt: notification.createdAt,
        sentAt: notification.sentAt,
        deliveredAt: notification.deliveredAt,
        openedAt: (notification as any).openedAt
      };
    } catch (error) {
      console.error('Error getting delivery status:', error);
      throw error;
    }
  }

  /**
   * Update delivery status
   */
  static async updateDeliveryStatus(
    notificationId: string,
    status: 'sent' | 'delivered' | 'opened' | 'failed',
    metadata?: any
  ) {
    try {
      const updateData: any = {
        status,
        updatedAt: new Date()
      };

      if (status === 'sent') {
        updateData.sentAt = new Date();
      } else if (status === 'delivered') {
        updateData.deliveredAt = new Date();
      } else if (status === 'opened') {
        (updateData as any).openedAt = new Date();
      }

      if (metadata) {
        updateData.deliveryMetadata = metadata;
      }

      const notification = await NotificationHistory.findByIdAndUpdate(
        notificationId,
        updateData,
        { new: true }
      );

      return notification;
    } catch (error) {
      console.error('Error updating delivery status:', error);
      throw error;
    }
  }

  /**
   * Get delivery statistics
   */
  static async getDeliveryStatistics(
    startDate?: Date,
    endDate?: Date
  ) {
    try {
      const matchQuery: any = {};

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
            totalNotifications: { $sum: 1 },
            sentCount: {
              $sum: { $cond: [{ $eq: ['$status', 'sent'] }, 1, 0] }
            },
            deliveredCount: {
              $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] }
            },
            openedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'opened'] }, 1, 0] }
            },
            failedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            }
          }
        }
      ]);

      const result = stats[0] || {
        totalNotifications: 0,
        sentCount: 0,
        deliveredCount: 0,
        openedCount: 0,
        failedCount: 0
      };

      return {
        totalNotifications: result.totalNotifications,
        sentCount: result.sentCount,
        deliveredCount: result.deliveredCount,
        openedCount: result.openedCount,
        failedCount: result.failedCount,
        deliveryRate: result.totalNotifications > 0
          ? ((result.deliveredCount / result.totalNotifications) * 100).toFixed(2)
          : 0,
        openRate: result.deliveredCount > 0
          ? ((result.openedCount / result.deliveredCount) * 100).toFixed(2)
          : 0
      };
    } catch (error) {
      console.error('Error getting delivery statistics:', error);
      throw error;
    }
  }

  /**
   * Retry failed deliveries
   */
  static async retryFailedDeliveries(limit: number = 10) {
    try {
      const failedNotifications = await NotificationHistory.find({
        status: 'failed'
      })
        .limit(limit)
        .sort({ createdAt: -1 });

      const results = [];

      for (const notification of failedNotifications) {
        try {
          const result = await this.deliverViaPush(
            notification.userId,
            notification._id.toString(),
            notification.title,
            notification.body,
            notification.data
          );

          if (result.success) {
            await this.updateDeliveryStatus(notification._id.toString(), 'sent');
            results.push({ notificationId: notification._id, status: 'retried_success' });
          } else {
            results.push({ notificationId: notification._id, status: 'retried_failed', error: result.error });
          }
        } catch (error) {
          results.push({
            notificationId: notification._id,
            status: 'retry_error',
            error: (error as Error).message
          });
        }
      }

      return {
        totalRetried: failedNotifications.length,
        successfulRetries: results.filter(r => r.status === 'retried_success').length,
        failedRetries: results.filter(r => r.status === 'retried_failed').length,
        results
      };
    } catch (error) {
      console.error('Error retrying failed deliveries:', error);
      throw error;
    }
  }
}
