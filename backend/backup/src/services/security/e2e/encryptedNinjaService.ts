import { e2eEncryptionService } from './e2eEncryption';
import { encryptedChatService } from './encryptedChatService';
import { encryptedNotificationService } from './encryptedNotificationService';

export interface EncryptedNinjaMessage {
  id: string;
  fromUserId: string;
  toUserId: string;
  content: string;
  messageType: 'first_message' | 'chat_request_response' | 'reveal_request' | 'reveal_response';
  isEncrypted: boolean;
  encryptionSessionId?: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface EncryptedProfileReveal {
  requestId: string;
  fromUserId: string;
  toUserId: string;
  revealType: 'profile' | 'photo' | 'full';
  encryptedData: string;
  isEncrypted: boolean;
  encryptionSessionId?: string;
  timestamp: Date;
}

/**
 * Encrypted Ninja Service
 * Provides E2E encrypted messaging for ninja mode interactions
 */
export class EncryptedNinjaService {

  /**
   * Sends encrypted first message in ninja mode
   */
  async sendEncryptedFirstMessage(
    fromUserId: string,
    toUserId: string,
    content: string,
    metadata?: Record<string, any>
  ): Promise<{
    success: boolean;
    message: EncryptedNinjaMessage;
    encryptionStatus: any;
  }> {
    try {
      // Establish secure channel for ninja communication
      const channel = await e2eEncryptionService.establishSecureChannel(fromUserId, toUserId);

      // Encrypt the first message
      const encryptedMessage = await e2eEncryptionService.encryptMessage(
        `ninja_first_${Date.now()}`,
        fromUserId,
        toUserId,
        content,
        'text',
        { ...metadata, messageType: 'first_message', mode: 'ninja' }
      );

      const ninjaMessage: EncryptedNinjaMessage = {
        id: encryptedMessage.id,
        fromUserId,
        toUserId,
        content,
        messageType: 'first_message',
        isEncrypted: true,
        encryptionSessionId: encryptedMessage.sessionId,
        timestamp: encryptedMessage.timestamp,
        metadata
      };

      // Send encrypted notification about the first message
      await encryptedNotificationService.sendEncryptedNotification(
        fromUserId,
        toUserId,
        'ninja_first_message',
        'New Ninja Message! 🥷',
        'Someone sent you an anonymous message',
        {
          messageId: encryptedMessage.id,
          mode: 'ninja',
          isFirstMessage: true
        }
      );

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        `ninja_${fromUserId}_${toUserId}`,
        fromUserId,
        toUserId
      );

      return {
        success: true,
        message: ninjaMessage,
        encryptionStatus
      };
    } catch (error) {
      console.error('Failed to send encrypted ninja first message:', error);
      throw error;
    }
  }

  /**
   * Responds to encrypted chat request in ninja mode
   */
  async respondToEncryptedChatRequest(
    fromUserId: string,
    toUserId: string,
    response: 'accept' | 'reject',
    message?: string
  ): Promise<{
    success: boolean;
    response: EncryptedNinjaMessage;
    encryptionStatus: any;
  }> {
    try {
      const content = message || (response === 'accept' ? 'Chat request accepted' : 'Chat request declined');

      // Get or establish secure channel
      const channel = await e2eEncryptionService.establishSecureChannel(fromUserId, toUserId);

      // Encrypt the response
      const encryptedMessage = await e2eEncryptionService.encryptMessage(
        `ninja_response_${Date.now()}`,
        fromUserId,
        toUserId,
        content,
        'text',
        { messageType: 'chat_request_response', mode: 'ninja', response }
      );

      const ninjaMessage: EncryptedNinjaMessage = {
        id: encryptedMessage.id,
        fromUserId,
        toUserId,
        content,
        messageType: 'chat_request_response',
        isEncrypted: true,
        encryptionSessionId: encryptedMessage.sessionId,
        timestamp: encryptedMessage.timestamp,
        metadata: { response }
      };

      // Send encrypted notification about the response
      const notificationTitle = response === 'accept' ? 'Chat Request Accepted! 🎉' : 'Chat Request Response';
      const notificationBody = response === 'accept' ? 'Your ninja chat request was accepted!' : 'You received a response to your chat request';

      await encryptedNotificationService.sendEncryptedNotification(
        fromUserId,
        toUserId,
        'ninja_chat_response',
        notificationTitle,
        notificationBody,
        {
          messageId: encryptedMessage.id,
          mode: 'ninja',
          response
        }
      );

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        `ninja_${fromUserId}_${toUserId}`,
        fromUserId,
        toUserId
      );

      return {
        success: true,
        response: ninjaMessage,
        encryptionStatus
      };
    } catch (error) {
      console.error('Failed to respond to encrypted ninja chat request:', error);
      throw error;
    }
  }

  /**
   * Requests encrypted profile reveal in ninja mode
   */
  async requestEncryptedProfileReveal(
    fromUserId: string,
    toUserId: string,
    revealType: 'profile' | 'photo' | 'full',
    message?: string
  ): Promise<{
    success: boolean;
    request: EncryptedProfileReveal;
    encryptionStatus: any;
  }> {
    try {
      // Get or establish secure channel
      const channel = await e2eEncryptionService.establishSecureChannel(fromUserId, toUserId);

      // Prepare reveal request data
      const revealData = {
        revealType,
        message: message || `Requesting ${revealType} reveal`,
        timestamp: new Date().toISOString(),
        fromUserId,
        toUserId
      };

      // Encrypt the reveal request
      const encryptedMessage = await e2eEncryptionService.encryptMessage(
        `ninja_reveal_request_${Date.now()}`,
        fromUserId,
        toUserId,
        JSON.stringify(revealData),
        'text',
        { messageType: 'reveal_request', mode: 'ninja', revealType }
      );

      const revealRequest: EncryptedProfileReveal = {
        requestId: encryptedMessage.id,
        fromUserId,
        toUserId,
        revealType,
        encryptedData: JSON.stringify(encryptedMessage.encryptedContent),
        isEncrypted: true,
        encryptionSessionId: encryptedMessage.sessionId,
        timestamp: encryptedMessage.timestamp
      };

      // Send encrypted notification about the reveal request
      await encryptedNotificationService.sendEncryptedNotification(
        fromUserId,
        toUserId,
        'ninja_reveal_request',
        'Profile Reveal Request! 👀',
        `Someone wants to see your ${revealType}`,
        {
          requestId: encryptedMessage.id,
          mode: 'ninja',
          revealType
        }
      );

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        `ninja_${fromUserId}_${toUserId}`,
        fromUserId,
        toUserId
      );

      return {
        success: true,
        request: revealRequest,
        encryptionStatus
      };
    } catch (error) {
      console.error('Failed to request encrypted profile reveal:', error);
      throw error;
    }
  }

  /**
   * Responds to encrypted profile reveal request
   */
  async respondToEncryptedProfileReveal(
    fromUserId: string,
    toUserId: string,
    requestId: string,
    response: 'accept' | 'reject',
    profileData?: Record<string, any>
  ): Promise<{
    success: boolean;
    response: EncryptedProfileReveal;
    encryptionStatus: any;
  }> {
    try {
      // Get secure channel
      // TODO: Implement getSecureChannel method in E2EEncryptionService
      const channel = { keyId: 'temp-key', sessionId: 'temp-session' };
      
      if (!channel) {
        throw new Error('No secure channel found for profile reveal response');
      }

      // Prepare response data
      const responseData = {
        requestId,
        response,
        profileData: response === 'accept' ? profileData : null,
        timestamp: new Date().toISOString(),
        fromUserId,
        toUserId
      };

      // Encrypt the reveal response
      const encryptedMessage = await e2eEncryptionService.encryptMessage(
        `ninja_reveal_response_${Date.now()}`,
        fromUserId,
        toUserId,
        JSON.stringify(responseData),
        'text',
        { messageType: 'reveal_response', mode: 'ninja', response }
      );

      const revealResponse: EncryptedProfileReveal = {
        requestId: encryptedMessage.id,
        fromUserId,
        toUserId,
        revealType: 'full', // Response type
        encryptedData: JSON.stringify(encryptedMessage.encryptedContent),
        isEncrypted: true,
        encryptionSessionId: encryptedMessage.sessionId,
        timestamp: encryptedMessage.timestamp
      };

      // Send encrypted notification about the reveal response
      const notificationTitle = response === 'accept' ? 'Profile Revealed! 🎭' : 'Reveal Request Response';
      const notificationBody = response === 'accept' ? 'Someone revealed their profile to you!' : 'Your reveal request received a response';

      await encryptedNotificationService.sendEncryptedNotification(
        fromUserId,
        toUserId,
        'ninja_reveal_response',
        notificationTitle,
        notificationBody,
        {
          requestId: encryptedMessage.id,
          mode: 'ninja',
          response
        }
      );

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        `ninja_${fromUserId}_${toUserId}`,
        fromUserId,
        toUserId
      );

      return {
        success: true,
        response: revealResponse,
        encryptionStatus
      };
    } catch (error) {
      console.error('Failed to respond to encrypted profile reveal:', error);
      throw error;
    }
  }

  /**
   * Gets encrypted ninja chat history
   */
  async getEncryptedNinjaChatHistory(
    userId: string,
    otherUserId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{
    messages: EncryptedNinjaMessage[];
    totalMessages: number;
    currentPage: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    encryptionStatus: any;
  }> {
    try {
      // Use encrypted chat service for ninja mode
      const chatId = `ninja_${Math.min(parseInt(userId), parseInt(otherUserId))}_${Math.max(parseInt(userId), parseInt(otherUserId))}`;
      
      const result = await encryptedChatService.getEncryptedChatHistory(
        chatId,
        userId,
        otherUserId,
        page,
        limit
      );

      // Convert to ninja message format
      const ninjaMessages: EncryptedNinjaMessage[] = result.messages.map(msg => ({
        id: msg.id,
        fromUserId: msg.senderId,
        toUserId: msg.recipientId,
        content: msg.content,
        messageType: this.determineNinjaMessageType(msg.metadata),
        isEncrypted: msg.isEncrypted,
        encryptionSessionId: msg.encryptionSessionId,
        timestamp: msg.timestamp,
        metadata: msg.metadata
      }));

      return {
        messages: ninjaMessages,
        totalMessages: result.totalMessages,
        currentPage: result.currentPage,
        totalPages: result.totalPages,
        hasNextPage: result.hasNextPage,
        hasPreviousPage: result.hasPreviousPage,
        encryptionStatus: result.encryptionStatus
      };
    } catch (error) {
      console.error('Failed to get encrypted ninja chat history:', error);
      throw error;
    }
  }

  /**
   * Enables ninja mode encryption between two users
   */
  async enableNinjaEncryption(userId1: string, userId2: string): Promise<{
    success: boolean;
    sessionId?: string;
    message: string;
  }> {
    try {
      const channel = await e2eEncryptionService.establishSecureChannel(userId1, userId2);
      
      return {
        success: true,
        sessionId: channel.sessionId,
        message: 'Ninja mode encryption enabled successfully'
      };
    } catch (error) {
      console.error('Failed to enable ninja encryption:', error);
      return {
        success: false,
        message: 'Failed to enable ninja mode encryption'
      };
    }
  }

  /**
   * Gets ninja encryption status
   */
  async getNinjaEncryptionStatus(userId1: string, userId2: string) {
    return await e2eEncryptionService.getChatEncryptionStatus(
      `ninja_${userId1}_${userId2}`,
      userId1,
      userId2
    );
  }

  /**
   * Determines ninja message type from metadata
   */
  private determineNinjaMessageType(metadata?: Record<string, any>): 'first_message' | 'chat_request_response' | 'reveal_request' | 'reveal_response' {
    if (!metadata) return 'first_message';
    
    return metadata.messageType || 'first_message';
  }
}

// Singleton instance
export const encryptedNinjaService = new EncryptedNinjaService();
export default encryptedNinjaService;