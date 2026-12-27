import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export interface KeyMetadata {
  keyId: string;
  algorithm: string;
  keySize: number;
  createdAt: Date;
  expiresAt: Date;
  status: 'active' | 'rotating' | 'expired' | 'revoked';
  usage: 'api' | 'data' | 'message' | 'file';
  version: number;
}

export interface KeyBackup {
  keyId: string;
  encryptedKey: string;
  metadata: KeyMetadata;
  checksum: string;
  backupDate: Date;
}

export interface KeyRotationPolicy {
  rotationInterval: number; // milliseconds
  maxActiveKeys: number;
  gracePeriod: number; // milliseconds
  autoRotate: boolean;
  backupEnabled: boolean;
}

export class KeyManagementService {
  private keyStore: Map<string, Buffer> = new Map();
  private keyMetadata: Map<string, KeyMetadata> = new Map();
  private rotationPolicy: KeyRotationPolicy;
  private backupPath: string;
  private masterKey: Buffer;

  constructor(
    rotationPolicy?: Partial<KeyRotationPolicy>,
    backupPath: string = './keys/backup'
  ) {
    this.rotationPolicy = {
      rotationInterval: 24 * 60 * 60 * 1000, // 24 hours
      maxActiveKeys: 3,
      gracePeriod: 2 * 60 * 60 * 1000, // 2 hours
      autoRotate: true,
      backupEnabled: true,
      ...rotationPolicy
    };
    
    this.backupPath = backupPath;
    this.masterKey = this.generateMasterKey();
    
    if (this.rotationPolicy.autoRotate) {
      this.startAutoRotation();
    }
  }

  /**
   * Generate a new encryption key
   */
  async generateKey(
    usage: 'api' | 'data' | 'message' | 'file' = 'api',
    algorithm: string = 'aes-256-gcm',
    keySize: number = 32
  ): Promise<string> {
    const keyId = crypto.randomUUID();
    const key = crypto.randomBytes(keySize);
    const now = new Date();

    const metadata: KeyMetadata = {
      keyId,
      algorithm,
      keySize,
      createdAt: now,
      expiresAt: new Date(now.getTime() + this.rotationPolicy.rotationInterval),
      status: 'active',
      usage,
      version: 1
    };

    // Store key and metadata
    this.keyStore.set(keyId, key);
    this.keyMetadata.set(keyId, metadata);

    // Backup key if enabled
    if (this.rotationPolicy.backupEnabled) {
      await this.backupKey(keyId);
    }

    // Clean up old keys
    await this.cleanupOldKeys(usage);

    console.log(`Generated new ${usage} key: ${keyId}`);
    return keyId;
  }

  /**
   * Get key by ID
   */
  getKey(keyId: string): Buffer | null {
    return this.keyStore.get(keyId) || null;
  }

  /**
   * Get key metadata
   */
  getKeyMetadata(keyId: string): KeyMetadata | null {
    return this.keyMetadata.get(keyId) || null;
  }

  /**
   * Check if key is valid and active
   */
  isKeyValid(keyId: string): boolean {
    const metadata = this.keyMetadata.get(keyId);
    if (!metadata) return false;

    const now = new Date();
    return (
      (metadata.status === 'active' || metadata.status === 'rotating') &&
      metadata.expiresAt > now
    );
  }

  /**
   * Rotate key
   */
  async rotateKey(keyId: string): Promise<string> {
    const metadata = this.keyMetadata.get(keyId);
    if (!metadata) {
      throw new Error('Key not found');
    }

    // Mark current key as rotating
    metadata.status = 'rotating';

    // Generate new key with same usage
    const newKeyId = await this.generateKey(
      metadata.usage,
      metadata.algorithm,
      metadata.keySize
    );

    // Schedule old key expiration after grace period
    setTimeout(() => {
      this.expireKey(keyId);
    }, this.rotationPolicy.gracePeriod);

    console.log(`Rotated key ${keyId} -> ${newKeyId}`);
    return newKeyId;
  }

  /**
   * Expire a key
   */
  expireKey(keyId: string): void {
    const metadata = this.keyMetadata.get(keyId);
    if (metadata) {
      metadata.status = 'expired';
      console.log(`Expired key: ${keyId}`);
    }
  }

  /**
   * Revoke a key immediately
   */
  revokeKey(keyId: string): void {
    const metadata = this.keyMetadata.get(keyId);
    if (metadata) {
      metadata.status = 'revoked';
      // Remove from active store but keep metadata for audit
      this.keyStore.delete(keyId);
      console.log(`Revoked key: ${keyId}`);
    }
  }

  /**
   * Get active keys for a specific usage
   */
  getActiveKeys(usage?: 'api' | 'data' | 'message' | 'file'): KeyMetadata[] {
    return Array.from(this.keyMetadata.values())
      .filter(metadata => 
        metadata.status === 'active' &&
        (!usage || metadata.usage === usage)
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * Get the most recent active key for usage
   */
  getLatestActiveKey(usage: 'api' | 'data' | 'message' | 'file' = 'api'): string | null {
    const activeKeys = this.getActiveKeys(usage);
    return activeKeys.length > 0 ? activeKeys[0].keyId : null;
  }

  /**
   * Backup key to encrypted storage
   */
  private async backupKey(keyId: string): Promise<void> {
    try {
      const key = this.keyStore.get(keyId);
      const metadata = this.keyMetadata.get(keyId);
      
      if (!key || !metadata) {
        throw new Error('Key or metadata not found');
      }

      // Encrypt key with master key
      const cipher = crypto.createCipher('aes-256-gcm', this.masterKey);
      let encryptedKey: string = cipher.update(key).toString('hex');
      encryptedKey += cipher.final('hex');
      const authTag = cipher.getAuthTag();

      // Create checksum
      const checksum = crypto
        .createHash('sha256')
        .update(key)
        .update(JSON.stringify(metadata))
        .digest('hex');

      const backup: KeyBackup = {
        keyId,
        encryptedKey: encryptedKey + ':' + authTag.toString('hex'),
        metadata,
        checksum,
        backupDate: new Date()
      };

      // Ensure backup directory exists
      await fs.mkdir(this.backupPath, { recursive: true });

      // Write backup file
      const backupFile = path.join(this.backupPath, `${keyId}.backup`);
      await fs.writeFile(backupFile, JSON.stringify(backup, null, 2));

      console.log(`Backed up key: ${keyId}`);
    } catch (error) {
      console.error(`Failed to backup key ${keyId}:`, error);
    }
  }

  /**
   * Restore key from backup
   */
  async restoreKey(keyId: string): Promise<boolean> {
    try {
      const backupFile = path.join(this.backupPath, `${keyId}.backup`);
      const backupData = await fs.readFile(backupFile, 'utf8');
      const backup: KeyBackup = JSON.parse(backupData);

      // Decrypt key
      const [encryptedKey, authTagHex] = backup.encryptedKey.split(':');
      const authTag = Buffer.from(authTagHex, 'hex');
      
      const decipher = crypto.createDecipher('aes-256-gcm', this.masterKey);
      decipher.setAuthTag(authTag);
      
      let key = decipher.update(encryptedKey, 'hex');
      key = Buffer.concat([key, decipher.final()]);

      // Verify checksum
      const checksum = crypto
        .createHash('sha256')
        .update(key)
        .update(JSON.stringify(backup.metadata))
        .digest('hex');

      if (checksum !== backup.checksum) {
        throw new Error('Backup integrity check failed');
      }

      // Restore key and metadata
      this.keyStore.set(keyId, key);
      this.keyMetadata.set(keyId, backup.metadata);

      console.log(`Restored key: ${keyId}`);
      return true;
    } catch (error) {
      console.error(`Failed to restore key ${keyId}:`, error);
      return false;
    }
  }

  /**
   * Clean up old keys beyond policy limits
   */
  private async cleanupOldKeys(usage: 'api' | 'data' | 'message' | 'file'): Promise<void> {
    const activeKeys = this.getActiveKeys(usage);
    
    if (activeKeys.length > this.rotationPolicy.maxActiveKeys) {
      const keysToExpire = activeKeys.slice(this.rotationPolicy.maxActiveKeys);
      
      for (const metadata of keysToExpire) {
        this.expireKey(metadata.keyId);
      }
    }

    // Remove expired keys older than grace period
    const now = new Date();
    const expiredKeys = Array.from(this.keyMetadata.values())
      .filter(metadata => 
        metadata.status === 'expired' &&
        (now.getTime() - metadata.expiresAt.getTime()) > this.rotationPolicy.gracePeriod
      );

    for (const metadata of expiredKeys) {
      this.keyStore.delete(metadata.keyId);
      this.keyMetadata.delete(metadata.keyId);
      console.log(`Cleaned up expired key: ${metadata.keyId}`);
    }
  }

  /**
   * Start automatic key rotation
   */
  private startAutoRotation(): void {
    setInterval(async () => {
      try {
        const activeKeys = this.getActiveKeys();
        const now = new Date();

        for (const metadata of activeKeys) {
          const timeUntilExpiry = metadata.expiresAt.getTime() - now.getTime();
          
          // Rotate if key expires within grace period
          if (timeUntilExpiry <= this.rotationPolicy.gracePeriod) {
            await this.rotateKey(metadata.keyId);
          }
        }
      } catch (error) {
        console.error('Auto rotation failed:', error);
      }
    }, this.rotationPolicy.rotationInterval / 4); // Check 4 times per rotation interval
  }

  /**
   * Generate master key for backup encryption
   */
  private generateMasterKey(): Buffer {
    // In production, this should be loaded from secure key management service
    const masterKeyEnv = process.env.MASTER_ENCRYPTION_KEY;
    
    if (masterKeyEnv) {
      return Buffer.from(masterKeyEnv, 'hex');
    }

    // Generate new master key (should be persisted securely)
    const masterKey = crypto.randomBytes(32);
    console.warn('Generated new master key. In production, store this securely:', masterKey.toString('hex'));
    
    return masterKey;
  }

  /**
   * Get key management statistics
   */
  getStats(): {
    totalKeys: number;
    activeKeys: number;
    rotatingKeys: number;
    expiredKeys: number;
    revokedKeys: number;
    keysByUsage: Record<string, number>;
  } {
    const allMetadata = Array.from(this.keyMetadata.values());
    
    const keysByUsage = allMetadata.reduce((acc, metadata) => {
      acc[metadata.usage] = (acc[metadata.usage] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalKeys: allMetadata.length,
      activeKeys: allMetadata.filter(m => m.status === 'active').length,
      rotatingKeys: allMetadata.filter(m => m.status === 'rotating').length,
      expiredKeys: allMetadata.filter(m => m.status === 'expired').length,
      revokedKeys: allMetadata.filter(m => m.status === 'revoked').length,
      keysByUsage
    };
  }

  /**
   * Export key metadata for audit
   */
  exportAuditLog(): KeyMetadata[] {
    return Array.from(this.keyMetadata.values())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}

// Singleton instance
export const keyManagementService = new KeyManagementService();