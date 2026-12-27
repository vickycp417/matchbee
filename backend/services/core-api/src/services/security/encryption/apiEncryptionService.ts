/**
 * API Encryption Service
 * Handles encryption/decryption of API requests and responses using AES-256-GCM
 */

import crypto from 'crypto';

export interface EncryptedResponse {
  encryptedData: string;
  iv: string;
  tag: string;
}

export interface EncryptedPayload {
  encrypted: boolean;
  data: string;
  iv: string;
  tag: string;
}

export class APIEncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  
  /**
   * Get encryption key from environment or use default for development
   */
  private getEncryptionKey(): Buffer {
    const key = process.env.FRONTEND_ENCRYPTION_KEY || process.env.ENCRYPTION_KEY || process.env.API_ENCRYPTION_KEY;
    
    if (!key) {
      console.warn('[Encryption] No encryption key found in environment, using default key for development');
      // Default key matching the documentation example for development
      return Buffer.from('MySecretKey123456789012345678901', 'utf-8');
    }
    
    // Ensure key is exactly 32 bytes for AES-256
    // Pad or truncate as needed
    const keyString = key.padEnd(32, '0').slice(0, 32);
    return Buffer.from(keyString, 'utf-8');
  }

  /**
   * Encrypt data for response
   */
  encryptData(data: any, key?: string): EncryptedResponse {
    try {
      const encryptionKey = key ? Buffer.from(key, 'utf-8') : this.getEncryptionKey();
      const iv = crypto.randomBytes(12); // 96-bit IV for GCM
      
      const cipher = crypto.createCipheriv(this.algorithm, encryptionKey, iv);
      
      const plaintext = JSON.stringify(data);
      let encrypted = cipher.update(plaintext, 'utf8', 'base64');
      encrypted += cipher.final('base64');
      
      const tag = cipher.getAuthTag();
      
      return {
        encryptedData: encrypted,
        iv: iv.toString('base64'),
        tag: tag.toString('base64')
      };
    } catch (error) {
      console.error('[Encryption] Encryption error:', error);
      throw new Error('Failed to encrypt data');
    }
  }

  /**
   * Decrypt data from request
   */
  decryptData(encryptedData: string, iv: string, tag: string, key?: string): any {
    try {
      console.log('[Encryption] Decrypting data...');
      console.log('[Encryption] IV length:', iv?.length);
      console.log('[Encryption] Tag length:', tag?.length);
      console.log('[Encryption] Data length:', encryptedData?.length);
      
      const encryptionKey = key ? Buffer.from(key, 'utf-8') : this.getEncryptionKey();
      const ivBuffer = Buffer.from(iv, 'base64');
      const tagBuffer = Buffer.from(tag, 'base64');
      
      const decipher = crypto.createDecipheriv(this.algorithm, encryptionKey, ivBuffer);
      decipher.setAuthTag(tagBuffer);
      
      let decrypted = decipher.update(encryptedData, 'base64', 'utf8');
      decrypted += decipher.final('utf8');
      
      const result = JSON.parse(decrypted);
      console.log('[Encryption] Decryption successful');
      return result;
    } catch (error: any) {
      console.error('[Encryption] Decryption error:', error.message);
      console.error('[Encryption] Error details:', error);
      throw new Error(`Failed to decrypt data: ${error.message}`);
    }
  }

  /**
   * Decrypt an encrypted request payload
   */
  decryptPayload(payload: EncryptedPayload, key?: string): any {
    if (!payload.encrypted || !payload.data || !payload.iv || !payload.tag) {
      throw new Error('Invalid encrypted payload format');
    }
    
    return this.decryptData(payload.data, payload.iv, payload.tag, key);
  }
}

export const apiEncryptionService = new APIEncryptionService();
