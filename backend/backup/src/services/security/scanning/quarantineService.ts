import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { logger } from '../../../utils/logger';
import { QuarantineRecord, QuarantineStatus } from '../../../types/security';

export interface QuarantineConfig {
  quarantineDir: string;
  maxQuarantineSize: number;
  retentionDays: number;
  encryptQuarantinedFiles: boolean;
}

export class QuarantineService {
  private config: QuarantineConfig;

  constructor(config?: Partial<QuarantineConfig>) {
    this.config = {
      quarantineDir: path.join(process.cwd(), 'quarantine'),
      maxQuarantineSize: 1024 * 1024 * 1024, // 1GB
      retentionDays: 30,
      encryptQuarantinedFiles: true,
      ...config
    };
  }

  /**
   * Initialize quarantine directory
   */
  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.config.quarantineDir, { recursive: true });
      logger.info('Quarantine service initialized', {
        quarantineDir: this.config.quarantineDir
      });
    } catch (error) {
      logger.error('Failed to initialize quarantine directory', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Quarantine a file
   */
  async quarantineFile(
    fileId: string,
    fileBuffer: Buffer,
    originalFilename: string,
    reason: string,
    metadata?: Record<string, any>
  ): Promise<QuarantineRecord> {
    const quarantineId = crypto.randomUUID();
    const timestamp = new Date();

    try {
      // Check quarantine size limits
      await this.enforceQuarantineLimits();

      // Create quarantine record
      const quarantineRecord: QuarantineRecord = {
        quarantineId,
        fileId,
        originalFilename,
        quarantinedAt: timestamp,
        reason,
        status: QuarantineStatus.QUARANTINED,
        metadata: {
          fileSize: fileBuffer.length,
          ...metadata
        }
      };

      // Store file in quarantine
      const quarantineFilename = `${quarantineId}.quar`;
      const quarantinePath = path.join(this.config.quarantineDir, quarantineFilename);

      let fileToStore = fileBuffer;
      if (this.config.encryptQuarantinedFiles) {
        fileToStore = await this.encryptFile(fileBuffer, quarantineId);
        quarantineRecord.encrypted = true;
      }

      await fs.writeFile(quarantinePath, fileToStore);

      // Store metadata
      const metadataPath = path.join(this.config.quarantineDir, `${quarantineId}.meta`);
      await fs.writeFile(metadataPath, JSON.stringify(quarantineRecord, null, 2));

      logger.warn('File quarantined', {
        quarantineId,
        fileId,
        originalFilename,
        reason,
        fileSize: fileBuffer.length
      });

      return quarantineRecord;

    } catch (error) {
      logger.error('Failed to quarantine file', {
        fileId,
        originalFilename,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Retrieve quarantined file
   */
  async retrieveQuarantinedFile(quarantineId: string): Promise<{
    record: QuarantineRecord;
    fileBuffer: Buffer;
  }> {
    try {
      // Load metadata
      const metadataPath = path.join(this.config.quarantineDir, `${quarantineId}.meta`);
      const metadataContent = await fs.readFile(metadataPath, 'utf8');
      const record: QuarantineRecord = JSON.parse(metadataContent);

      // Load file
      const quarantineFilename = `${quarantineId}.quar`;
      const quarantinePath = path.join(this.config.quarantineDir, quarantineFilename);
      let fileBuffer = await fs.readFile(quarantinePath);

      // Decrypt if necessary
      if (record.encrypted) {
        fileBuffer = await this.decryptFile(fileBuffer, quarantineId);
      }

      logger.info('Quarantined file retrieved', {
        quarantineId,
        fileId: record.fileId
      });

      return { record, fileBuffer };

    } catch (error) {
      logger.error('Failed to retrieve quarantined file', {
        quarantineId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Release file from quarantine
   */
  async releaseFromQuarantine(quarantineId: string, releasedBy: string): Promise<void> {
    try {
      // Update metadata
      const metadataPath = path.join(this.config.quarantineDir, `${quarantineId}.meta`);
      const metadataContent = await fs.readFile(metadataPath, 'utf8');
      const record: QuarantineRecord = JSON.parse(metadataContent);

      record.status = QuarantineStatus.RELEASED;
      record.releasedAt = new Date();
      record.releasedBy = releasedBy;

      await fs.writeFile(metadataPath, JSON.stringify(record, null, 2));

      logger.info('File released from quarantine', {
        quarantineId,
        fileId: record.fileId,
        releasedBy
      });

    } catch (error) {
      logger.error('Failed to release file from quarantine', {
        quarantineId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Delete quarantined file permanently
   */
  async deleteQuarantinedFile(quarantineId: string, deletedBy: string): Promise<void> {
    try {
      // Update metadata
      const metadataPath = path.join(this.config.quarantineDir, `${quarantineId}.meta`);
      const metadataContent = await fs.readFile(metadataPath, 'utf8');
      const record: QuarantineRecord = JSON.parse(metadataContent);

      record.status = QuarantineStatus.DELETED;
      record.deletedAt = new Date();
      record.deletedBy = deletedBy;

      await fs.writeFile(metadataPath, JSON.stringify(record, null, 2));

      // Delete quarantined file
      const quarantineFilename = `${quarantineId}.quar`;
      const quarantinePath = path.join(this.config.quarantineDir, quarantineFilename);
      await fs.unlink(quarantinePath);

      logger.info('Quarantined file deleted permanently', {
        quarantineId,
        fileId: record.fileId,
        deletedBy
      });

    } catch (error) {
      logger.error('Failed to delete quarantined file', {
        quarantineId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * List quarantined files
   */
  async listQuarantinedFiles(status?: QuarantineStatus): Promise<QuarantineRecord[]> {
    try {
      const files = await fs.readdir(this.config.quarantineDir);
      const metadataFiles = files.filter(file => file.endsWith('.meta'));

      const records: QuarantineRecord[] = [];

      for (const metadataFile of metadataFiles) {
        try {
          const metadataPath = path.join(this.config.quarantineDir, metadataFile);
          const metadataContent = await fs.readFile(metadataPath, 'utf8');
          const record: QuarantineRecord = JSON.parse(metadataContent);

          if (!status || record.status === status) {
            records.push(record);
          }
        } catch (error) {
          logger.warn('Failed to read quarantine metadata file', {
            metadataFile,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }

      return records.sort((a, b) => b.quarantinedAt.getTime() - a.quarantinedAt.getTime());

    } catch (error) {
      logger.error('Failed to list quarantined files', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Clean up old quarantined files
   */
  async cleanupOldFiles(): Promise<void> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - this.config.retentionDays);

      const records = await this.listQuarantinedFiles();
      let cleanedCount = 0;

      for (const record of records) {
        if (record.quarantinedAt < cutoffDate && record.status === QuarantineStatus.QUARANTINED) {
          try {
            await this.deleteQuarantinedFile(record.quarantineId, 'system-cleanup');
            cleanedCount++;
          } catch (error) {
            logger.warn('Failed to cleanup old quarantined file', {
              quarantineId: record.quarantineId,
              error: error instanceof Error ? error.message : 'Unknown error'
            });
          }
        }
      }

      logger.info('Quarantine cleanup completed', {
        cleanedCount,
        retentionDays: this.config.retentionDays
      });

    } catch (error) {
      logger.error('Failed to cleanup old quarantined files', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Get quarantine statistics
   */
  async getQuarantineStats(): Promise<{
    totalFiles: number;
    totalSize: number;
    statusBreakdown: Record<QuarantineStatus, number>;
    oldestFile: Date | null;
    newestFile: Date | null;
  }> {
    try {
      const records = await this.listQuarantinedFiles();

      const stats = {
        totalFiles: records.length,
        totalSize: 0,
        statusBreakdown: {
          [QuarantineStatus.QUARANTINED]: 0,
          [QuarantineStatus.RELEASED]: 0,
          [QuarantineStatus.DELETED]: 0
        },
        oldestFile: null as Date | null,
        newestFile: null as Date | null
      };

      for (const record of records) {
        stats.totalSize += record.metadata?.fileSize || 0;
        stats.statusBreakdown[record.status]++;

        if (!stats.oldestFile || record.quarantinedAt < stats.oldestFile) {
          stats.oldestFile = record.quarantinedAt;
        }

        if (!stats.newestFile || record.quarantinedAt > stats.newestFile) {
          stats.newestFile = record.quarantinedAt;
        }
      }

      return stats;

    } catch (error) {
      logger.error('Failed to get quarantine statistics', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Enforce quarantine size limits
   */
  private async enforceQuarantineLimits(): Promise<void> {
    const stats = await this.getQuarantineStats();

    if (stats.totalSize > this.config.maxQuarantineSize) {
      logger.warn('Quarantine size limit exceeded, cleaning up old files', {
        currentSize: stats.totalSize,
        maxSize: this.config.maxQuarantineSize
      });

      // Clean up old files to make space
      await this.cleanupOldFiles();
    }
  }

  /**
   * Encrypt file for quarantine storage
   */
  private async encryptFile(fileBuffer: Buffer, quarantineId: string): Promise<Buffer> {
    const algorithm = 'aes-256-gcm';
    const key = crypto.scryptSync(quarantineId, 'quarantine-salt', 32);
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipher(algorithm, key);
    cipher.setAAD(Buffer.from(quarantineId));

    const encrypted = Buffer.concat([
      cipher.update(fileBuffer),
      cipher.final()
    ]);

    const tag = cipher.getAuthTag();

    // Prepend IV and tag to encrypted data
    return Buffer.concat([iv, tag, encrypted]);
  }

  /**
   * Decrypt file from quarantine storage
   */
  private async decryptFile(encryptedBuffer: Buffer, quarantineId: string): Promise<Buffer> {
    const algorithm = 'aes-256-gcm';
    const key = crypto.scryptSync(quarantineId, 'quarantine-salt', 32);
    
    // Extract IV, tag, and encrypted data
    const iv = encryptedBuffer.subarray(0, 16);
    const tag = encryptedBuffer.subarray(16, 32);
    const encrypted = encryptedBuffer.subarray(32);

    const decipher = crypto.createDecipher(algorithm, key);
    decipher.setAAD(Buffer.from(quarantineId));
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final()
    ]);

    return decrypted;
  }
}