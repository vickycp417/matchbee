import crypto from 'crypto';
import { KeyManagementService } from '../keyManagement';

export interface EncryptedField {
  data: string;
  keyId: string;
  iv: string;
  tag: string;
}

export interface FieldEncryptionOptions {
  keyId?: string;
  algorithm?: string;
}

/**
 * Military-grade field-level encryption service using AES-256-GCM
 * Provides secure encryption/decryption for sensitive database fields
 */
export class FieldEncryptionService {
  private keyManager: KeyManagementService;
  private readonly algorithm = 'aes-256-gcm';
  private readonly ivLength = 12; // 96 bits for GCM
  private readonly tagLength = 16; // 128 bits

  constructor() {
    this.keyManager = new KeyManagementService();
  }

  /**
   * Encrypts a field value using AES-256-GCM
   */
  async encryptField(value: any, options: FieldEncryptionOptions = {}): Promise<EncryptedField> {
    if (value === null || value === undefined) {
      throw new Error('Cannot encrypt null or undefined value');
    }

    const keyId = options.keyId || await this.keyManager.getActiveKeyId();
    const key = await this.keyManager.getKey(keyId);
    
    // Convert value to string for encryption
    const plaintext = typeof value === 'string' ? value : JSON.stringify(value);
    
    // Generate random IV for each encryption
    const iv = crypto.randomBytes(this.ivLength);
    
    // Create cipher with key and IV
    const cipher = (crypto as any).createCipherGCM(this.algorithm, key, iv);
    
    // Encrypt the data
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // Get the authentication tag
    const tag = cipher.getAuthTag();
    
    return {
      data: encrypted,
      keyId,
      iv: iv.toString('hex'),
      tag: tag.toString('hex')
    };
  }

  /**
   * Decrypts a field value using AES-256-GCM
   */
  async decryptField(encryptedField: EncryptedField): Promise<any> {
    if (!encryptedField || !encryptedField.data) {
      throw new Error('Invalid encrypted field data');
    }

    const key = await this.keyManager.getKey(encryptedField.keyId);
    const iv = Buffer.from(encryptedField.iv, 'hex');
    const tag = Buffer.from(encryptedField.tag, 'hex');
    
    // Create decipher with key and IV
    const decipher = (crypto as any).createDecipherGCM(this.algorithm, key, iv);
    decipher.setAuthTag(tag);
    
    // Decrypt the data
    let decrypted = decipher.update(encryptedField.data, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    // Try to parse as JSON, fallback to string
    try {
      return JSON.parse(decrypted);
    } catch {
      return decrypted;
    }
  }

  /**
   * Encrypts multiple fields in an object
   */
  async encryptFields(data: Record<string, any>, fieldsToEncrypt: string[]): Promise<Record<string, any>> {
    const result = { ...data };
    
    for (const field of fieldsToEncrypt) {
      if (data[field] !== undefined && data[field] !== null) {
        result[`${field}_encrypted`] = await this.encryptField(data[field]);
        delete result[field]; // Remove plaintext field
      }
    }
    
    return result;
  }

  /**
   * Decrypts multiple fields in an object
   */
  async decryptFields(data: Record<string, any>, fieldsToDecrypt: string[]): Promise<Record<string, any>> {
    const result = { ...data };
    
    for (const field of fieldsToDecrypt) {
      const encryptedField = data[`${field}_encrypted`];
      if (encryptedField) {
        result[field] = await this.decryptField(encryptedField);
        delete result[`${field}_encrypted`]; // Remove encrypted field
      }
    }
    
    return result;
  }

  /**
   * Checks if a field is encrypted
   */
  isFieldEncrypted(data: Record<string, any>, fieldName: string): boolean {
    return !!data[`${fieldName}_encrypted`];
  }

  /**
   * Re-encrypts a field with a new key (for key rotation)
   */
  async reencryptField(encryptedField: EncryptedField, newKeyId: string): Promise<EncryptedField> {
    // First decrypt with old key
    const plaintext = await this.decryptField(encryptedField);
    
    // Then encrypt with new key
    return await this.encryptField(plaintext, { keyId: newKeyId });
  }

  /**
   * Validates encrypted field integrity
   */
  async validateFieldIntegrity(encryptedField: EncryptedField): Promise<boolean> {
    try {
      await this.decryptField(encryptedField);
      return true;
    } catch {
      return false;
    }
  }
}

export default FieldEncryptionService;