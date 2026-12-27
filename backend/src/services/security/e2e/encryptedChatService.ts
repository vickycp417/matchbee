import { e2eEncryptionService, E2EEncryptedMessage } from './e2eEncryption';
import {
  sendMessageService,
  getChatHistoryService,
  sendImageMessageService,
  sendVoiceMessageService
} from '../../core/chat/chatService';

export interface EncryptedChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  recipientId: string;
  content: string;
  messageType: 'text' | 'image' | 'voice' | 'file';
  isEncrypted: boolean;
  encryptionSessionId?: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface EncryptedChatHistory {
  messages: EncryptedChatMessage[];
  totalMessages: number;
  currentPage: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  encryptionStatus: {
    isEnabled: boolean;
    sessionId?: string;
    securityLevel: 'none' | 'basic' | 'e2e';
  };
}

/**
 * Encrypted Chat Service
 * Provides E2E encrypted messaging capabilities on top of existing chat service
 */
export class EncryptedChatService {

  /**
   * Sends an encrypted message
   */
  async sendEncryptedMessage(
    chatId: string,
    senderId: string,
    recipientId: string,
    content: string,
    messageType: 'text' | 'image' | 'voice' | 'file' = 'text',
    metadata?: Record<string, any>
  ): Promise<{
    message: EncryptedChatMessage;
    chat: any;
    encryptionStatus: any;
  }> {
    try {
      // Encrypt the message using E2E encryption
      const encryptedMessage = await e2eEncryptionService.encryptMessage(
        chatId,
        senderId,
        recipientId,
        content,
        messageType,
        metadata
      );

      // Store the encrypted message using existing chat service
      // We'll store the encrypted content and mark it as encrypted
      const encryptedContent = JSON.stringify({
        encryptedData: encryptedMessage.encryptedContent,
        sessionId: encryptedMessage.sessionId,
        isE2EEncrypted: true
      });

      const result = await sendMessageService(
        chatId,
        senderId,
        encryptedContent,
        messageType === 'file' ? 'image' : messageType as 'text' | 'image' | 'emoji' | 'gif' | 'voice'
      );

      // Get encryption status
      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        chatId,
        senderId,
        recipientId
      );

      // Return the original content (decrypted) for the sender
      const chatMessage: EncryptedChatMessage = {
        id: encryptedMessage.id,
        chatId,
        senderId,
        recipientId,
        content, // Original content for sender
        messageType,
        isEncrypted: true,
        encryptionSessionId: encryptedMessage.sessionId,
        timestamp: encryptedMessage.timestamp,
        metadata
      };

      return {
        message: chatMessage,
        chat: result.chat,
        encryptionStatus
      };
    } catch (error) {
      console.error('Encrypted message sending failed:', error);

      // Fallback to regular message if encryption fails
      console.warn('Falling back to unencrypted message due to encryption failure');
      const result = await sendMessageService(chatId, senderId, content, messageType === 'file' ? 'image' : messageType as 'text' | 'image' | 'emoji' | 'gif' | 'voice');

      const chatMessage: EncryptedChatMessage = {
        id: `fallback_${Date.now()}`,
        chatId,
        senderId,
        recipientId,
        content,
        messageType,
        isEncrypted: false,
        timestamp: new Date(),
        metadata
      };

      return {
        message: chatMessage,
        chat: result.chat,
        encryptionStatus: {
          isEncrypted: false,
          securityLevel: 'none' as const
        }
      };
    }
  }

  /**
   * Gets encrypted chat history with decryption
   */
  async getEncryptedChatHistory(
    chatId: string,
    userId: string,
    otherUserId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<EncryptedChatHistory> {
    try {
      // Get chat history from existing service
      const result = await getChatHistoryService(chatId, userId, page, limit);

      // Get encryption status
      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        chatId,
        userId,
        otherUserId
      );

      // Decrypt messages if they are encrypted
      const decryptedMessages: EncryptedChatMessage[] = [];

      for (const message of result.messages) {
        try {
          let decryptedContent = message.content;
          let isEncrypted = false;
          let sessionId: string | undefined;

          // Check if message is E2E encrypted
          if (this.isE2EEncryptedMessage(message.content)) {
            const encryptedData = JSON.parse(message.content);

            const e2eMessage: E2EEncryptedMessage = {
              id: message._id.toString(),
              chatId,
              senderId: message.senderId.toString(),
              recipientId: otherUserId,
              encryptedContent: encryptedData.encryptedData,
              messageType: message.messageType,
              timestamp: message.timestamp,
              sessionId: encryptedData.sessionId
            };

            // Decrypt the message
            const decryptedMessage = await e2eEncryptionService.decryptMessage(e2eMessage);
            decryptedContent = decryptedMessage.content;
            isEncrypted = true;
            sessionId = encryptedData.sessionId;
          }

          const chatMessage: EncryptedChatMessage = {
            id: message._id.toString(),
            chatId,
            senderId: message.senderId.toString(),
            recipientId: otherUserId,
            content: decryptedContent,
            messageType: message.messageType,
            isEncrypted,
            encryptionSessionId: sessionId,
            timestamp: message.timestamp,
            metadata: message.metadata
          };

          decryptedMessages.push(chatMessage);
        } catch (decryptionError) {
          console.error('Failed to decrypt message:', decryptionError);

          // Include the message as-is if decryption fails
          const chatMessage: EncryptedChatMessage = {
            id: message._id.toString(),
            chatId,
            senderId: message.senderId.toString(),
            recipientId: otherUserId,
            content: '[Encrypted message - decryption failed]',
            messageType: message.messageType,
            isEncrypted: true,
            timestamp: message.timestamp
          };

          decryptedMessages.push(chatMessage);
        }
      }

      return {
        messages: decryptedMessages,
        totalMessages: result.pagination?.total || decryptedMessages.length,
        currentPage: result.pagination?.page || 1,
        totalPages: Math.ceil((result.pagination?.total || decryptedMessages.length) / limit),
        hasNextPage: result.pagination?.hasMore || false,
        hasPreviousPage: (result.pagination?.page || 1) > 1,
        encryptionStatus: {
          ...encryptionStatus,
          isEnabled: encryptionStatus.isEncrypted
        }
      };
    } catch (error) {
      console.error('Failed to get encrypted chat history:', error);
      throw error;
    }
  }

  /**
   * Sends an encrypted image message
   */
  async sendEncryptedImageMessage(
    chatId: string,
    senderId: string,
    recipientId: string,
    imageBuffer: Buffer,
    filename: string,
    caption?: string
  ): Promise<{
    message: EncryptedChatMessage;
    chat: any;
    encryptionStatus: any;
  }> {
    try {
      // Encrypt the image file
      const encryptedMessage = await e2eEncryptionService.encryptFile(
        chatId,
        senderId,
        recipientId,
        imageBuffer,
        filename,
        'image/*'
      );

      // Store the encrypted file reference
      const encryptedContent = JSON.stringify({
        encryptedData: encryptedMessage.encryptedContent,
        sessionId: encryptedMessage.sessionId,
        isE2EEncrypted: true,
        filename,
        caption
      });

      // Create a mock Multer file object for encrypted content
      const mockFile: Express.Multer.File = {
        fieldname: 'image',
        originalname: filename,
        encoding: '7bit',
        mimetype: 'image/jpeg',
        size: Buffer.byteLength(encryptedContent),
        buffer: Buffer.from(encryptedContent),
        destination: '',
        filename: filename,
        path: '',
        stream: {} as any
      };

      // Use existing image message service but with encrypted content
      const result = await sendImageMessageService(
        chatId,
        senderId,
        mockFile,
        caption
      );

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        chatId,
        senderId,
        recipientId
      );

      const chatMessage: EncryptedChatMessage = {
        id: encryptedMessage.id,
        chatId,
        senderId,
        recipientId,
        content: caption || '[Encrypted Image]',
        messageType: 'image',
        isEncrypted: true,
        encryptionSessionId: encryptedMessage.sessionId,
        timestamp: encryptedMessage.timestamp,
        metadata: { filename }
      };

      return {
        message: chatMessage,
        chat: result.chat,
        encryptionStatus
      };
    } catch (error) {
      console.error('Encrypted image message sending failed:', error);
      throw error;
    }
  }

  /**
   * Sends an encrypted voice message
   */
  async sendEncryptedVoiceMessage(
    chatId: string,
    senderId: string,
    recipientId: string,
    voiceBuffer: Buffer,
    filename: string,
    duration?: number
  ): Promise<{
    message: EncryptedChatMessage;
    chat: any;
    encryptionStatus: any;
  }> {
    try {
      // Encrypt the voice file
      const encryptedMessage = await e2eEncryptionService.encryptFile(
        chatId,
        senderId,
        recipientId,
        voiceBuffer,
        filename,
        'audio/*'
      );

      // Store the encrypted file reference
      const encryptedContent = JSON.stringify({
        encryptedData: encryptedMessage.encryptedContent,
        sessionId: encryptedMessage.sessionId,
        isE2EEncrypted: true,
        filename,
        duration
      });

      // Create a mock Multer file object for encrypted content
      const mockFile: Express.Multer.File = {
        fieldname: 'voice',
        originalname: filename,
        encoding: '7bit',
        mimetype: 'audio/mpeg',
        size: Buffer.byteLength(encryptedContent),
        buffer: Buffer.from(encryptedContent),
        destination: '',
        filename: filename,
        path: '',
        stream: {} as any
      };

      // Use existing voice message service but with encrypted content
      const result = await sendVoiceMessageService(
        chatId,
        senderId,
        mockFile
      );

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        chatId,
        senderId,
        recipientId
      );

      const chatMessage: EncryptedChatMessage = {
        id: encryptedMessage.id,
        chatId,
        senderId,
        recipientId,
        content: '[Encrypted Voice Message]',
        messageType: 'voice',
        isEncrypted: true,
        encryptionSessionId: encryptedMessage.sessionId,
        timestamp: encryptedMessage.timestamp,
        metadata: { filename, duration }
      };

      return {
        message: chatMessage,
        chat: result.chat,
        encryptionStatus
      };
    } catch (error) {
      console.error('Encrypted voice message sending failed:', error);
      throw error;
    }
  }

  /**
   * Enables E2E encryption for a chat
   */
  async enableEncryption(chatId: string, userId1: string, userId2: string): Promise<{
    success: boolean;
    sessionId?: string;
    message: string;
  }> {
    try {
      const channel = await e2eEncryptionService.establishSecureChannel(userId1, userId2);

      return {
        success: true,
        sessionId: channel.sessionId,
        message: 'E2E encryption enabled successfully'
      };
    } catch (error) {
      console.error('Failed to enable E2E encryption:', error);
      return {
        success: false,
        message: 'Failed to enable E2E encryption'
      };
    }
  }

  /**
   * Disables E2E encryption for a chat
   */
  async disableEncryption(sessionId: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      await e2eEncryptionService.deactivateEncryption(sessionId);

      return {
        success: true,
        message: 'E2E encryption disabled successfully'
      };
    } catch (error) {
      console.error('Failed to disable E2E encryption:', error);
      return {
        success: false,
        message: 'Failed to disable E2E encryption'
      };
    }
  }

  /**
   * Gets encryption status for a chat
   */
  async getEncryptionStatus(chatId: string, userId1: string, userId2: string) {
    return await e2eEncryptionService.getChatEncryptionStatus(chatId, userId1, userId2);
  }

  /**
   * Rotates encryption keys for a chat
   */
  async rotateEncryptionKeys(sessionId: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      await e2eEncryptionService.rotateKeys(sessionId);

      return {
        success: true,
        message: 'Encryption keys rotated successfully'
      };
    } catch (error) {
      console.error('Failed to rotate encryption keys:', error);
      return {
        success: false,
        message: 'Failed to rotate encryption keys'
      };
    }
  }

  /**
   * Checks if a message content is E2E encrypted
   */
  private isE2EEncryptedMessage(content: string): boolean {
    try {
      const parsed = JSON.parse(content);
      return parsed.isE2EEncrypted === true && parsed.encryptedData && parsed.sessionId;
    } catch {
      return false;
    }
  }
}

// Singleton instance
export const encryptedChatService = new EncryptedChatService();
export default encryptedChatService;