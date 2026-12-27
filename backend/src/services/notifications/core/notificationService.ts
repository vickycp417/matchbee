import admin, { initializeFirebase } from '../../../config/firebase';
import { NotificationToken, NotificationSettings, NotificationHistory } from '../../../models/Notification';

// Initialize Firebase Admin SDK
try {
  initializeFirebase();
} catch (error) {
  console.error('Failed to initialize Firebase Admin SDK in notification service:', error);
  // Don't throw here to prevent server crash, but log the error
}

export interface NotificationPayload {
  type: string;
  title: string;
  body: string;
  data?: any;
  priority?: 'low' | 'medium' | 'high' | 'highest' | 'system';
  userId: string;
}

export class NotificationService {
  // Register FCM token for a user/device
  static async registerToken(userId: string, fcmToken: string, deviceType: 'ios' | 'android' | 'web') {
    try {
      console.log('=== NOTIFICATION SERVICE REGISTER TOKEN ===');
      console.log('Input parameters:', {
        userId: userId,
        userIdType: typeof userId,
        fcmToken: fcmToken ? `${fcmToken.substring(0, 20)}...` : 'MISSING',
        deviceType: deviceType
      });

      // First, deactivate other tokens for this user/device
      console.log(`🔄 Deactivating existing tokens for user ${userId} on ${deviceType}`);
      const deactivateResult = await NotificationToken.updateMany({ userId, deviceType }, { isActive: false });
      console.log(`📝 Deactivated ${deactivateResult.modifiedCount} existing tokens`);

      // Register/update the new token
      console.log(`🔄 Registering new token for user ${userId}`);
      const token = await NotificationToken.findOneAndUpdate(
        { fcmToken },
        {
          userId,
          fcmToken,
          deviceType,
          isActive: true,
          updatedAt: new Date()
        },
        { upsert: true, new: true }
      );

      console.log(`✅ Token registered/updated:`, {
        tokenId: token._id,
        userId: token.userId,
        deviceType: token.deviceType,
        isActive: token.isActive,
        wasUpserted: !token.createdAt || token.createdAt.getTime() === token.updatedAt.getTime()
      });

      // Verify the token was saved correctly
      const verifyToken = await NotificationToken.findOne({ userId, isActive: true });
      console.log(`🔍 Verification - Active tokens for user ${userId}:`, verifyToken ? 1 : 0);

      console.log('==========================================');
      return token;
    } catch (error) {
      console.error('❌ Error registering notification token:', error);
      throw error;
    }
  }

  // Send notification to specific user
  static async sendToUser(payload: NotificationPayload) {
    try {
      const settings = await this.getUserSettings(payload.userId);

      // Check if notification type is enabled
      if (!this.isNotificationEnabled(settings, payload.type)) {
        console.log(`Notification type ${payload.type} disabled for user ${payload.userId}`);
        return { success: 0, failure: 0, reason: 'disabled_type' };
      }

      // Check quiet hours
      if (this.isQuietHours(settings)) {
        console.log(`Quiet hours active for user ${payload.userId}`);
        return { success: 0, failure: 0, reason: 'quiet_hours' };
      }

      // Get active tokens for user
      const tokens = await NotificationToken.find({ userId: payload.userId, isActive: true });

      // Debug logging
      console.log(`[DEBUG] Looking for tokens for user: ${payload.userId}`);
      console.log(`[DEBUG] Found ${tokens.length} active tokens`);

      // Also check all tokens for this user (active and inactive)
      const allTokens = await NotificationToken.find({ userId: payload.userId });
      console.log(`[DEBUG] Total tokens for user: ${allTokens.length}`);
      allTokens.forEach((token, index) => {
        console.log(`[DEBUG] Token ${index + 1}: ${token.fcmToken.substring(0, 20)}... - Active: ${token.isActive} - Device: ${token.deviceType}`);
      });

      if (tokens.length === 0) {
        console.log(`No active tokens for user ${payload.userId}`);
        return { success: 0, failure: 0, reason: 'no_active_tokens' };
      }

      // Create notification history record
      const history = new NotificationHistory({
        userId: payload.userId,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        data: payload.data,
        priority: payload.priority || 'medium',
        status: 'pending'
      });
      await history.save();

      // Prepare FCM MulticastMessage
      const fcmTokens = tokens.map(token => token.fcmToken);
      const message: admin.messaging.MulticastMessage = {
        notification: {
          title: payload.title,
          body: payload.body,
        },
        data: {
          type: payload.type,
          notificationId: history._id.toString(),
          ...Object.entries(payload.data || {}).reduce((acc, [key, value]) => {
            acc[key] = typeof value === 'string' ? value : JSON.stringify(value);
            return acc;
          }, {} as Record<string, string>)
        },
        tokens: fcmTokens,
        android: {
          priority: this.getAndroidPriority(payload.priority),
          notification: {
            sound: 'default',
            channelId: this.getChannelId(payload.type)
          }
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: await this.getUnreadCount(payload.userId),
              category: payload.type
            }
          }
        }
      };

      let response;
      try {
        if (!admin.apps.length) {
          throw new Error('Firebase Admin SDK not initialized');
        }

        // Test Firebase connection
        console.log('🔥 Firebase Admin SDK status:', {
          appsLength: admin.apps.length,
          projectId: admin.apps[0]?.options?.projectId,
          hasMessaging: !!admin.messaging
        });

        // Send individual messages for v1 API reliability
        const sendPromises = fcmTokens.map(token => {
          const individualMessage = {
            notification: message.notification,
            data: message.data,
            token,
            android: message.android,
            apns: message.apns
          };
          return admin.messaging().send(individualMessage);
        });

        const results = await Promise.allSettled(sendPromises);

        const successCount = results.filter(r => r.status === 'fulfilled').length;
        const failureCount = results.filter(r => r.status === 'rejected').length;

        // Detailed error logging
        results.forEach((result, index) => {
          if (result.status === 'rejected') {
            console.error(`❌ Firebase send failed for token ${index + 1}:`, {
              token: fcmTokens[index].substring(0, 20) + '...',
              error: result.reason?.message || 'Unknown error',
              errorCode: result.reason?.code,
              errorDetails: result.reason
            });
          } else {
            console.log(`✅ Firebase send success for token ${index + 1}:`, {
              token: fcmTokens[index].substring(0, 20) + '...',
              messageId: result.value
            });
          }
        });

        response = {
          successCount,
          failureCount,
          responses: results.map((result, index) => ({
            success: result.status === 'fulfilled',
            error: result.status === 'rejected' ? {
              message: (result.reason?.message || 'Unknown error'),
              code: result.reason?.code,
              details: result.reason
            } : null
          }))
        };
        console.log(`🔥 Firebase notification summary: ${response.successCount} success, ${response.failureCount} failed`);
      } catch (firebaseError) {
        console.error('Firebase messaging error:', firebaseError);
        history.status = 'failed';
        history.errorMessage = `Firebase error: ${(firebaseError as any).message || firebaseError}`;
        await history.save();
        return {
          success: 0,
          failure: fcmTokens.length,
          historyId: history._id,
          error: (firebaseError as any).message || 'Firebase error'
        };
      }

      // Update history
      history.status = response.failureCount === 0 ? 'sent' : 'failed';
      if (response.failureCount > 0) {
        history.errorMessage = response.responses
          .filter((r: any) => !r.success)
          .map((r: any) => r.error?.message)
          .join(', ');
      }
      await history.save();

      // Remove failed tokens
      if (response.failureCount > 0) {
        const failedTokens = response.responses
          .map((resp: any, idx: number) => resp.success ? null : fcmTokens[idx])
          .filter((token: any) => token !== null);

        if (failedTokens.length > 0) {
          console.log('🚨 Deactivating failed tokens:', {
            failedTokensCount: failedTokens.length,
            failedTokens: failedTokens.map(t => t ? t.substring(0, 20) + '...' : 'null')
          });

          await NotificationToken.updateMany(
            { fcmToken: { $in: failedTokens } },
            { isActive: false }
          );
        }
      }

      return {
        success: response.successCount,
        failure: response.failureCount,
        historyId: history._id
      };
    } catch (error) {
      console.error('Error sending notification:', error);
      throw error;
    }
  }

  // Get user notification settings, create defaults if missing
  static async getUserSettings(userId: string) {
    let settings = await NotificationSettings.findOne({ userId });

    if (!settings) {
      settings = new NotificationSettings({
        userId,
        matchesEnabled: true,
        messagesEnabled: true,
        likesEnabled: true,
        remindersEnabled: true,
        profileViewsEnabled: true,
        swipeFatigueEnabled: true,
        popularityBoostEnabled: true,
        superLikesEnabled: true,
        locationMatchesEnabled: true,
        safetyAlertsEnabled: true,
        weeklyRecapEnabled: true
      });
      await settings.save();
    }

    return settings;
  }

  // Update user notification settings
  static async updateSettings(userId: string, updates: any) {
    const settings = await NotificationSettings.findOneAndUpdate(
      { userId },
      { ...updates, updatedAt: new Date() },
      { upsert: true, new: true }
    );
    return settings;
  }

  // Check if notification type is enabled
  private static isNotificationEnabled(settings: any, type: string): boolean {
    const typeMap: { [key: string]: string } = {
      'new_match': 'matchesEnabled',
      'new_message': 'messagesEnabled',
      'someone_liked_you': 'likesEnabled',
      'super_like_received': 'superLikesEnabled',
      'profile_view': 'profileViewsEnabled',
      'inactive_reminder': 'remindersEnabled',
      'new_profiles_available': 'remindersEnabled',
      'swipe_fatigue_recovered': 'swipeFatigueEnabled',
      'popularity_boost': 'popularityBoostEnabled',
      'boost_activated': 'popularityBoostEnabled',
      'filter_match_found': 'matchesEnabled',
      'location_match': 'locationMatchesEnabled',
      'chat_expiring_soon': 'messagesEnabled',
      'weekly_recap': 'weeklyRecapEnabled',
      'safety_alert': 'safetyAlertsEnabled',
      'profile_completion': 'remindersEnabled',
      'icebreaker_suggestion': 'messagesEnabled',
      'profile_under_review': 'safetyAlertsEnabled',
      'premium_feature': 'remindersEnabled',
      // Dating Posts notifications
      'dating_post_approval_request': 'messagesEnabled', // Use messages setting for approval requests
      'dating_post_approved': 'messagesEnabled' // Use messages setting for approval confirmations
    };

    const settingKey = typeMap[type];
    return settingKey ? settings[settingKey] : true;
  }

  // Check if current time is within quiet hours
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

  // Get Android notification priority
  private static getAndroidPriority(priority?: string): 'normal' | 'high' {
    return ['high', 'highest', 'system'].includes(priority || '') ? 'high' : 'normal';
  }

  // Get notification channel ID
  private static getChannelId(type: string): string {
    const channelMap: { [key: string]: string } = {
      'new_match': 'matches',
      'new_message': 'messages',
      'someone_liked_you': 'likes',
      'super_like_received': 'likes',
      'profile_view': 'engagement',
      'inactive_reminder': 'reminders',
      'new_profiles_available': 'discovery',
      'premium_feature': 'promotions',
      'swipe_fatigue_recovered': 'engagement',
      'popularity_boost': 'engagement',
      'boost_activated': 'engagement',
      'filter_match_found': 'matches',
      'location_match': 'matches',
      'chat_expiring_soon': 'messages',
      'weekly_recap': 'general',
      'safety_alert': 'system',
      'profile_completion': 'reminders',
      'icebreaker_suggestion': 'messages',
      'profile_under_review': 'system'
    };

    return channelMap[type] || 'general';
  }

  // Get unread count for badge (customize as needed)
  private static async getUnreadCount(_userId: string): Promise<number> {
    // TODO: Implement based on your chat system
    return 0;
  }

  // Notification templates
  static getNotificationTemplates() {
    return {
      new_match: (data: any) => ({
        type: 'new_match',
        title: "It's a Match! 🎉",
        body: `You and ${data.targetUserName} both liked each other!`,
        data,
        priority: 'highest' as const
      }),
      new_message: (data: any) => ({
        type: 'new_message',
        title: `${data.senderName} sent you a message`,
        body: data.messagePreview || "You have a new message",
        data,
        priority: 'highest' as const
      }),
      // Ninja-specific notifications
      ninja_revealed: (data: any) => ({
        type: 'ninja_revealed',
        title: 'Identity revealed! 🔓',
        body: `${data.otherName || 'Your match'} revealed their identity. Say hi!`,
        data,
        priority: 'high' as const
      }),
      ninja_expired: (data: any) => ({
        type: 'ninja_expired',
        title: 'Mystery expired ⏳',
        body: `The anonymous match with ${data.otherName || 'someone'} has expired.`,
        data,
        priority: 'medium' as const
      }),
      ninja_secret_message: (data: any) => ({
        type: 'ninja_secret_message',
        title: 'You received a secret message 💌',
        body: `${data.senderName || 'Someone'} sent you a secret message`,
        data,
        priority: 'high' as const
      }),
      someone_liked_you: (data: any) => ({
        type: 'someone_liked_you',
        title: "Someone liked you! 💕",
        body: "You have a new admirer. Check it out!",
        data,
        priority: 'high' as const
      }),
      super_like_received: (data: any) => ({
        type: 'super_like_received',
        title: "You got a Super Like! ⭐",
        body: `${data.likerName} really likes you!`,
        data,
        priority: 'highest' as const
      }),
      profile_view: (data: any) => ({
        type: 'profile_view',
        title: `${data.viewerName} viewed your profile 👀`,
        body: "Someone's interested! Check out their profile",
        data,
        priority: 'medium' as const
      }),
      swipe_fatigue_recovered: (data: any) => ({
        type: 'swipe_fatigue_recovered',
        title: "Ready to swipe again! 🔥",
        body: "Your swipe energy has recharged. Find your next match!",
        data,
        priority: 'medium' as const
      }),
      popularity_boost: (data: any) => ({
        type: 'popularity_boost',
        title: "You're trending! 📈",
        body: "Your profile is getting extra attention today!",
        data,
        priority: 'high' as const
      }),
      boost_activated: (data: any) => ({
        type: 'boost_activated',
        title: "Your Boost is live! 🚀",
        body: "You're now one of the top profiles in your area",
        data,
        priority: 'high' as const
      }),
      filter_match_found: (data: any) => ({
        type: 'filter_match_found',
        title: "Perfect match found! ✨",
        body: "Someone matching all your filters is nearby",
        data,
        priority: 'high' as const
      }),
      location_match: (data: any) => ({
        type: 'location_match',
        title: "New matches in your area! 📍",
        body: `${data.matchCount || 0} people nearby match your preferences`,
        data,
        priority: 'medium' as const
      }),
      chat_expiring_soon: (data: any) => ({
        type: 'chat_expiring_soon',
        title: "Chat expires in 24h! ⏰",
        body: `Don't lose your connection with ${data.partnerName}`,
        data,
        priority: 'medium' as const
      }),
      inactive_reminder: (data: any) => ({
        type: 'inactive_reminder',
        title: "Your matches are waiting! 💬",
        body: `You have ${data.unreadCount || 0} unread messages`,
        data,
        priority: 'medium' as const
      }),
      new_profiles_available: (data: any) => ({
        type: 'new_profiles_available',
        title: "New people nearby! 🌟",
        body: `${data.newProfilesCount || 5} new profiles match your preferences`,
        data,
        priority: 'medium' as const
      }),
      weekly_recap: (data: any) => ({
        type: 'weekly_recap',
        title: "Your week on the app 📊",
        body: `${data.matches || 0} matches, ${data.likes || 0} likes received`,
        data,
        priority: 'low' as const
      }),
      premium_feature: (data: any) => ({
        type: 'premium_feature',
        title: "See who liked you! 👑",
        body: `Upgrade to see your ${data.likesCount || 0} secret admirers`,
        data,
        priority: 'low' as const
      }),
      icebreaker_suggestion: (data: any) => ({
        type: 'icebreaker_suggestion',
        title: "Break the ice! 💬",
        body: `Try asking ${data.matchName}: "${data.suggestion}"`,
        data,
        priority: 'low' as const
      }),
      profile_completion: (data: any) => ({
        type: 'profile_completion',
        title: "Complete your profile 📝",
        body: `Add ${data.missingItems} more details to get better matches`,
        data,
        priority: 'medium' as const
      }),
      safety_alert: (data: any) => ({
        type: 'safety_alert',
        title: "Safety reminder 🛡️",
        body: data.message || "Stay safe while meeting new people",
        data,
        priority: 'system' as const
      }),
      profile_under_review: (data: any) => ({
        type: 'profile_under_review',
        title: "Profile under review 👀",
        body: "We're reviewing your profile. You'll hear from us soon!",
        data,
        priority: 'system' as const
      })
    };
  }

  // Batch send notifications
  static async sendBatchNotifications(notifications: NotificationPayload[]) {
    const results = await Promise.allSettled(
      notifications.map(notification => this.sendToUser(notification))
    );

    return {
      successful: results.filter(r => r.status === 'fulfilled').length,
      failed: results.filter(r => r.status === 'rejected').length,
      results
    };
  }

  // Send notification to multiple users
  static async sendToMultipleUsers(userIds: string[], notificationTemplate: any) {
    const notifications = userIds.map(userId => ({
      ...notificationTemplate,
      userId
    }));

    return this.sendBatchNotifications(notifications);
  }

  // Clean up inactive tokens (older than 30 days)
  static async cleanupInactiveTokens() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const result = await NotificationToken.deleteMany({
      isActive: false,
      updatedAt: { $lt: thirtyDaysAgo }
    });

    console.log(`Cleaned up ${result.deletedCount} inactive notification tokens`);
    return result.deletedCount;
  }

  // Get notification delivery stats for recent days
  static async getDeliveryStats(days: number = 7) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const stats = await NotificationHistory.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    return stats.reduce((acc: any, stat: any) => {
      acc[stat._id] = stat.count;
      return acc;
    }, {});
  }
}