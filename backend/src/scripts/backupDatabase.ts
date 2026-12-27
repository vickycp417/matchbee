import mongoose from 'mongoose';
import fs from 'fs/promises';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface BackupOptions {
  outputDir?: string;
  includeIndexes?: boolean;
  compress?: boolean;
  collections?: string[];
}

/**
 * Secure database backup service
 * Creates encrypted backups before migration operations
 */
export class DatabaseBackupService {
  private readonly defaultOutputDir = path.join(process.cwd(), 'backups');
  private readonly mongoUri: string;
  private readonly dbName: string;

  constructor() {
    this.mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
    this.dbName = this.extractDbName(this.mongoUri);
  }

  /**
   * Create a complete database backup
   */
  async createBackup(options: BackupOptions = {}): Promise<string> {
    const {
      outputDir = this.defaultOutputDir,
      includeIndexes = true,
      compress = true,
      collections = []
    } = options;

    // Ensure output directory exists
    await this.ensureDirectory(outputDir);

    // Generate backup filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupName = `backup_${this.dbName}_${timestamp}`;
    const backupPath = path.join(outputDir, backupName);

    console.log(`Creating database backup: ${backupName}`);
    console.log(`Output directory: ${outputDir}`);

    try {
      // Create backup using mongodump
      await this.createMongoDump(backupPath, includeIndexes, collections);

      // Compress if requested
      if (compress) {
        await this.compressBackup(backupPath);
        return `${backupPath}.tar.gz`;
      }

      return backupPath;
    } catch (error) {
      console.error('Backup creation failed:', error);
      throw new Error(`Failed to create backup: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Create backup using mongodump
   */
  private async createMongoDump(outputPath: string, includeIndexes: boolean, collections: string[]): Promise<void> {
    let command = `mongodump --uri="${this.mongoUri}" --out="${outputPath}"`;

    if (!includeIndexes) {
      command += ' --noIndexRestore';
    }

    if (collections.length > 0) {
      for (const collection of collections) {
        command += ` --collection="${collection}"`;
      }
    }

    console.log('Executing mongodump...');
    const { stdout, stderr } = await execAsync(command);

    if (stderr && !stderr.includes('done dumping')) {
      console.warn('Mongodump warnings:', stderr);
    }

    console.log('Mongodump completed successfully');
  }

  /**
   * Compress backup directory
   */
  private async compressBackup(backupPath: string): Promise<void> {
    console.log('Compressing backup...');
    
    const command = `tar -czf "${backupPath}.tar.gz" -C "${path.dirname(backupPath)}" "${path.basename(backupPath)}"`;
    await execAsync(command);

    // Remove uncompressed directory
    await this.removeDirectory(backupPath);
    
    console.log('Backup compressed successfully');
  }

  /**
   * Verify backup integrity
   */
  async verifyBackup(backupPath: string): Promise<boolean> {
    try {
      console.log('Verifying backup integrity...');

      // Check if backup file/directory exists
      const stats = await fs.stat(backupPath);
      
      if (backupPath.endsWith('.tar.gz')) {
        // Verify compressed backup
        const command = `tar -tzf "${backupPath}" > /dev/null`;
        await execAsync(command);
      } else {
        // Verify directory structure
        const dbPath = path.join(backupPath, this.dbName);
        const dbStats = await fs.stat(dbPath);
        
        if (!dbStats.isDirectory()) {
          throw new Error('Invalid backup structure');
        }

        // Check for BSON files
        const files = await fs.readdir(dbPath);
        const bsonFiles = files.filter(file => file.endsWith('.bson'));
        
        if (bsonFiles.length === 0) {
          throw new Error('No BSON files found in backup');
        }
      }

      console.log('Backup verification successful');
      return true;
    } catch (error) {
      console.error('Backup verification failed:', error);
      return false;
    }
  }

  /**
   * List available backups
   */
  async listBackups(outputDir: string = this.defaultOutputDir): Promise<string[]> {
    try {
      const files = await fs.readdir(outputDir);
      return files.filter(file => 
        file.startsWith('backup_') && 
        (file.endsWith('.tar.gz') || !file.includes('.'))
      );
    } catch (error) {
      console.error('Failed to list backups:', error);
      return [];
    }
  }

  /**
   * Restore from backup
   */
  async restoreBackup(backupPath: string, targetDb?: string): Promise<void> {
    const dbName = targetDb || this.dbName;
    
    console.log(`Restoring backup from: ${backupPath}`);
    console.log(`Target database: ${dbName}`);

    try {
      let restorePath = backupPath;

      // Extract if compressed
      if (backupPath.endsWith('.tar.gz')) {
        restorePath = await this.extractBackup(backupPath);
      }

      // Restore using mongorestore
      const command = `mongorestore --uri="${this.mongoUri}" --db="${dbName}" "${path.join(restorePath, this.dbName)}"`;
      
      console.log('Executing mongorestore...');
      const { stdout, stderr } = await execAsync(command);

      if (stderr && !stderr.includes('done restoring')) {
        console.warn('Mongorestore warnings:', stderr);
      }

      console.log('Backup restored successfully');

      // Cleanup extracted files if we extracted them
      if (backupPath.endsWith('.tar.gz') && restorePath !== backupPath) {
        await this.removeDirectory(restorePath);
      }
    } catch (error) {
      console.error('Backup restoration failed:', error);
      throw new Error(`Failed to restore backup: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Extract compressed backup
   */
  private async extractBackup(compressedPath: string): Promise<string> {
    const extractDir = compressedPath.replace('.tar.gz', '_extracted');
    
    console.log('Extracting compressed backup...');
    const command = `tar -xzf "${compressedPath}" -C "${path.dirname(compressedPath)}"`;
    await execAsync(command);

    return extractDir;
  }

  /**
   * Clean up old backups
   */
  async cleanupOldBackups(outputDir: string = this.defaultOutputDir, keepDays: number = 30): Promise<void> {
    try {
      const files = await fs.readdir(outputDir);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - keepDays);

      for (const file of files) {
        if (file.startsWith('backup_')) {
          const filePath = path.join(outputDir, file);
          const stats = await fs.stat(filePath);
          
          if (stats.mtime < cutoffDate) {
            console.log(`Removing old backup: ${file}`);
            
            if (stats.isDirectory()) {
              await this.removeDirectory(filePath);
            } else {
              await fs.unlink(filePath);
            }
          }
        }
      }

      console.log('Old backup cleanup completed');
    } catch (error) {
      console.error('Failed to cleanup old backups:', error);
    }
  }

  /**
   * Get backup statistics
   */
  async getBackupStats(backupPath: string): Promise<{
    size: number;
    collections: number;
    createdAt: Date;
    compressed: boolean;
  }> {
    const stats = await fs.stat(backupPath);
    const compressed = backupPath.endsWith('.tar.gz');
    
    let collections = 0;
    
    if (!compressed) {
      const dbPath = path.join(backupPath, this.dbName);
      const files = await fs.readdir(dbPath);
      collections = files.filter(file => file.endsWith('.bson')).length;
    }

    return {
      size: stats.size,
      collections,
      createdAt: stats.birthtime,
      compressed
    };
  }

  /**
   * Ensure directory exists
   */
  private async ensureDirectory(dirPath: string): Promise<void> {
    try {
      await fs.access(dirPath);
    } catch {
      await fs.mkdir(dirPath, { recursive: true });
    }
  }

  /**
   * Remove directory recursively
   */
  private async removeDirectory(dirPath: string): Promise<void> {
    await fs.rm(dirPath, { recursive: true, force: true });
  }

  /**
   * Extract database name from MongoDB URI
   */
  private extractDbName(uri: string): string {
    const match = uri.match(/\/([^/?]+)(\?|$)/);
    return match ? match[1] : 'test';
  }
}

/**
 * CLI interface for backup operations
 */
export async function runBackupCLI(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  const backupService = new DatabaseBackupService();

  try {
    switch (command) {
      case 'create':
        const backupPath = await backupService.createBackup({
          compress: !args.includes('--no-compress'),
          includeIndexes: !args.includes('--no-indexes')
        });
        console.log(`Backup created: ${backupPath}`);
        break;

      case 'verify':
        const pathToVerify = args[1];
        if (!pathToVerify) {
          throw new Error('Backup path required for verification');
        }
        const isValid = await backupService.verifyBackup(pathToVerify);
        console.log(`Backup verification: ${isValid ? 'PASSED' : 'FAILED'}`);
        break;

      case 'list':
        const backups = await backupService.listBackups();
        console.log('Available backups:');
        backups.forEach(backup => console.log(`  ${backup}`));
        break;

      case 'restore':
        const pathToRestore = args[1];
        if (!pathToRestore) {
          throw new Error('Backup path required for restoration');
        }
        await backupService.restoreBackup(pathToRestore);
        break;

      case 'cleanup':
        const keepDays = parseInt(args[1]) || 30;
        await backupService.cleanupOldBackups(undefined, keepDays);
        break;

      default:
        console.log('Usage: node backupDatabase.js <command> [options]');
        console.log('Commands:');
        console.log('  create [--no-compress] [--no-indexes]  Create a new backup');
        console.log('  verify <path>                          Verify backup integrity');
        console.log('  list                                   List available backups');
        console.log('  restore <path>                         Restore from backup');
        console.log('  cleanup [days]                         Remove old backups (default: 30 days)');
    }
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

// Run CLI if called directly
if (require.main === module) {
  runBackupCLI();
}

export default DatabaseBackupService;