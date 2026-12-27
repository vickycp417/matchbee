import { e2eEncryptionService } from './e2eEncryption';
import { NotificationService } from '../../notifications/core/notificationService';

export interface EncryptedNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, any>;
  isEncrypted: boolean;
  encryptionSessionId?: string;
  timestamp: Date;
}

export interface EncryptedNotificationPayload {
  encryptedTitle: string;
  encryptedBody: string;
  encryptedData: string;
  sessionId: string;
  isE2EEncrypted: boolean;
}

/**
 * Encrypted Notification Service
 * Provides E2E encrypted notifications for sensitive communications
 */
export class EncryptedNotificationService {

  /**
   * Sends an encrypted notification to a user
   */
  async sendEncryptedNotification(
    fromUserId: string,
    toUserId: string,
    type: string,
    title: string,
    body: string,
    data: Record<string, any> = {}
  ): Promise<{
    success: boolean;
    notificationId?: string;
    encryptionStatus: any;
  }> {
    try {
      // Establish or get secure channel
      const channel = await e2eEncryptionService.establishSecureChannel(fromUserId, toUserId);

      // Encrypt notification content
      const encryptedTitle = await e2eEncryptionService.encryptMessage(
        `notification_${Date.now()}`,
        fromUserId,
        toUserId,
        title,
        'text'
      );

      const encryptedBody = await e2eEncryptionService.encryptMessage(
        `notification_${Date.now()}`,
        fromUserId,
        toUserId,
        body,
        'text'
      );

      const encryptedData = await e2eEncryptionService.encryptMessage(
        `notification_${Date.now()}`,
        fromUserId,
        toUserId,
        JSON.stringify(data),
        'text'
      );

      // Create encrypted notification payload
      const encryptedPayload: EncryptedNotificationPayload = {
        encryptedTitle: JSON.stringify(encryptedTitle.encryptedContent),
        encryptedBody: JSON.stringify(encryptedBody.encryptedContent),
        encryptedData: JSON.stringify(encryptedData.encryptedContent),
        sessionId: channel.sessionId,
        isE2EEncrypted: true
      };

      // Send notification using existing service with encrypted payload
      const result = await NotificationService.sendToUser({
        userId: toUserId,
        type: 'encrypted_notification',
        title: '[Encrypted]',
        body: '[Encrypted notification - open app to view]',
        data: {
          ...encryptedPayload,
          originalType: type,
          fromUserId
        }
      });

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        `notification_${fromUserId}_${toUserId}`,
        fromUserId,
        toUserId
      );

      return {
        success: result.success > 0,
        notificationId: `encrypted_${Date.now()}`,
        encryptionStatus
      };
    } catch (error) {
      console.error('Failed to send encrypted notification:', error);
      
      // Fallback to regular notification
      console.warn('Falling back to unencrypted notification');
      const result = await NotificationService.sendToUser({
        userId: toUserId,
        type,
        title,
        body,
        data: {
          ...data,
          fromUserId,
          isEncrypted: false
        }
      });

      return {
        success: result.success > 0,
        encryptionStatus: {
          isEncrypted: false,
          securityLevel: 'none' as const
        }
      };
    }
  }

  /**
   * Decrypts a notification for display
   */
  async decryptNotification(
    userId: string,
    encryptedPayload: EncryptedNotificationPayload,
    fromUserId: string
  ): Promise<{
    title: string;
    body: string;
    data: Record<string, any>;
  }> {
    try {
      // Get secure channel
      // TODO: Implement getSecureChannel method in E2EEncryptionService
      const channel = { keyId: 'temp-key', sessionId: 'temp-session' };
      
      if (!channel) {
        throw new Error('No secure channel found for notification decryption');
      }

      // Decrypt title
      const titleEncryptedMessage = {
        id: `notification_title_${Date.now()}`,
        chatId: `notification_${fromUserId}_${userId}`,
        senderId: fromUserId,
        recipientId: userId,
        encryptedContent: JSON.parse(encryptedPayload.encryptedTitle),
        messageType: 'text' as const,
        timestamp: new Date(),
        sessionId: encryptedPayload.sessionId
      };

      const decryptedTitle = await e2eEncryptionService.decryptMessage(titleEncryptedMessage);

      // Decrypt body
      const bodyEncryptedMessage = {
        id: `notification_body_${Date.now()}`,
        chatId: `notification_${fromUserId}_${userId}`,
        senderId: fromUserId,
        recipientId: userId,
        encryptedContent: JSON.parse(encryptedPayload.encryptedBody),
        messageType: 'text' as const,
        timestamp: new Date(),
        sessionId: encryptedPayload.sessionId
      };

      const decryptedBody = await e2eEncryptionService.decryptMessage(bodyEncryptedMessage);

      // Decrypt data
      const dataEncryptedMessage = {
        id: `notification_data_${Date.now()}`,
        chatId: `notification_${fromUserId}_${userId}`,
        senderId: fromUserId,
        recipientId: userId,
        encryptedContent: JSON.parse(encryptedPayload.encryptedData),
        messageType: 'text' as const,
        timestamp: new Date(),
        sessionId: encryptedPayload.sessionId
      };

      const decryptedDataMessage = await e2eEncryptionService.decryptMessage(dataEncryptedMessage);
      const decryptedData = JSON.parse(decryptedDataMessage.content);

      return {
        title: decryptedTitle.content,
        body: decryptedBody.content,
        data: decryptedData
      };
    } catch (error) {
      console.error('Failed to decrypt notification:', error);
      throw new Error('Failed to decrypt notification');
    }
  }

  /**
   * Sends encrypted match notification
   */
  async sendEncryptedMatchNotification(
    fromUserId: string,
    toUserId: string,
    matchData: Record<string, any>
  ): Promise<any> {
    return await this.sendEncryptedNotification(
      fromUserId,
      toUserId,
      'new_match',
      'New Match! 🎉',
      'You have a new match! Start chatting now.',
      {
        matchId: matchData.matchId,
        fromUserName: matchData.fromUserName,
        fromUserPhoto: matchData.fromUserPhoto,
        matchType: matchData.matchType || 'regular'
      }
    );
  }

  /**
   * Sends encrypted message notification
   */
  async sendEncryptedMessageNotification(
    fromUserId: string,
    toUserId: string,
    messageData: Record<string, any>
  ): Promise<any> {
    const title = `New message from ${messageData.fromUserName || 'Someone'}`;
    const body = messageData.messagePreview || 'You have a new message';

    return await this.sendEncryptedNotification(
      fromUserId,
      toUserId,
      'new_message',
      title,
      body,
      {
        chatId: messageData.chatId,
        messageId: messageData.messageId,
        fromUserName: messageData.fromUserName,
        messageType: messageData.messageType || 'text'
      }
    );
  }

  /**
   * Sends encrypted like notification
   */
  async sendEncryptedLikeNotification(
    fromUserId: string,
    toUserId: string,
    likeData: Record<string, any>
  ): Promise<any> {
    return await this.sendEncryptedNotification(
      fromUserId,
      toUserId,
      'new_like',
      'Someone likes you! 💖',
      'You received a new like. Check it out!',
      {
        likeId: likeData.likeId,
        fromUserName: likeData.fromUserName,
        likeType: likeData.likeType || 'regular',
        mode: likeData.mode || 'swipesizzle'
      }
    );
  }

  /**
   * Gets notification encryption status
   */
  async getNotificationEncryptionStatus(
    fromUserId: string,
    toUserId: string
  ): Promise<{
    isEncrypted: boolean;
    sessionId?: string;
    securityLevel: 'none' | 'basic' | 'e2e';
  }> {
    return await e2eEncryptionService.getChatEncryptionStatus(
      `notification_${fromUserId}_${toUserId}`,
      fromUserId,
      toUserId
    );
  }

  /**
   * Enables encryption for notifications between two users
   */
  async enableNotificationEncryption(
    userId1: string,
    userId2: string
  ): Promise<{
    success: boolean;
    sessionId?: string;
    message: string;
  }> {
    try {
      const channel = await e2eEncryptionService.establishSecureChannel(userId1, userId2);
      
      return {
        success: true,
        sessionId: channel.sessionId,
        message: 'Notification encryption enabled successfully'
      };
    } catch (error) {
      console.error('Failed to enable notification encryption:', error);
      return {
        success: false,
        message: 'Failed to enable notification encryption'
      };
    }
  }

  /**
   * Disables encryption for notifications
   */
  async disableNotificationEncryption(sessionId: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      await e2eEncryptionService.deactivateEncryption(sessionId);
      
      return {
        success: true,
        message: 'Notification encryption disabled successfully'
      };
    } catch (error) {
      console.error('Failed to disable notification encryption:', error);
      return {
        success: false,
        message: 'Failed to disable notification encryption'
      };
    }
  }

  /**
   * Gets service statistics
   */
  getStats(): {
    encryptedNotificationsSent: number;
    decryptionAttempts: number;
    encryptionFailures: number;
  } {
    // In a real implementation, these would be tracked
    return {
      encryptedNotificationsSent: 0,
      decryptionAttempts: 0,
      encryptionFailures: 0
    };
  }
}

// Singleton instance
export const encryptedNotificationService = new EncryptedNotificationService();
export default encryptedNotificationService;