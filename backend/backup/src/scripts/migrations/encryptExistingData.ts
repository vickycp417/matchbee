import mongoose from 'mongoose';
import User, { IUser } from '../../models/User';
import { PIIEncryptionService } from '../../utils/piiEncryption';
import { KeyManagementService } from '../../services/security/keyManagement';

/**
 * Migration script to encrypt existing user data with AES-256-GCM
 * This script should be run once to encrypt all existing plaintext PII data
 */

interface MigrationStats {
  totalUsers: number;
  encryptedUsers: number;
  skippedUsers: number;
  failedUsers: number;
  errors: Array<{ userId: string; error: string }>;
}

class DataEncryptionMigration {
  private piiEncryption: PIIEncryptionService;
  private keyManager: KeyManagementService;
  private stats: MigrationStats;

  constructor() {
    this.piiEncryption = new PIIEncryptionService();
    this.keyManager = new KeyManagementService();
    this.stats = {
      totalUsers: 0,
      encryptedUsers: 0,
      skippedUsers: 0,
      failedUsers: 0,
      errors: []
    };
  }

  /**
   * Run the complete migration process
   */
  async runMigration(): Promise<MigrationStats> {
    console.log('🔐 Starting data encryption migration...');
    
    try {
      // Initialize encryption keys if needed
      await this.keyManager.initializeDefaultKeys();
      
      // Get all users that need encryption
      const users = await this.getUsersNeedingEncryption();
      this.stats.totalUsers = users.length;
      
      console.log(`📊 Found ${users.length} users requiring encryption`);
      
      if (users.length === 0) {
        console.log('✅ No users need encryption. Migration complete.');
        return this.stats;
      }
      
      // Process users in batches to avoid memory issues
      const batchSize = 100;
      for (let i = 0; i < users.length; i += batchSize) {
        const batch = users.slice(i, i + batchSize);
        await this.processBatch(batch, i / batchSize + 1, Math.ceil(users.length / batchSize));
      }
      
      console.log('🎉 Migration completed successfully!');
      this.printStats();
      
      return this.stats;
      
    } catch (error) {
      console.error('❌ Migration failed:', error);
      throw error;
    }
  }

  /**
   * Get users that need encryption (don't have _encryptionMetadata)
   */
  private async getUsersNeedingEncryption(): Promise<IUser[]> {
    return await User.find({
      $or: [
        { _encryptionMetadata: { $exists: false } },
        { '_encryptionMetadata.version': { $ne: '2.0' } }
      ]
    }).lean();
  }

  /**
   * Process a batch of users
   */
  private async processBatch(users: IUser[], batchNumber: number, totalBatches: number): Promise<void> {
    console.log(`🔄 Processing batch ${batchNumber}/${totalBatches} (${users.length} users)`);
    
    const promises = users.map(user => this.encryptUserData(user));
    const results = await Promise.allSettled(promises);
    
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        if (result.value) {
          this.stats.encryptedUsers++;
        } else {
          this.stats.skippedUsers++;
        }
      } else {
        this.stats.failedUsers++;
        this.stats.errors.push({
          userId: users[index]._id?.toString() || 'unknown',
          error: result.reason?.message || 'Unknown error'
        });
      }
    });
    
    console.log(`✅ Batch ${batchNumber} completed`);
  }

  /**
   * Encrypt data for a single user
   */
  private async encryptUserData(userData: IUser): Promise<boolean> {
    try {
      // Skip if already encrypted with current version
      if (userData._encryptionMetadata?.version === '2.0') {
        return false;
      }
      
      const user = await User.findById(userData._id);
      if (!user) {
        throw new Error('User not found');
      }
      
      // Check if user has any PII data to encrypt
      const hasDataToEncrypt = this.hasUnencryptedPIIData(user);
      if (!hasDataToEncrypt) {
        return false;
      }
      
      // Encrypt sensitive fields
      await user.encryptSensitiveFields();
      
      // Save with encryption
      await user.save();
      
      return true;
      
    } catch (error) {
      console.error(`Failed to encrypt user ${userData._id}:`, error);
      throw error;
    }
  }

  /**
   * Check if user has unencrypted PII data
   */
  private hasUnencryptedPIIData(user: IUser): boolean {
    const piiFields = [
      'name', 'email', 'dateOfBirth', 'bio', 'interests', 'location',
      'height', 'weight', 'hometown', 'job', 'education', 'lookingFor',
      'drinking', 'smoking', 'kids', 'zodiac', 'religion', 
      'avgLandmarkFeatures', 'swipeFatigue'
    ];
    
    return piiFields.some(field => 
      (user as any)[field] !== undefined && 
      (user as any)[field] !== null && 
      !(user as any)[`${field}_encrypted`]
    );
  }

  /**
   * Create backup of existing data before migration
   */
  async createBackup(): Promise<void> {
    console.log('💾 Creating backup of existing data...');
    
    const backupCollection = `users_backup_${Date.now()}`;
    const users = await User.find({}).lean();
    
    if (users.length > 0) {
      await mongoose.connection.db.collection(backupCollection).insertMany(users);
      console.log(`✅ Backup created: ${backupCollection} (${users.length} users)`);
    }
  }

  /**
   * Verify encryption integrity after migration
   */
  async verifyEncryption(): Promise<{ verified: number; failed: number }> {
    console.log('🔍 Verifying encryption integrity...');
    
    const encryptedUsers = await User.find({
      '_encryptionMetadata.version': '2.0'
    });
    
    let verified = 0;
    let failed = 0;
    
    for (const user of encryptedUsers) {
      try {
        // Try to decrypt and re-encrypt to verify integrity
        await user.decryptSensitiveFields();
        verified++;
      } catch (error) {
        console.error(`Verification failed for user ${user._id}:`, error);
        failed++;
      }
    }
    
    console.log(`✅ Verification complete: ${verified} verified, ${failed} failed`);
    return { verified, failed };
  }

  /**
   * Print migration statistics
   */
  private printStats(): void {
    console.log('\n📈 Migration Statistics:');
    console.log(`Total users processed: ${this.stats.totalUsers}`);
    console.log(`Successfully encrypted: ${this.stats.encryptedUsers}`);
    console.log(`Skipped (already encrypted): ${this.stats.skippedUsers}`);
    console.log(`Failed: ${this.stats.failedUsers}`);
    
    if (this.stats.errors.length > 0) {
      console.log('\n❌ Errors:');
      this.stats.errors.forEach(error => {
        console.log(`  User ${error.userId}: ${error.error}`);
      });
    }
  }

  /**
   * Rollback migration (decrypt all data)
   * WARNING: This should only be used in emergency situations
   */
  async rollbackMigration(): Promise<void> {
    console.log('⚠️  WARNING: Rolling back encryption migration...');
    console.log('This will decrypt all user data and store it in plaintext!');
    
    const encryptedUsers = await User.find({
      '_encryptionMetadata.version': '2.0'
    });
    
    console.log(`Found ${encryptedUsers.length} encrypted users to rollback`);
    
    for (const user of encryptedUsers) {
      try {
        // Decrypt all fields
        await user.decryptSensitiveFields();
        
        // Remove encryption metadata and encrypted fields
        user._encryptionMetadata = undefined;
        
        // Remove all encrypted field data
        const encryptedFields = [
          'name_encrypted', 'email_encrypted', 'dateOfBirth_encrypted',
          'bio_encrypted', 'interests_encrypted', 'location_encrypted',
          'height_encrypted', 'weight_encrypted', 'hometown_encrypted',
          'job_encrypted', 'education_encrypted', 'lookingFor_encrypted',
          'drinking_encrypted', 'smoking_encrypted', 'kids_encrypted',
          'zodiac_encrypted', 'religion_encrypted', 'avgLandmarkFeatures_encrypted',
          'swipeFatigue_encrypted'
        ];
        
        encryptedFields.forEach(field => {
          (user as any)[field] = undefined;
        });
        
        // Remove hash fields
        user.name_hash = undefined;
        user.email_hash = undefined;
        
        await user.save();
        
      } catch (error) {
        console.error(`Failed to rollback user ${user._id}:`, error);
      }
    }
    
    console.log('✅ Rollback completed');
  }
}

/**
 * Main migration function
 */
export async function migrateExistingData(): Promise<MigrationStats> {
  const migration = new DataEncryptionMigration();
  
  // Create backup before migration
  await migration.createBackup();
  
  // Run the migration
  const stats = await migration.runMigration();
  
  // Verify encryption integrity
  await migration.verifyEncryption();
  
  return stats;
}

/**
 * CLI interface for running migration
 */
if (require.main === module) {
  const command = process.argv[2];
  
  async function runCLI() {
    try {
      // Connect to MongoDB
      const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/dating-app';
      await mongoose.connect(mongoUri);
      console.log('📡 Connected to MongoDB');
      
      const migration = new DataEncryptionMigration();
      
      switch (command) {
        case 'migrate':
          await migration.createBackup();
          await migration.runMigration();
          await migration.verifyEncryption();
          break;
          
        case 'verify':
          await migration.verifyEncryption();
          break;
          
        case 'backup':
          await migration.createBackup();
          break;
          
        case 'rollback':
          console.log('⚠️  Are you sure you want to rollback? This will decrypt all data!');
          console.log('Run with --force to confirm');
          if (process.argv.includes('--force')) {
            await migration.rollbackMigration();
          }
          break;
          
        default:
          console.log('Usage: node encryptExistingData.js [migrate|verify|backup|rollback]');
          console.log('  migrate  - Encrypt all existing user data');
          console.log('  verify   - Verify encryption integrity');
          console.log('  backup   - Create backup of existing data');
          console.log('  rollback - Rollback encryption (use --force to confirm)');
      }
      
    } catch (error) {
      console.error('Migration failed:', error);
      process.exit(1);
    } finally {
      await mongoose.disconnect();
      console.log('📡 Disconnected from MongoDB');
    }
  }
  
  runCLI();
}

export default DataEncryptionMigration;