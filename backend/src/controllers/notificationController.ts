import { Request, Response } from 'express';

import { NotificationSettings, NotificationHistory } from '../models/Notification';
import { NotificationService } from '../services/notifications/core/notificationService';

interface AuthenticatedRequest extends Request {
  user?: {
    id?: string;
    email: string;
    [key: string]: any;
  };
}

export class NotificationController {
  // Register FCM token
  static async registerToken(req: AuthenticatedRequest, res: Response) {
    try {
      const { fcmToken, deviceType } = req.body;
      const userId = req.user?.id;

      // DETAILED LOGGING FOR DEBUG
      console.log('=== FCM TOKEN REGISTRATION DEBUG ===');
      console.log('Request Headers:', {
        authorization: req.headers.authorization ? 'Bearer [PRESENT]' : 'MISSING',
        contentType: req.headers['content-type']
      });
      console.log('Request Body:', {
        fcmToken: fcmToken ? `${fcmToken.substring(0, 20)}...` : 'MISSING',
        deviceType: deviceType || 'MISSING'
      });
      console.log('Decoded User from JWT:', req.user);
      console.log('Extracted User ID:', userId);
      console.log('User ID Type:', typeof userId);
      console.log('=====================================');

      if (!userId) {
        console.log('❌ REGISTRATION FAILED: No user ID found');
        return res.status(401).json({ 
          success: false,
          error: 'User not authenticated' 
        });
      }

      if (!fcmToken || !deviceType) {
        console.log('❌ REGISTRATION FAILED: Missing fcmToken or deviceType');
        return res.status(400).json({ 
          success: false,
          error: 'FCM token and device type are required' 
        });
      }

      if (!['ios', 'android', 'web'].includes(deviceType)) {
        console.log('❌ REGISTRATION FAILED: Invalid device type');
        return res.status(400).json({ 
          success: false,
          error: 'Device type must be ios, android, or web' 
        });
      }

      console.log(`🔄 Calling NotificationService.registerToken with userId: ${userId}`);
      const token = await NotificationService.registerToken(userId, fcmToken, deviceType);
      console.log(`✅ Token registered successfully:`, {
        tokenId: token._id,
        userId: token.userId,
        deviceType: token.deviceType,
        isActive: token.isActive
      });
      
      res.json({
        success: true,
        message: 'FCM token registered successfully',
        data: {
          id: token._id,
          userId: token.userId,
          deviceType: token.deviceType,
          isActive: token.isActive
        }
      });
    } catch (error) {
      console.error('❌ Error registering FCM token:', error);
      res.status(500).json({ 
        success: false,
        error: 'Failed to register FCM token' 
      });
    }
  }

  // Get notification settings
  static async getSettings(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ 
          success: false,
          error: 'User not authenticated' 
        });
      }

      const settings = await NotificationService.getUserSettings(userId);
      
      res.json({
        success: true,
        settings: {
          matchesEnabled: settings.matchesEnabled,
          messagesEnabled: settings.messagesEnabled,
          likesEnabled: settings.likesEnabled,
          remindersEnabled: settings.remindersEnabled,
          profileViewsEnabled: settings.profileViewsEnabled,
          swipeFatigueEnabled: settings.swipeFatigueEnabled,
          popularityBoostEnabled: settings.popularityBoostEnabled,
          superLikesEnabled: settings.superLikesEnabled,
          locationMatchesEnabled: settings.locationMatchesEnabled,
          safetyAlertsEnabled: settings.safetyAlertsEnabled,
          weeklyRecapEnabled: settings.weeklyRecapEnabled,
          quietHoursStart: settings.quietHoursStart,
          quietHoursEnd: settings.quietHoursEnd,
          timezone: settings.timezone
        }
      });
    } catch (error) {
      console.error('Error getting notification settings:', error);
      res.status(500).json({ 
        success: false,
        error: 'Failed to get notification settings' 
      });
    }
  }

  // Update notification settings
  static async updateSettings(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ 
          success: false,
          error: 'User not authenticated' 
        });
      }

      const allowedFields = [
        'matchesEnabled', 'messagesEnabled', 'likesEnabled', 'remindersEnabled',
        'profileViewsEnabled', 'swipeFatigueEnabled', 'popularityBoostEnabled',
        'superLikesEnabled', 'locationMatchesEnabled', 'safetyAlertsEnabled',
        'weeklyRecapEnabled', 'quietHoursStart', 'quietHoursEnd', 'timezone'
      ];

      const updates: any = {};
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }

      // Validate quiet hours format
      if (updates.quietHoursStart && !/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(updates.quietHoursStart)) {
        return res.status(400).json({ 
          success: false,
          error: 'Invalid quiet hours start format (HH:MM)' 
        });
      }
      if (updates.quietHoursEnd && !/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(updates.quietHoursEnd)) {
        return res.status(400).json({ 
          success: false,
          error: 'Invalid quiet hours end format (HH:MM)' 
        });
      }

      const settings = await NotificationService.updateSettings(userId, updates);
      
      res.json({
        success: true,
        message: 'Notification settings updated successfully',
        settings
      });
    } catch (error) {
      console.error('Error updating notification settings:', error);
      res.status(500).json({ 
        success: false,
        error: 'Failed to update notification settings' 
      });
    }
  }

  // Get notification history
  static async getHistory(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ 
          success: false,
          error: 'User not authenticated' 
        });
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
      const type = req.query.type as string;

      const query: any = { userId };
      if (type) {
        query.type = type;
      }

      const skip = (page - 1) * limit;

      const [notifications, total] = await Promise.all([
        NotificationHistory.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .select('-__v'),
        NotificationHistory.countDocuments(query)
      ]);

      res.json({
        success: true,
        notifications,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      });
    } catch (error) {
      console.error('Error getting notification history:', error);
      res.status(500).json({ 
        success: false,
        error: 'Failed to get notification history' 
      });
    }
  }

  // Mark notification as opened
  static async markAsOpened(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { notificationId } = req.params;

      if (!userId) {
        return res.status(401).json({ 
          success: false,
          error: 'User not authenticated' 
        });
      }

      const notification = await NotificationHistory.findOneAndUpdate(
        { _id: notificationId, userId },
        { 
          status: 'opened',
          openedAt: new Date()
        },
        { new: true }
      );

      if (!notification) {
        return res.status(404).json({ 
          success: false,
          error: 'Notification not found' 
        });
      }

      res.json({
        success: true,
        message: 'Notification marked as opened',
        notification
      });
    } catch (error) {
      console.error('Error marking notification as opened:', error);
      res.status(500).json({ 
        success: false,
        error: 'Failed to mark notification as opened' 
      });
    }
  }

  // Get notification statistics
  static async getStats(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ 
          success: false,
          error: 'User not authenticated' 
        });
      }

      const days = parseInt(req.query.days as string) || 30;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const stats = await NotificationHistory.aggregate([
        {
          $match: {
            userId,
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: '$type',
            total: { $sum: 1 },
            sent: { $sum: { $cond: [{ $eq: ['$status', 'sent'] }, 1, 0] } },
            opened: { $sum: { $cond: [{ $eq: ['$status', 'opened'] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } }
          }
        },
        {
          $project: {
            type: '$_id',
            total: 1,
            sent: 1,
            opened: 1,
            failed: 1,
            openRate: { 
              $cond: [
                { $gt: ['$sent', 0] },
                { $multiply: [{ $divide: ['$opened', '$sent'] }, 100] },
                0
              ]
            }
          }
        }
      ]);

      const totalStats = await NotificationHistory.aggregate([
        {
          $match: {
            userId,
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            sent: { $sum: { $cond: [{ $eq: ['$status', 'sent'] }, 1, 0] } },
            opened: { $sum: { $cond: [{ $eq: ['$status', 'opened'] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } }
          }
        }
      ]);

      res.json({
        success: true,
        period: `${days} days`,
        byType: stats,
        overall: totalStats[0] || { total: 0, sent: 0, opened: 0, failed: 0 }
      });
    } catch (error) {
      console.error('Error getting notification stats:', error);
      res.status(500).json({ 
        success: false,
        error: 'Failed to get notification statistics' 
      });
    }
  }

  // Debug tokens for a user
  static async debugTokens(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ 
          success: false,
          error: 'User not authenticated' 
        });
      }

      // Import the model here to avoid circular dependency
      const { NotificationToken } = await import('../models/Notification');
      
      const tokens = await NotificationToken.find({ userId });
      const activeTokens = await NotificationToken.find({ userId, isActive: true });

      res.json({
        success: true,
        userId,
        totalTokens: tokens.length,
        activeTokens: activeTokens.length,
        tokens: tokens.map(t => ({
          id: t._id,
          fcmToken: t.fcmToken.substring(0, 20) + '...',
          deviceType: t.deviceType,
          isActive: t.isActive,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt
        }))
      });
    } catch (error) {
      console.error('Error debugging tokens:', error);
      res.status(500).json({ 
        success: false,
        error: 'Failed to debug tokens' 
      });
    }
  }

  // Reactivate all tokens for debugging (development only)
  static async reactivateTokens(req: AuthenticatedRequest, res: Response) {
    try {
      if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({ 
          success: false,
          error: 'Token reactivation not allowed in production' 
        });
      }

      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ 
          success: false,
          error: 'User not authenticated' 
        });
      }

      const { NotificationToken } = await import('../models/Notification');
      
      const result = await NotificationToken.updateMany(
        { userId },
        { isActive: true }
      );

      res.json({
        success: true,
        message: `Reactivated ${result.modifiedCount} tokens for debugging`,
        userId,
        reactivatedCount: result.modifiedCount
      });
    } catch (error) {
      console.error('Error reactivating tokens:', error);
      res.status(500).json({ 
        success: false,
        error: 'Failed to reactivate tokens' 
      });
    }
  }

  // Clear all tokens for debugging (development only)
  static async clearTokens(req: AuthenticatedRequest, res: Response) {
    try {
      if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({ 
          success: false,
          error: 'Token clearing not allowed in production' 
        });
      }

      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ 
          success: false,
          error: 'User not authenticated' 
        });
      }

      const { NotificationToken } = await import('../models/Notification');
      
      const result = await NotificationToken.deleteMany({ userId });

      res.json({
        success: true,
        message: `Cleared ${result.deletedCount} tokens for debugging`,
        userId,
        clearedCount: result.deletedCount
      });
    } catch (error) {
      console.error('Error clearing tokens:', error);
      res.status(500).json({ 
        success: false,
        error: 'Failed to clear tokens' 
      });
    }
  }

  // Test notification (development only)
  static async testNotification(req: AuthenticatedRequest, res: Response) {
    try {
      if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({ 
          success: false,
          error: 'Test notifications not allowed in production' 
        });
      }

      const userId = req.user?.id;
      const { type, customData } = req.body;

      if (!userId) {
        return res.status(401).json({ 
          success: false,
          error: 'User not authenticated' 
        });
      }

      // Debug: Check tokens before sending
      const { NotificationToken } = await import('../models/Notification');
      const activeTokens = await NotificationToken.find({ userId, isActive: true });
      console.log(`[DEBUG] User ${userId} has ${activeTokens.length} active tokens`);

      const templates = NotificationService.getNotificationTemplates();
      const template = templates[type as keyof typeof templates];

      if (!template) {
        return res.status(400).json({ 
          success: false,
          error: 'Invalid notification type',
          availableTypes: Object.keys(templates)
        });
      }

      const notification = template(customData || {});
      const result = await NotificationService.sendToUser({
        ...notification,
        userId
      });

      res.json({
        success: true,
        message: 'Test notification sent',
        debug: {
          userId,
          activeTokensFound: activeTokens.length
        },
        result: {
          successCount: result?.success || 0,
          failureCount: result?.failure || 0
        }
      });
    } catch (error) {
      console.error('Error sending test notification:', error);
      res.status(500).json({ 
        success: false,
        error: 'Failed to send test notification' 
      });
    }
  }
}