import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { KeyManagementService } from '../../services/security/keyManagement';

/**
 * Key backup and recovery utilities for encryption keys
 * Provides secure backup and restore functionality for encryption keys
 */

interface KeyBackup {
  timestamp: string;
  version: string;
  keys: Array<{
    keyId: string;
    algorithm: string;
    usage: string;
    createdAt: string;
    expiresAt: string;
    status: string;
    encryptedKeyData: string;
  }>;
  checksum: string;
}

interface BackupOptions {
  outputPath?: string;
  includeExpired?: boolean;
  encryptBackup?: boolean;
  backupPassword?: string;
}

class KeyBackupService {
  private keyManager: KeyManagementService;
  private readonly backupDir: string;

  constructor() {
    this.keyManager = new KeyManagementService();
    this.backupDir = path.join(process.cwd(), 'backups', 'keys');
  }

  /**
   * Create a backup of all encryption keys
   */
  async createBackup(options: BackupOptions = {}): Promise<string> {
    console.log('🔐 Creating encryption key backup...');

    try {
      // Ensure backup directory exists
      await fs.mkdir(this.backupDir, { recursive: true });

      // Get all keys from database
      const keys = await this.getAllKeys(options.includeExpired || false);
      
      if (keys.length === 0) {
        throw new Error('No keys found to backup');
      }

      // Create backup object
      const backup: KeyBackup = {
        timestamp: new Date().toISOString(),
        version: '1.0',
        keys: keys.map(key => ({
          keyId: key.keyId,
          algorithm: key.algorithm,
          usage: key.usage,
          createdAt: key.createdAt.toISOString(),
          expiresAt: key.expiresAt.toISOString(),
          status: key.status,
          encryptedKeyData: key.keyData
        })),
        checksum: ''
      };

      // Calculate checksum
      backup.checksum = this.calculateChecksum(backup);

      // Generate backup filename
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `keys-backup-${timestamp}.json`;
      const backupPath = options.outputPath || path.join(this.backupDir, filename);

      // Encrypt backup if requested
      let backupData: string;
      if (options.encryptBackup && options.backupPassword) {
        backupData = await this.encryptBackup(backup, options.backupPassword);
      } else {
        backupData = JSON.stringify(backup, null, 2);
      }

      // Write backup file
      await fs.writeFile(backupPath, backupData, 'utf8');

      console.log(`✅ Backup created successfully: ${backupPath}`);
      console.log(`📊 Backed up ${keys.length} keys`);

      return backupPath;

    } catch (error) {
      console.error('❌ Backup creation failed:', error);
      throw error;
    }
  }

  /**
   * Restore keys from backup
   */
  async restoreBackup(backupPath: string, password?: string): Promise<void> {
    console.log(`🔄 Restoring keys from backup: ${backupPath}`);

    try {
      // Read backup file
      const backupData = await fs.readFile(backupPath, 'utf8');

      // Decrypt if needed
      let backup: KeyBackup;
      if (password) {
        backup = await this.decryptBackup(backupData, password);
      } else {
        backup = JSON.parse(backupData);
      }

      // Verify checksum
      const calculatedChecksum = this.calculateChecksum(backup);
      if (calculatedChecksum !== backup.checksum) {
        throw new Error('Backup integrity check failed - checksum mismatch');
      }

      console.log(`📊 Restoring ${backup.keys.length} keys from backup dated ${backup.timestamp}`);

      // Restore each key
      let restoredCount = 0;
      let skippedCount = 0;

      for (const keyData of backup.keys) {
        try {
          const existingKey = await this.keyManager.getKey(keyData.keyId).catch(() => null);
          
          if (existingKey) {
            console.log(`⏭️  Skipping existing key: ${keyData.keyId}`);
            skippedCount++;
            continue;
          }

          // Restore key to database
          await this.restoreKey(keyData);
          restoredCount++;

        } catch (error) {
          console.error(`❌ Failed to restore key ${keyData.keyId}:`, error);
        }
      }

      console.log(`✅ Restore completed: ${restoredCount} restored, ${skippedCount} skipped`);

    } catch (error) {
      console.error('❌ Backup restore failed:', error);
      throw error;
    }
  }

  /**
   * List available backups
   */
  async listBackups(): Promise<Array<{ filename: string; path: string; size: number; created: Date }>> {
    try {
      const files = await fs.readdir(this.backupDir);
      const backupFiles = files.filter(file => file.startsWith('keys-backup-') && file.endsWith('.json'));

      const backups = await Promise.all(
        backupFiles.map(async (filename) => {
          const filePath = path.join(this.backupDir, filename);
          const stats = await fs.stat(filePath);
          
          return {
            filename,
            path: filePath,
            size: stats.size,
            created: stats.birthtime
          };
        })
      );

      return backups.sort((a, b) => b.created.getTime() - a.created.getTime());

    } catch (error) {
      console.error('Failed to list backups:', error);
      return [];
    }
  }

  /**
   * Verify backup integrity
   */
  async verifyBackup(backupPath: string, password?: string): Promise<boolean> {
    try {
      const backupData = await fs.readFile(backupPath, 'utf8');

      let backup: KeyBackup;
      if (password) {
        backup = await this.decryptBackup(backupData, password);
      } else {
        backup = JSON.parse(backupData);
      }

      const calculatedChecksum = this.calculateChecksum(backup);
      const isValid = calculatedChecksum === backup.checksum;

      console.log(`🔍 Backup verification: ${isValid ? 'VALID' : 'INVALID'}`);
      console.log(`📊 Contains ${backup.keys.length} keys from ${backup.timestamp}`);

      return isValid;

    } catch (error) {
      console.error('Backup verification failed:', error);
      return false;
    }
  }

  /**
   * Clean up old backups
   */
  async cleanupOldBackups(keepCount: number = 10): Promise<void> {
    console.log(`🧹 Cleaning up old backups (keeping ${keepCount} most recent)...`);

    try {
      const backups = await this.listBackups();
      
      if (backups.length <= keepCount) {
        console.log('No cleanup needed');
        return;
      }

      const toDelete = backups.slice(keepCount);
      
      for (const backup of toDelete) {
        await fs.unlink(backup.path);
        console.log(`🗑️  Deleted old backup: ${backup.filename}`);
      }

      console.log(`✅ Cleanup completed: ${toDelete.length} old backups removed`);

    } catch (error) {
      console.error('Backup cleanup failed:', error);
      throw error;
    }
  }

  // Private helper methods

  private async getAllKeys(includeExpired: boolean): Promise<Array<{
    keyId: string;
    algorithm: string;
    usage: string;
    createdAt: Date;
    expiresAt: Date;
    status: string;
    keyData: string;
  }>> {
    // This would need to be implemented based on your key storage mechanism
    // For now, we'll use the key manager's statistics to get key information
    const stats = await this.keyManager.getKeyStatistics();
    
    // In a real implementation, you'd query the database directly
    // This is a placeholder that would need to be replaced with actual database queries
    console.warn('getAllKeys method needs to be implemented with direct database access');
    return [];
  }

  private calculateChecksum(backup: Omit<KeyBackup, 'checksum'>): string {
    const data = JSON.stringify(backup, Object.keys(backup).sort());
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  private async encryptBackup(backup: KeyBackup, password: string): Promise<string> {
    const key = crypto.scryptSync(password, 'salt', 32);
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipher('aes-256-cbc', key);
    
    let encrypted = cipher.update(JSON.stringify(backup), 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    return JSON.stringify({
      encrypted: true,
      iv: iv.toString('hex'),
      data: encrypted
    });
  }

  private async decryptBackup(encryptedData: string, password: string): Promise<KeyBackup> {
    const parsed = JSON.parse(encryptedData);
    
    if (!parsed.encrypted) {
      throw new Error('Backup is not encrypted');
    }
    
    const key = crypto.scryptSync(password, 'salt', 32);
    const iv = Buffer.from(parsed.iv, 'hex');
    
    const decipher = crypto.createDecipher('aes-256-cbc', key);
    
    let decrypted = decipher.update(parsed.data, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return JSON.parse(decrypted);
  }

  private async restoreKey(keyData: any): Promise<void> {
    // This would need to be implemented to directly insert into the database
    // For now, this is a placeholder
    console.warn('restoreKey method needs to be implemented with direct database access');
  }
}

/**
 * CLI interface for key backup operations
 */
if (require.main === module) {
  const command = process.argv[2];
  const backupService = new KeyBackupService();

  async function runCLI() {
    try {
      switch (command) {
        case 'create':
          const backupPath = await backupService.createBackup({
            includeExpired: process.argv.includes('--include-expired'),
            encryptBackup: process.argv.includes('--encrypt'),
            backupPassword: process.env.BACKUP_PASSWORD
          });
          console.log(`Backup created: ${backupPath}`);
          break;

        case 'restore':
          const restorePath = process.argv[3];
          if (!restorePath) {
            console.error('Please provide backup file path');
            process.exit(1);
          }
          await backupService.restoreBackup(restorePath, process.env.BACKUP_PASSWORD);
          break;

        case 'list':
          const backups = await backupService.listBackups();
          console.log('Available backups:');
          backups.forEach(backup => {
            console.log(`  ${backup.filename} (${backup.size} bytes, ${backup.created})`);
          });
          break;

        case 'verify':
          const verifyPath = process.argv[3];
          if (!verifyPath) {
            console.error('Please provide backup file path');
            process.exit(1);
          }
          const isValid = await backupService.verifyBackup(verifyPath, process.env.BACKUP_PASSWORD);
          process.exit(isValid ? 0 : 1);
          break;

        case 'cleanup':
          const keepCount = parseInt(process.argv[3]) || 10;
          await backupService.cleanupOldBackups(keepCount);
          break;

        default:
          console.log('Usage: node keyBackup.js [create|restore|list|verify|cleanup]');
          console.log('  create                    - Create new backup');
          console.log('  restore <backup-file>     - Restore from backup');
          console.log('  list                      - List available backups');
          console.log('  verify <backup-file>      - Verify backup integrity');
          console.log('  cleanup [keep-count]      - Clean up old backups');
          console.log('');
          console.log('Options:');
          console.log('  --include-expired         - Include expired keys in backup');
          console.log('  --encrypt                 - Encrypt backup file');
          console.log('');
          console.log('Environment variables:');
          console.log('  BACKUP_PASSWORD           - Password for encrypted backups');
      }

    } catch (error) {
      console.error('Operation failed:', error);
      process.exit(1);
    }
  }

  runCLI();
}

export default KeyBackupService;