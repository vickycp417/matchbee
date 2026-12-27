import crypto from 'crypto';
import { promisify } from 'util';

export interface EncryptedResponse {
  data: string;
  keyId: string;
  timestamp: number;
  signature: string;
  nonce: string;
}

export interface EncryptionKey {
  keyId: string;
  key: Buffer;
  createdAt: Date;
  expiresAt: Date;
  status: 'active' | 'rotating' | 'expired';
}

export interface ApiEncryptionConfig {
  algorithm: string;
  keySize: number;
  rotationInterval: number;
  maxKeys: number;
}

export class ApiEncryptionService {
  private keys: Map<string, EncryptionKey> = new Map();
  private activeKeyId: string | null = null;
  private config: ApiEncryptionConfig;

  constructor(config?: Partial<ApiEncryptionConfig>) {
    this.config = {
      algorithm: 'aes-256-gcm',
      keySize: 32,
      rotationInterval: 24 * 60 * 60 * 1000, // 24 hours
      maxKeys: 5,
      ...config
    };
    
    // Initialize with first key
    this.generateNewKey();
  }

  /**
   * Encrypt response data using AES-256-GCM
   */
  async encryptResponse(data: any, keyId?: string): Promise<EncryptedResponse> {
    try {
      const useKeyId = keyId || this.getActiveKeyId();
      const key = this.keys.get(useKeyId);
      
      if (!key || key.status !== 'active') {
        throw new Error('Invalid or inactive encryption key');
      }

      const jsonData = JSON.stringify(data);
      const nonce = crypto.randomBytes(12); // 96-bit nonce for GCM
      
      const cipher = crypto.createCipher(this.config.algorithm, key.key) as crypto.CipherGCM;
      cipher.setAAD(Buffer.from(useKeyId)); // Additional authenticated data
      
      let encrypted = cipher.update(jsonData, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const authTag = cipher.getAuthTag();
      const encryptedData = encrypted + ':' + authTag.toString('hex');
      
      // Create signature for integrity
      const signature = this.createSignature(encryptedData, useKeyId, nonce);
      
      return {
        data: encryptedData,
        keyId: useKeyId,
        timestamp: Date.now(),
        signature,
        nonce: nonce.toString('hex')
      };
    } catch (error) {
      throw new Error(`Encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Decrypt request data using AES-256-GCM
   */
  async decryptRequest(encryptedData: string, keyId: string, nonce: string, signature?: string): Promise<any> {
    try {
      const key = this.keys.get(keyId);
      
      if (!key) {
        throw new Error('Encryption key not found');
      }

      // Verify signature if provided
      if (signature) {
        const expectedSignature = this.createSignature(encryptedData, keyId, Buffer.from(nonce, 'hex'));
        if (signature !== expectedSignature) {
          throw new Error('Invalid signature - data may be tampered');
        }
      }

      const [ciphertext, authTagHex] = encryptedData.split(':');
      if (!ciphertext || !authTagHex) {
        throw new Error('Invalid encrypted data format');
      }

      const authTag = Buffer.from(authTagHex, 'hex');
      const nonceBuffer = Buffer.from(nonce, 'hex');
      
      const decipher = crypto.createDecipher(this.config.algorithm, key.key) as crypto.DecipherGCM;
      decipher.setAAD(Buffer.from(keyId));
      decipher.setAuthTag(authTag);
      
      let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return JSON.parse(decrypted);
    } catch (error) {
      throw new Error(`Decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate new encryption key
   */
  generateNewKey(): string {
    const keyId = crypto.randomUUID();
    const key = crypto.randomBytes(this.config.keySize);
    const now = new Date();
    
    const encryptionKey: EncryptionKey = {
      keyId,
      key,
      createdAt: now,
      expiresAt: new Date(now.getTime() + this.config.rotationInterval),
      status: 'active'
    };
    
    // Mark previous active key as rotating
    if (this.activeKeyId) {
      const currentKey = this.keys.get(this.activeKeyId);
      if (currentKey) {
        currentKey.status = 'rotating';
      }
    }
    
    this.keys.set(keyId, encryptionKey);
    this.activeKeyId = keyId;
    
    // Clean up old keys
    this.cleanupOldKeys();
    
    return keyId;
  }

  /**
   * Rotate encryption keys
   */
  async rotateKeys(): Promise<void> {
    const newKeyId = this.generateNewKey();
    
    // Schedule cleanup of old keys after rotation period
    setTimeout(() => {
      this.cleanupExpiredKeys();
    }, this.config.rotationInterval);
    
    console.log(`API encryption key rotated. New key ID: ${newKeyId}`);
  }

  /**
   * Get active key ID
   */
  getActiveKeyId(): string {
    if (!this.activeKeyId) {
      throw new Error('No active encryption key available');
    }
    return this.activeKeyId;
  }

  /**
   * Get all available key IDs
   */
  getAvailableKeyIds(): string[] {
    return Array.from(this.keys.keys());
  }

  /**
   * Check if key exists and is valid
   */
  isValidKey(keyId: string): boolean {
    const key = this.keys.get(keyId);
    return key !== undefined && (key.status === 'active' || key.status === 'rotating');
  }

  /**
   * Create HMAC signature for data integrity
   */
  private createSignature(data: string, keyId: string, nonce: Buffer): string {
    const key = this.keys.get(keyId);
    if (!key) {
      throw new Error('Key not found for signature creation');
    }
    
    const hmac = crypto.createHmac('sha256', key.key);
    hmac.update(data);
    hmac.update(keyId);
    hmac.update(nonce);
    
    return hmac.digest('hex');
  }

  /**
   * Clean up old keys beyond max limit
   */
  private cleanupOldKeys(): void {
    const keyEntries = Array.from(this.keys.entries())
      .sort(([, a], [, b]) => b.createdAt.getTime() - a.createdAt.getTime());
    
    if (keyEntries.length > this.config.maxKeys) {
      const keysToRemove = keyEntries.slice(this.config.maxKeys);
      keysToRemove.forEach(([keyId]) => {
        this.keys.delete(keyId);
      });
    }
  }

  /**
   * Clean up expired keys
   */
  private cleanupExpiredKeys(): void {
    const now = new Date();
    const expiredKeys = Array.from(this.keys.entries())
      .filter(([, key]) => key.expiresAt < now && key.status === 'expired');
    
    expiredKeys.forEach(([keyId]) => {
      this.keys.delete(keyId);
    });
  }

  /**
   * Start automatic key rotation
   */
  startKeyRotation(): void {
    setInterval(() => {
      this.rotateKeys().catch(error => {
        console.error('Key rotation failed:', error);
      });
    }, this.config.rotationInterval);
  }

  /**
   * Get encryption statistics
   */
  getStats(): {
    totalKeys: number;
    activeKeys: number;
    rotatingKeys: number;
    expiredKeys: number;
    activeKeyId: string | null;
  } {
    const keys = Array.from(this.keys.values());
    
    return {
      totalKeys: keys.length,
      activeKeys: keys.filter(k => k.status === 'active').length,
      rotatingKeys: keys.filter(k => k.status === 'rotating').length,
      expiredKeys: keys.filter(k => k.status === 'expired').length,
      activeKeyId: this.activeKeyId
    };
  }
}

// Singleton instance
export const apiEncryptionService = new ApiEncryptionService();