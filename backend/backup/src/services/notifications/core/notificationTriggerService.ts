import { NotificationService } from './notificationService';

export class NotificationTriggerService {
  // Trigger when a new match is created
  static async onNewMatch(match: any, user1: any, user2: any) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      // Send to both users
      await Promise.all([
        NotificationService.sendToUser({
          ...templates.new_match({
            matchId: match._id.toString(),
            targetUserId: user2._id.toString(),
            targetUserName: user2.name,
            targetUserPhoto: user2.photos?.[0] || user2.profilePictures?.[0] || ''
          }),
          userId: user1._id.toString()
        }),
        NotificationService.sendToUser({
          ...templates.new_match({
            matchId: match._id.toString(),
            targetUserId: user1._id.toString(),
            targetUserName: user1.name,
            targetUserPhoto: user1.photos?.[0] || user1.profilePictures?.[0] || ''
          }),
          userId: user2._id.toString()
        })
      ]);

      console.log(`Match notifications sent for match ${match._id}`);
    } catch (error) {
      console.error('Error sending match notifications:', error);
    }
  }

  // Trigger when a new message is sent
  static async onNewMessage(chat: any, senderId: string, receiverId: string, messagePreview: string, senderName: string) {
    try {
      console.log('=== MESSAGE NOTIFICATION TRIGGER ===');
      console.log(`📨 New message from ${senderId} to ${receiverId}`);
      console.log(`👤 Sender: ${senderName}`);
      console.log(`💬 Preview: ${messagePreview}`);
      console.log(`🎯 Sending notification to receiverId: ${receiverId}`);
      console.log('====================================');

      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.new_message({
          chatId: chat._id.toString(),
          matchId: chat.matchId?.toString(),
          senderId,
          senderName,
          messagePreview
        }),
        userId: receiverId
      });

      console.log(`✅ Message notification sent to user ${receiverId}`);
    } catch (error) {
      console.error('❌ Error sending message notification:', error);
    }
  }

  // Trigger when someone likes a profile
  static async onProfileLiked(likedUserId: string, likerUserId: string, likerName?: string) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.someone_liked_you({
          likerUserId,
          likerName: likerName || 'Someone',
          showProfile: true
        }),
        userId: likedUserId
      });

      console.log(`Like notification sent to user ${likedUserId}`);
    } catch (error) {
      console.error('Error sending like notification:', error);
    }
  }

  // Trigger when someone super likes a profile
  static async onSuperLike(likedUserId: string, likerUserId: string, likerName: string) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.super_like_received({
          likerUserId,
          likerName
        }),
        userId: likedUserId
      });

      console.log(`Super like notification sent to user ${likedUserId}`);
    } catch (error) {
      console.error('Error sending super like notification:', error);
    }
  }

  // Trigger when someone views a profile
  static async onProfileView(viewedUserId: string, viewerUserId: string, viewerName: string) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.profile_view({
          viewerUserId,
          viewerName
        }),
        userId: viewedUserId
      });

      console.log(`Profile view notification sent to user ${viewedUserId}`);
    } catch (error) {
      console.error('Error sending profile view notification:', error);
    }
  }

  // Trigger when a ninja reveal happens
  static async onNinjaReveal(revealerUserId: string, otherUserId: string, otherName?: string) {
    try {
      const templates = NotificationService.getNotificationTemplates();

      // Notify the other user that identities were revealed
      await NotificationService.sendToUser({
        ...templates.ninja_revealed({
          otherName
        }),
        userId: otherUserId
      });

      // Optionally notify the revealer as confirmation (same payload)
      await NotificationService.sendToUser({
        ...templates.ninja_revealed({
          otherName
        }),
        userId: revealerUserId
      });

      console.log(`Ninja reveal notifications sent for users ${revealerUserId} and ${otherUserId}`);
    } catch (error) {
      console.error('Error sending ninja reveal notification:', error);
    }
  }

  // Trigger when a ninja reveal deadline expires (sneak-away due to timeout)
  static async onNinjaExpired(userId: string, otherUserId: string, otherName?: string) {
    try {
      const templates = NotificationService.getNotificationTemplates();

      await NotificationService.sendToUser({
        ...templates.ninja_expired({ otherName }),
        userId
      });

      console.log(`Ninja expired notification sent to ${userId}`);
    } catch (error) {
      console.error('Error sending ninja expired notification:', error);
    }
  }

  // Trigger when a ninja secret message is sent (pre-reveal)
  static async onNinjaSecretMessage(chat: any, senderId: string, receiverId: string, messagePreview: string, senderName: string) {
    try {
      const templates = NotificationService.getNotificationTemplates();

      await NotificationService.sendToUser({
        ...templates.ninja_secret_message({
          chatId: chat?._id?.toString?.(),
          matchId: chat?.matchId?.toString?.() || null,
          senderId,
          senderName,
          preview: messagePreview
        }),
        userId: receiverId
      });

      console.log(`Ninja secret message notification sent to ${receiverId}`);
    } catch (error) {
      console.error('Error sending ninja secret message notification:', error);
    }
  }

  // Trigger when swipe fatigue recovers
  static async onSwipeFatigueRecovered(userId: string) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.swipe_fatigue_recovered({
          action: 'open_discovery'
        }),
        userId
      });

      console.log(`Swipe fatigue recovery notification sent to user ${userId}`);
    } catch (error) {
      console.error('Error sending swipe fatigue recovery notification:', error);
    }
  }

  // Trigger when user gets a popularity boost
  static async onPopularityBoost(userId: string, boostType: string = 'general') {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.popularity_boost({
          boostType,
          duration: '30 minutes'
        }),
        userId
      });

      console.log(`Popularity boost notification sent to user ${userId}`);
    } catch (error) {
      console.error('Error sending popularity boost notification:', error);
    }
  }

  // Trigger when a perfect filter match is found
  static async onFilterMatchFound(userId: string, matchCount: number = 1) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.filter_match_found({
          matchCount,
          action: 'view_matches'
        }),
        userId
      });

      console.log(`Filter match notification sent to user ${userId}`);
    } catch (error) {
      console.error('Error sending filter match notification:', error);
    }
  }

  // Trigger when user's boost activates
  static async onBoostActivated(userId: string, boostDuration: number = 30) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.boost_activated({
          duration: `${boostDuration} minutes`,
          startTime: new Date().toISOString()
        }),
        userId
      });

      console.log(`Boost activation notification sent to user ${userId}`);
    } catch (error) {
      console.error('Error sending boost activation notification:', error);
    }
  }

  // Trigger location-based match notifications
  static async onLocationMatch(userId: string, matchCount: number, location: string) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.location_match({
          matchCount,
          location,
          action: 'view_nearby'
        }),
        userId
      });

      console.log(`Location match notification sent to user ${userId}`);
    } catch (error) {
      console.error('Error sending location match notification:', error);
    }
  }

  // Trigger icebreaker suggestions
  static async onIcebreakerSuggestion(userId: string, matchName: string, suggestion: string) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.icebreaker_suggestion({
          matchName,
          suggestion,
          action: 'open_chat'
        }),
        userId
      });

      console.log(`Icebreaker suggestion sent to user ${userId}`);
    } catch (error) {
      console.error('Error sending icebreaker suggestion:', error);
    }
  }

  // Trigger safety alerts
  static async onSafetyAlert(userId: string, message: string, alertType: string = 'general') {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.safety_alert({
          message,
          alertType,
          timestamp: new Date().toISOString()
        }),
        userId
      });

      console.log(`Safety alert sent to user ${userId}`);
    } catch (error) {
      console.error('Error sending safety alert:', error);
    }
  }

  // Trigger profile under review notification
  static async onProfileUnderReview(userId: string, reviewReason?: string) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      
      await NotificationService.sendToUser({
        ...templates.profile_under_review({
          reviewReason,
          estimatedTime: '24-48 hours'
        }),
        userId
      });

      console.log(`Profile review notification sent to user ${userId}`);
    } catch (error) {
      console.error('Error sending profile review notification:', error);
    }
  }

  // Batch trigger for multiple users
  static async triggerBatchNotification(userIds: string[], notificationType: string, data: any) {
    try {
      const templates = NotificationService.getNotificationTemplates();
      const template = templates[notificationType as keyof typeof templates];
      
      if (!template) {
        throw new Error(`Unknown notification type: ${notificationType}`);
      }

      const notifications = userIds.map(userId => ({
        ...template(data),
        userId
      }));

      const result = await NotificationService.sendBatchNotifications(notifications);
      console.log(`Batch notification sent: ${result.successful} successful, ${result.failed} failed`);
      
      return result;
    } catch (error) {
      console.error('Error sending batch notification:', error);
      throw error;
    }
  }
}