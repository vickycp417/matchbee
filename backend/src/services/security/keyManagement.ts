import crypto from 'crypto';
import mongoose from 'mongoose';

export interface EncryptionKey {
  keyId: string;
  keyData: string; // Base64 encoded key
  algorithm: string;
  createdAt: Date;
  expiresAt: Date;
  status: 'active' | 'rotating' | 'expired';
  usage: 'data' | 'message' | 'file';
}

// MongoDB schema for encryption keys
const encryptionKeySchema = new mongoose.Schema({
  keyId: { type: String, required: true, unique: true },
  keyData: { type: String, required: true }, // Encrypted key data
  algorithm: { type: String, required: true, default: 'aes-256-gcm' },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  status: { 
    type: String, 
    enum: ['active', 'rotating', 'expired'], 
    default: 'active' 
  },
  usage: { 
    type: String, 
    enum: ['data', 'message', 'file'], 
    default: 'data' 
  }
}, { timestamps: true });

const EncryptionKeyModel = mongoose.model<EncryptionKey & mongoose.Document>('EncryptionKey', encryptionKeySchema);

/**
 * Secure key management service for encryption operations
 * Handles key generation, rotation, and secure storage
 */
export class KeyManagementService {
  private readonly keyLength = 32; // 256 bits for AES-256
  private readonly keyRotationDays = 90; // Rotate keys every 90 days
  private masterKey!: Buffer;
  private keyCache = new Map<string, Buffer>();

  constructor() {
    // Initialize master key from environment or generate new one
    this.initializeMasterKey();
  }

  /**
   * Initialize master key for encrypting stored keys
   */
  private initializeMasterKey(): void {
    const masterKeyEnv = process.env.MASTER_ENCRYPTION_KEY;
    
    if (masterKeyEnv) {
      this.masterKey = Buffer.from(masterKeyEnv, 'base64');
    } else {
      // Generate new master key (should be stored securely in production)
      this.masterKey = crypto.randomBytes(32);
      console.warn('Generated new master key. Store this securely:', this.masterKey.toString('base64'));
    }
  }

  /**
   * Generate a new encryption key
   */
  async generateKey(usage: 'data' | 'message' | 'file' = 'data'): Promise<string> {
    const keyId = this.generateKeyId();
    const keyData = crypto.randomBytes(this.keyLength);
    
    // Encrypt the key data with master key
    const encryptedKeyData = this.encryptKeyData(keyData);
    
    // Calculate expiration date
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.keyRotationDays);
    
    // Store in database
    const encryptionKey = new EncryptionKeyModel({
      keyId,
      keyData: encryptedKeyData,
      algorithm: 'aes-256-gcm',
      expiresAt,
      status: 'active',
      usage
    });
    
    await encryptionKey.save();
    
    // Cache the decrypted key
    this.keyCache.set(keyId, keyData);
    
    return keyId;
  }

  /**
   * Get encryption key by ID
   */
  async getKey(keyId: string): Promise<Buffer> {
    // Check cache first
    if (this.keyCache.has(keyId)) {
      return this.keyCache.get(keyId)!;
    }
    
    // Fetch from database
    const encryptionKey = await EncryptionKeyModel.findOne({ keyId, status: { $ne: 'expired' } });
    
    if (!encryptionKey) {
      throw new Error(`Encryption key not found: ${keyId}`);
    }
    
    // Decrypt key data
    const keyData = this.decryptKeyData(encryptionKey.keyData);
    
    // Cache for future use
    this.keyCache.set(keyId, keyData);
    
    return keyData;
  }

  /**
   * Get the currently active key ID
   */
  async getActiveKeyId(usage: 'data' | 'message' | 'file' = 'data'): Promise<string> {
    const activeKey = await EncryptionKeyModel.findOne({ 
      status: 'active', 
      usage,
      expiresAt: { $gt: new Date() }
    }).sort({ createdAt: -1 });
    
    if (!activeKey) {
      // Generate new key if none exists
      return await this.generateKey(usage);
    }
    
    return activeKey.keyId;
  }

  /**
   * Rotate encryption keys
   */
  async rotateKeys(): Promise<void> {
    const keysToRotate = await EncryptionKeyModel.find({
      status: 'active',
      expiresAt: { $lt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) } // Expiring in 7 days
    });
    
    for (const key of keysToRotate) {
      // Mark old key as rotating
      key.status = 'rotating';
      await key.save();
      
      // Generate new key
      await this.generateKey(key.usage);
      
      // Schedule old key expiration
      setTimeout(async () => {
        key.status = 'expired';
        await key.save();
        this.keyCache.delete(key.keyId);
      }, 24 * 60 * 60 * 1000); // 24 hours grace period
    }
  }

  /**
   * Get all keys that need rotation
   */
  async getKeysForRotation(): Promise<EncryptionKey[]> {
    return await EncryptionKeyModel.find({
      status: 'active',
      expiresAt: { $lt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }
    });
  }

  /**
   * Cleanup expired keys
   */
  async cleanupExpiredKeys(): Promise<void> {
    const expiredKeys = await EncryptionKeyModel.find({
      status: 'expired',
      expiresAt: { $lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // 30 days old
    });
    
    for (const key of expiredKeys) {
      await EncryptionKeyModel.deleteOne({ _id: key._id });
      this.keyCache.delete(key.keyId);
    }
  }

  /**
   * Generate unique key ID
   */
  private generateKeyId(): string {
    const timestamp = Date.now().toString(36);
    const random = crypto.randomBytes(8).toString('hex');
    return `key_${timestamp}_${random}`;
  }

  /**
   * Encrypt key data with master key
   */
  private encryptKeyData(keyData: Buffer): string {
    const iv = crypto.randomBytes(12); // 96 bits for GCM
    const cipher = (crypto as any).createCipherGCM('aes-256-gcm', this.masterKey, iv);
    
    let encrypted = cipher.update(keyData);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    
    const tag = cipher.getAuthTag();
    
    // Combine IV, tag, and encrypted data
    const combined = Buffer.concat([iv, tag, encrypted]);
    
    return combined.toString('base64');
  }

  /**
   * Decrypt key data with master key
   */
  private decryptKeyData(encryptedData: string): Buffer {
    const combined = Buffer.from(encryptedData, 'base64');
    
    // Extract IV, tag, and encrypted data
    const iv = combined.subarray(0, 12);
    const tag = combined.subarray(12, 28);
    const encrypted = combined.subarray(28);
    
    const decipher = (crypto as any).createDecipherGCM('aes-256-gcm', this.masterKey, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encrypted);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    
    return decrypted;
  }

  /**
   * Initialize default keys if none exist
   */
  async initializeDefaultKeys(): Promise<void> {
    const existingKeys = await EncryptionKeyModel.countDocuments();
    
    if (existingKeys === 0) {
      console.log('Initializing default encryption keys...');
      
      // Generate keys for different usage types
      await this.generateKey('data');
      await this.generateKey('message');
      await this.generateKey('file');
      
      console.log('Default encryption keys initialized');
    }
  }

  /**
   * Get key statistics
   */
  async getKeyStatistics(): Promise<{
    total: number;
    active: number;
    rotating: number;
    expired: number;
    expiringIn7Days: number;
  }> {
    const [total, active, rotating, expired, expiringIn7Days] = await Promise.all([
      EncryptionKeyModel.countDocuments(),
      EncryptionKeyModel.countDocuments({ status: 'active' }),
      EncryptionKeyModel.countDocuments({ status: 'rotating' }),
      EncryptionKeyModel.countDocuments({ status: 'expired' }),
      EncryptionKeyModel.countDocuments({
        status: 'active',
        expiresAt: { $lt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }
      })
    ]);

    return {
      total,
      active,
      rotating,
      expired,
      expiringIn7Days
    };
  }
}

export default KeyManagementService;