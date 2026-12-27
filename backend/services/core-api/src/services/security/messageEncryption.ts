import crypto from 'crypto';

/**
 * Message Encryption Service
 * Provides field-level encryption/decryption for sensitive message data
 * Uses AES-256-GCM for authenticated encryption
 */

export interface EncryptedMessage {
  encryptedContent: string;
  iv: string;
  authTag: string;
  algorithm: string;
}

export class MessageEncryptionService {
  private static readonly ALGORITHM = 'aes-256-gcm';
  private static readonly IV_LENGTH = 16; // 128 bits
  private static readonly AUTH_TAG_LENGTH = 16; // 128 bits
  private static readonly ENCODING = 'hex';

  /**
   * Get or generate encryption key from environment
   * In production, this should be stored securely in a key management service
   */
  private static getEncryptionKey(): Buffer {
    const keyString = process.env.MESSAGE_ENCRYPTION_KEY;
    
    if (!keyString) {
      // Generate a default key if not provided (for development)
      // In production, this should fail and require explicit key configuration
      console.warn('⚠️ MESSAGE_ENCRYPTION_KEY not set. Using default key for development.');
      return Buffer.from('0'.repeat(64), 'hex'); // 256-bit key (all zeros for dev)
    }

    // Ensure key is exactly 32 bytes (256 bits)
    const buffer = Buffer.from(keyString, 'hex');
    if (buffer.length !== 32) {
      throw new Error(`MESSAGE_ENCRYPTION_KEY must be 64 hex characters (32 bytes), got ${buffer.length} bytes`);
    }
    return buffer;
  }

  /**
   * Encrypt message content
   * @param content - The plaintext message content to encrypt
   * @returns Encrypted message object with IV and auth tag
   */
  static encrypt(content: string): EncryptedMessage {
    try {
      const iv = crypto.randomBytes(this.IV_LENGTH);
      const cipher = crypto.createCipheriv(
        this.ALGORITHM,
        this.getEncryptionKey(),
        iv
      );

      let encrypted = cipher.update(content, 'utf8', this.ENCODING);
      encrypted += cipher.final(this.ENCODING);

      const authTag = cipher.getAuthTag();

      return {
        encryptedContent: encrypted,
        iv: iv.toString(this.ENCODING),
        authTag: authTag.toString(this.ENCODING),
        algorithm: this.ALGORITHM
      };
    } catch (error) {
      console.error('Error encrypting message:', error);
      throw new Error(`Failed to encrypt message: ${(error as any).message}`);
    }
  }

  /**
   * Decrypt message content
   * @param encrypted - The encrypted message object
   * @returns Decrypted plaintext content
   */
  static decrypt(encrypted: EncryptedMessage): string {
    try {
      const iv = Buffer.from(encrypted.iv, this.ENCODING);
      const authTag = Buffer.from(encrypted.authTag, this.ENCODING);

      const decipher = crypto.createDecipheriv(
        this.ALGORITHM,
        this.getEncryptionKey(),
        iv
      );

      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(
        encrypted.encryptedContent,
        this.ENCODING,
        'utf8'
      );
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      console.error('Error decrypting message:', error);
      throw new Error(`Failed to decrypt message: ${(error as any).message}`);
    }
  }

  /**
   * Encrypt object by encrypting the content field
   * Used for message objects with nested content
   */
  static encryptMessageObject(message: any): any {
    if (!message || !message.content) {
      return message;
    }

    return {
      ...message,
      content: this.encrypt(message.content)
    };
  }

  /**
   * Decrypt object by decrypting the content field
   * Used for message objects with nested encrypted content
   */
  static decryptMessageObject(message: any): any {
    if (!message || !message.content || typeof message.content !== 'object') {
      return message;
    }

    return {
      ...message,
      content: this.decrypt(message.content)
    };
  }

  /**
   * Encrypt an array of messages
   */
  static encryptMessages(messages: any[]): any[] {
    return messages.map(msg => this.encryptMessageObject(msg));
  }

  /**
   * Decrypt an array of messages
   */
  static decryptMessages(messages: any[]): any[] {
    return messages.map(msg => this.decryptMessageObject(msg));
  }

  /**
   * Hash a value (for non-sensitive metadata like message IDs)
   * Used for fields that need to be comparable but not revealed
   */
  static hash(value: string): string {
    return crypto
      .createHash('sha256')
      .update(value)
      .digest('hex');
  }

  /**
   * Generate a random encryption key for testing/setup
   */
  static generateKey(): string {
    return crypto.randomBytes(32).toString('hex');
  }
}

export default MessageEncryptionService;
