import cron from 'node-cron';
import { NotificationService } from '../core/notificationService';
import { ReEngagementNotificationService } from '../engagement/reEngagementNotificationService';
import mongoose from 'mongoose';

export class ScheduledNotificationService {
  private static isInitialized = false;

  static initialize() {
    if (this.isInitialized) {
      console.log('Scheduled notifications already initialized');
      return;
    }

    console.log('Initializing scheduled notification service...');

    // Daily engagement reminders at 7 PM
    cron.schedule('0 19 * * *', async () => {
      console.log('Running daily engagement reminders...');
      await this.sendEngagementReminders();
    });

    // Weekly new profiles notification on Sundays at 10 AM
    cron.schedule('0 10 * * 0', async () => {
      console.log('Running weekly new profiles notifications...');
      await this.sendNewProfilesNotifications();
    });

    // Check for expiring chats every hour
    cron.schedule('0 * * * *', async () => {
      console.log('Checking for expiring chats...');
      await this.sendChatExpiryWarnings();
    });

    // Inactive user re-engagement daily at 2 PM
    cron.schedule('0 14 * * *', async () => {
      console.log('Running inactive user re-engagement...');
      await this.sendInactiveUserReminders();
    });

    // Enhanced re-engagement campaigns every 6 hours
    cron.schedule('0 */6 * * *', async () => {
      console.log('Running enhanced re-engagement campaigns...');
      await ReEngagementNotificationService.processReEngagementCampaigns();
    });

    // Weekly recap on Sundays at 6 PM
    cron.schedule('0 18 * * 0', async () => {
      console.log('Sending weekly recaps...');
      await this.sendWeeklyRecaps();
    });

    // Profile completion reminders every 3 days at 11 AM
    cron.schedule('0 11 */3 * *', async () => {
      console.log('Sending profile completion reminders...');
      await this.sendProfileCompletionReminders();
    });

    // Cleanup inactive tokens daily at 3 AM
    cron.schedule('0 3 * * *', async () => {
      console.log('Cleaning up inactive notification tokens...');
      await NotificationService.cleanupInactiveTokens();
    });

    // Initialize re-engagement service
    ReEngagementNotificationService.initialize();

    this.isInitialized = true;
    console.log('Scheduled notification service initialized successfully');
  }

  // Send engagement reminders to users with unread messages
  private static async sendEngagementReminders() {
    try {
      const User = mongoose.model('User');
      const Chat = mongoose.model('Chat');
      
      // Find users with recent activity but unread messages
      const usersWithActivity = await Chat.aggregate([
        {
          $match: {
            updatedAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }, // Updated in last 24h
            'messages.status': { $ne: 'seen' }
          }
        },
        {
          $unwind: '$participants'
        },
        {
          $group: {
            _id: '$participants',
            unreadCount: { $sum: 1 }
          }
        },
        {
          $match: {
            unreadCount: { $gt: 0 }
          }
        }
      ]);

      const notifications = usersWithActivity.map((user: any) => ({
        type: 'inactive_reminder',
        title: "Your matches are waiting! 💬",
        body: `You have ${user.unreadCount} unread messages`,
        data: { unreadCount: user.unreadCount, action: 'open_chats' },
        priority: 'medium' as const,
        userId: user._id.toString()
      }));

      if (notifications.length > 0) {
        const result = await NotificationService.sendBatchNotifications(notifications);
        console.log(`Sent ${result.successful} engagement reminders`);
      }
    } catch (error) {
      console.error('Error sending engagement reminders:', error);
    }
  }

  // Send new profiles available notifications
  private static async sendNewProfilesNotifications() {
    try {
      const User = mongoose.model('User');
      
      // Find active users who haven't received this notification recently
      const activeUsers = await User.find({
        isActive: true,
        lastActive: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Active in last week
      }).select('_id');

      const notifications = activeUsers.map((user: any) => ({
        type: 'new_profiles_available',
        title: "New people nearby! 🌟",
        body: "5 new profiles match your preferences",
        data: { newProfilesCount: 5, action: 'open_discovery' },
        priority: 'medium' as const,
        userId: user._id.toString()
      }));

      if (notifications.length > 0) {
        const result = await NotificationService.sendBatchNotifications(notifications);
        console.log(`Sent ${result.successful} new profiles notifications`);
      }
    } catch (error) {
      console.error('Error sending new profiles notifications:', error);
    }
  }

  // Send chat expiry warnings
  private static async sendChatExpiryWarnings() {
    try {
      const Chat = mongoose.model('Chat');
      const twentyFourHoursFromNow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      
      const expiringChats = await Chat.find({
        expiresAt: {
          $gte: new Date(),
          $lte: twentyFourHoursFromNow
        },
        isActive: true
      }).populate('participants', 'name');

      for (const chat of expiringChats) {
        const participants = chat.participants as any[];
        
        for (const participant of participants) {
          const otherParticipant = participants.find(p => p._id.toString() !== participant._id.toString());
          
          await NotificationService.sendToUser({
            type: 'chat_expiring_soon',
            title: "Chat expires in 24h! ⏰",
            body: `Don't lose your connection with ${otherParticipant?.name || 'your match'}`,
            data: { 
              chatId: chat._id.toString(),
              partnerName: otherParticipant?.name,
              expiresAt: chat.expiresAt
            },
            priority: 'medium',
            userId: participant._id.toString()
          });
        }
      }

      console.log(`Sent expiry warnings for ${expiringChats.length} chats`);
    } catch (error) {
      console.error('Error sending chat expiry warnings:', error);
    }
  }

  // Send inactive user reminders
  private static async sendInactiveUserReminders() {
    try {
      const User = mongoose.model('User');
      const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      
      const inactiveUsers = await User.find({
        lastActive: { $lt: threeDaysAgo },
        isActive: true
      }).select('_id name');

      const notifications = inactiveUsers.map((user: any) => ({
        type: 'inactive_reminder',
        title: "We miss you! 💕",
        body: "New matches are waiting for you",
        data: { action: 'open_app' },
        priority: 'low' as const,
        userId: user._id.toString()
      }));

      if (notifications.length > 0) {
        const result = await NotificationService.sendBatchNotifications(notifications);
        console.log(`Sent ${result.successful} inactive user reminders`);
      }
    } catch (error) {
      console.error('Error sending inactive user reminders:', error);
    }
  }

  // Send weekly recap notifications
  private static async sendWeeklyRecaps() {
    try {
      const User = mongoose.model('User');
      const Match = mongoose.model('Match');
      const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      
      const activeUsers = await User.find({
        lastActive: { $gte: oneWeekAgo },
        isActive: true
      }).select('_id');

      for (const user of activeUsers) {
        // Get user's weekly stats
        const matchCount = await Match.countDocuments({
          $or: [
            { userId: user._id, isMatch: true },
            { targetUserId: user._id, isMatch: true }
          ],
          createdAt: { $gte: oneWeekAgo }
        });

        const likeCount = await Match.countDocuments({
          targetUserId: user._id,
          swipeType: 'like',
          createdAt: { $gte: oneWeekAgo }
        });

        if (matchCount > 0 || likeCount > 0) {
          await NotificationService.sendToUser({
            type: 'weekly_recap',
            title: "Your week on the app 📊",
            body: `${matchCount} matches, ${likeCount} likes received`,
            data: { 
              matches: matchCount,
              likes: likeCount,
              period: 'week'
            },
            priority: 'low',
            userId: user._id.toString()
          });
        }
      }

      console.log(`Sent weekly recaps to ${activeUsers.length} users`);
    } catch (error) {
      console.error('Error sending weekly recaps:', error);
    }
  }

  // Send profile completion reminders
  private static async sendProfileCompletionReminders() {
    try {
      const User = mongoose.model('User');
      
      const incompleteProfiles = await User.find({
        isActive: true,
        $or: [
          { bio: { $exists: false } },
          { bio: '' },
          { photos: { $size: { $lt: 3 } } },
          { profilePictures: { $size: { $lt: 3 } } },
          { interests: { $size: { $lt: 3 } } }
        ]
      }).select('_id bio photos profilePictures interests');

      for (const user of incompleteProfiles) {
        const missingItems = [];
        if (!user.bio || user.bio.trim() === '') missingItems.push('bio');
        
        const photos = user.photos || user.profilePictures || [];
        if (photos.length < 3) missingItems.push('photos');
        
        if (!user.interests || user.interests.length < 3) missingItems.push('interests');

        if (missingItems.length > 0) {
          await NotificationService.sendToUser({
            type: 'profile_completion',
            title: "Complete your profile 📝",
            body: `Add ${missingItems.join(', ')} to get better matches`,
            data: { 
              missingItems: missingItems.join(', '),
              action: 'edit_profile'
            },
            priority: 'medium',
            userId: user._id.toString()
          });
        }
      }

      console.log(`Sent profile completion reminders to ${incompleteProfiles.length} users`);
    } catch (error) {
      console.error('Error sending profile completion reminders:', error);
    }
  }

  // Manual trigger methods for testing
  static async triggerEngagementReminders() {
    await this.sendEngagementReminders();
  }

  static async triggerNewProfilesNotifications() {
    await this.sendNewProfilesNotifications();
  }

  static async triggerChatExpiryWarnings() {
    await this.sendChatExpiryWarnings();
  }

  static async triggerInactiveUserReminders() {
    await this.sendInactiveUserReminders();
  }

  static async triggerWeeklyRecaps() {
    await this.sendWeeklyRecaps();
  }

  static async triggerProfileCompletionReminders() {
    await this.sendProfileCompletionReminders();
  }

  // Enhanced re-engagement methods
  static async triggerReEngagementCampaign(campaignName: string, userId?: string) {
    return await ReEngagementNotificationService.triggerCampaign(campaignName, userId);
  }

  static async getReEngagementAnalytics(campaignName?: string, days: number = 30) {
    return await ReEngagementNotificationService.getCampaignAnalytics(campaignName, days);
  }

  static async trackUserReturn(userId: string) {
    return await ReEngagementNotificationService.trackUserReturn(userId);
  }
}