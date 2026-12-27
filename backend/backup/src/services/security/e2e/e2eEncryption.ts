import { SignalProtocolService, EncryptedMessage, SessionState } from './signalProtocol';
import { KeyExchangeService, SecureChannel } from './keyExchange';

export interface E2EEncryptedMessage {
  id: string;
  chatId: string;
  senderId: string;
  recipientId: string;
  encryptedContent: EncryptedMessage;
  messageType: 'text' | 'image' | 'voice' | 'file';
  timestamp: Date;
  sessionId: string;
}

export interface E2EDecryptedMessage {
  content: string;
  messageType: 'text' | 'image' | 'voice' | 'file';
  metadata?: Record<string, any>;
}

/**
 * End-to-End Encryption Service
 * Provides high-level interface for E2E encrypted messaging
 */
export class E2EEncryptionService {
  private signalProtocol: SignalProtocolService;
  private keyExchange: KeyExchangeService;
  private messageCounter: Map<string, number> = new Map();

  constructor() {
    this.signalProtocol = new SignalProtocolService();
    this.keyExchange = new KeyExchangeService();
  }

  /**
   * Establishes secure channel between two users
   */
  async establishSecureChannel(userId1: string, userId2: string): Promise<SecureChannel> {
    // Check if channel already exists
    let channel = await this.keyExchange.getSecureChannel(userId1, userId2);
    
    if (channel && channel.isActive) {
      return channel;
    }

    // Initiate key exchange
    const keyExchangeRequest = await this.keyExchange.initiateKeyExchange(userId1, userId2);
    
    // In a real implementation, this would be sent to the other user
    // For now, we'll simulate the response
    const keyExchangeResponse = await this.keyExchange.respondToKeyExchange(
      keyExchangeRequest,
      userId2
    );

    // Complete the key exchange
    channel = await this.keyExchange.completeKeyExchange(keyExchangeResponse, userId1);

    return channel;
  }

  /**
   * Encrypts a message for E2E transmission
   */
  async encryptMessage(
    chatId: string,
    senderId: string,
    recipientId: string,
    content: string,
    messageType: 'text' | 'image' | 'voice' | 'file' = 'text',
    metadata?: Record<string, any>
  ): Promise<E2EEncryptedMessage> {
    // Get or establish secure channel
    const channel = await this.establishSecureChannel(senderId, recipientId);
    
    // Get message number for this session
    const messageNumber = this.getNextMessageNumber(channel.sessionId);

    // Prepare message content with metadata
    const messageContent = JSON.stringify({
      content,
      messageType,
      metadata: metadata || {},
      timestamp: new Date().toISOString()
    });

    // Encrypt the message
    const { encryptedMessage, updatedSession } = await this.signalProtocol.encryptMessage(
      messageContent,
      channel.sessionState,
      messageNumber
    );

    // Update session state
    await this.keyExchange.updateSessionState(channel.sessionId, updatedSession);

    // Create E2E encrypted message
    const e2eMessage: E2EEncryptedMessage = {
      id: this.generateMessageId(),
      chatId,
      senderId,
      recipientId,
      encryptedContent: encryptedMessage,
      messageType,
      timestamp: new Date(),
      sessionId: channel.sessionId
    };

    return e2eMessage;
  }

  /**
   * Decrypts an E2E encrypted message
   */
  async decryptMessage(encryptedMessage: E2EEncryptedMessage): Promise<E2EDecryptedMessage> {
    // Get secure channel
    const channel = await this.keyExchange.getSecureChannelById(encryptedMessage.sessionId);
    
    if (!channel) {
      throw new Error('Secure channel not found for message decryption');
    }

    // Decrypt the message
    const { message, updatedSession } = await this.signalProtocol.decryptMessage(
      encryptedMessage.encryptedContent,
      channel.sessionState
    );

    // Update session state
    await this.keyExchange.updateSessionState(encryptedMessage.sessionId, updatedSession);

    // Parse the decrypted content
    const parsedContent = JSON.parse(message);

    return {
      content: parsedContent.content,
      messageType: parsedContent.messageType,
      metadata: parsedContent.metadata
    };
  }

  /**
   * Encrypts file content for secure transmission
   */
  async encryptFile(
    chatId: string,
    senderId: string,
    recipientId: string,
    fileBuffer: Buffer,
    filename: string,
    mimeType: string
  ): Promise<E2EEncryptedMessage> {
    // Convert file to base64 for encryption
    const fileContent = fileBuffer.toString('base64');
    
    const metadata = {
      filename,
      mimeType,
      size: fileBuffer.length,
      isFile: true
    };

    return await this.encryptMessage(
      chatId,
      senderId,
      recipientId,
      fileContent,
      'file',
      metadata
    );
  }

  /**
   * Decrypts file content
   */
  async decryptFile(encryptedMessage: E2EEncryptedMessage): Promise<{
    fileBuffer: Buffer;
    filename: string;
    mimeType: string;
  }> {
    const decryptedMessage = await this.decryptMessage(encryptedMessage);
    
    if (decryptedMessage.messageType !== 'file' || !decryptedMessage.metadata?.isFile) {
      throw new Error('Message is not an encrypted file');
    }

    const fileBuffer = Buffer.from(decryptedMessage.content, 'base64');
    
    return {
      fileBuffer,
      filename: decryptedMessage.metadata.filename,
      mimeType: decryptedMessage.metadata.mimeType
    };
  }

  /**
   * Rotates encryption keys for forward secrecy
   */
  async rotateKeys(sessionId: string): Promise<void> {
    await this.keyExchange.rotateSessionKeys(sessionId);
  }

  /**
   * Verifies message integrity and authenticity
   */
  async verifyMessage(encryptedMessage: E2EEncryptedMessage): Promise<boolean> {
    try {
      // Attempt to decrypt the message
      await this.decryptMessage(encryptedMessage);
      return true;
    } catch (error) {
      console.error('Message verification failed:', error);
      return false;
    }
  }

  /**
   * Gets encryption status for a chat
   */
  async getChatEncryptionStatus(chatId: string, userId1: string, userId2: string): Promise<{
    isEncrypted: boolean;
    sessionId?: string;
    keyRotationDate?: Date;
    securityLevel: 'none' | 'basic' | 'e2e';
  }> {
    const channel = await this.keyExchange.getSecureChannel(userId1, userId2);
    
    if (!channel || !channel.isActive) {
      return {
        isEncrypted: false,
        securityLevel: 'none'
      };
    }

    return {
      isEncrypted: true,
      sessionId: channel.sessionId,
      keyRotationDate: channel.lastUsed,
      securityLevel: 'e2e'
    };
  }

  /**
   * Deactivates encryption for a chat
   */
  async deactivateEncryption(sessionId: string): Promise<void> {
    await this.keyExchange.deactivateSecureChannel(sessionId);
    this.messageCounter.delete(sessionId);
  }

  /**
   * Gets next message number for a session
   */
  private getNextMessageNumber(sessionId: string): number {
    const current = this.messageCounter.get(sessionId) || 0;
    const next = current + 1;
    this.messageCounter.set(sessionId, next);
    return next;
  }

  /**
   * Generates unique message ID
   */
  private generateMessageId(): string {
    return `e2e_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Cleanup expired sessions and keys
   */
  async cleanup(): Promise<void> {
    await this.keyExchange.cleanupExpiredSessions();
    
    // Clear message counters for inactive sessions
    const expiredCounters: string[] = [];
    for (const sessionId of this.messageCounter.keys()) {
      const channel = await this.keyExchange.getSecureChannelById(sessionId);
      if (!channel || !channel.isActive) {
        expiredCounters.push(sessionId);
      }
    }
    
    expiredCounters.forEach(sessionId => {
      this.messageCounter.delete(sessionId);
    });
  }

  /**
   * Gets service statistics
   */
  getStats(): {
    activeSessions: number;
    totalMessages: number;
    averageMessageSize: number;
  } {
    return {
      activeSessions: this.messageCounter.size,
      totalMessages: Array.from(this.messageCounter.values()).reduce((sum, count) => sum + count, 0),
      averageMessageSize: 0 // Would need to track this separately
    };
  }
}

// Singleton instance
export const e2eEncryptionService = new E2EEncryptionService();
export default e2eEncryptionService;