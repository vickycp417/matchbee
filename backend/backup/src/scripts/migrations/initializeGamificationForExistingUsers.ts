import mongoose from 'mongoose';
import { connectDB } from '../../config/database';
import User from '../../models/User';
import UserGamification from '../../models/UserGamification';
import { gamificationInitService } from '../../services/gamification/core/gamificationInitService';

/**
 * Migration script to initialize gamification profiles for existing users
 * This script should be run once when deploying the gamification system
 */

interface MigrationStats {
  totalUsers: number;
  alreadyInitialized: number;
  newlyInitialized: number;
  errors: number;
  errorDetails: Array<{ userId: string; error: string }>;
}

async function initializeGamificationForExistingUsers(): Promise<MigrationStats> {
  const stats: MigrationStats = {
    totalUsers: 0,
    alreadyInitialized: 0,
    newlyInitialized: 0,
    errors: 0,
    errorDetails: []
  };

  try {
    console.log('🚀 Starting gamification initialization for existing users...');
    
    // Connect to database
    await connectDB();
    console.log('✅ Database connected');

    // Initialize gamification service
    await gamificationInitService.initialize();
    console.log('✅ Gamification service initialized');

    // Get all users
    const users = await User.find({}, { _id: 1, email: 1, createdAt: 1 }).lean();
    stats.totalUsers = users.length;
    
    console.log(`📊 Found ${stats.totalUsers} users to process`);

    // Process users in batches to avoid memory issues
    const batchSize = 100;
    const totalBatches = Math.ceil(users.length / batchSize);

    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      const startIndex = batchIndex * batchSize;
      const endIndex = Math.min(startIndex + batchSize, users.length);
      const batch = users.slice(startIndex, endIndex);

      console.log(`\n🔄 Processing batch ${batchIndex + 1}/${totalBatches} (${batch.length} users)`);

      // Process batch in parallel with limited concurrency
      const batchPromises = batch.map(async (user) => {
        try {
          const userId = user._id.toString();
          
          // Check if user already has gamification profile
          const existingProfile = await UserGamification.findOne({ userId: user._id });
          
          if (existingProfile) {
            stats.alreadyInitialized++;
            console.log(`⏭️  User ${user.email} already has gamification profile`);
            
            // Update user model to reference gamification profile if not already set
            await User.updateOne(
              { _id: user._id, gamificationProfile: { $exists: false } },
              { gamificationProfile: existingProfile._id }
            );
            
            return;
          }

          // Initialize gamification profile for user
          console.log(`🎯 Initializing gamification for user: ${user.email}`);
          
          const gamificationProfile = await gamificationInitService.initializeUserGamification(userId);
          
          // Update user model to reference gamification profile
          await User.updateOne(
            { _id: user._id },
            { gamificationProfile: gamificationProfile._id }
          );

          // Award welcome bonus for existing users (but smaller than new users)
          try {
            await gamificationInitService.awardExistingUserBonus(userId);
            console.log(`🎁 Welcome bonus awarded to existing user: ${user.email}`);
          } catch (bonusError) {
            console.warn(`⚠️  Failed to award welcome bonus to ${user.email}: ${bonusError}`);
          }

          stats.newlyInitialized++;
          console.log(`✅ Gamification initialized for user: ${user.email}`);

        } catch (error) {
          stats.errors++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          stats.errorDetails.push({
            userId: user._id.toString(),
            error: errorMessage
          });
          console.error(`❌ Error initializing gamification for user ${user.email}: ${errorMessage}`);
        }
      });

      // Wait for batch to complete
      await Promise.all(batchPromises);
      
      // Small delay between batches to avoid overwhelming the database
      if (batchIndex < totalBatches - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    console.log('\n🎉 Migration completed!');
    console.log('📊 Final Statistics:');
    console.log(`   Total users: ${stats.totalUsers}`);
    console.log(`   Already initialized: ${stats.alreadyInitialized}`);
    console.log(`   Newly initialized: ${stats.newlyInitialized}`);
    console.log(`   Errors: ${stats.errors}`);

    if (stats.errors > 0) {
      console.log('\n❌ Error Details:');
      stats.errorDetails.forEach((error, index) => {
        console.log(`   ${index + 1}. User ${error.userId}: ${error.error}`);
      });
    }

    return stats;

  } catch (error) {
    console.error('💥 Migration failed:', error);
    throw error;
  }
}

/**
 * Rollback function to remove gamification profiles (use with caution)
 */
async function rollbackGamificationMigration(): Promise<void> {
  try {
    console.log('🔄 Rolling back gamification migration...');
    
    await connectDB();
    
    // Remove gamification profile references from users
    const userUpdateResult = await User.updateMany(
      { gamificationProfile: { $exists: true } },
      { $unset: { gamificationProfile: 1 } }
    );
    
    console.log(`📝 Removed gamification references from ${userUpdateResult.modifiedCount} users`);
    
    // Delete all gamification profiles
    const deleteResult = await UserGamification.deleteMany({});
    console.log(`🗑️  Deleted ${deleteResult.deletedCount} gamification profiles`);
    
    console.log('✅ Rollback completed');
    
  } catch (error) {
    console.error('💥 Rollback failed:', error);
    throw error;
  }
}

/**
 * Verify migration results
 */
async function verifyGamificationMigration(): Promise<void> {
  try {
    console.log('🔍 Verifying gamification migration...');
    
    await connectDB();
    
    const totalUsers = await User.countDocuments();
    const usersWithGamification = await User.countDocuments({ 
      gamificationProfile: { $exists: true } 
    });
    const totalGamificationProfiles = await UserGamification.countDocuments();
    
    console.log('📊 Verification Results:');
    console.log(`   Total users: ${totalUsers}`);
    console.log(`   Users with gamification reference: ${usersWithGamification}`);
    console.log(`   Total gamification profiles: ${totalGamificationProfiles}`);
    
    if (usersWithGamification === totalUsers && totalGamificationProfiles === totalUsers) {
      console.log('✅ Migration verification successful - all users have gamification profiles');
    } else {
      console.log('⚠️  Migration verification found inconsistencies');
      
      // Find users without gamification profiles
      const usersWithoutGamification = await User.find(
        { gamificationProfile: { $exists: false } },
        { email: 1 }
      ).limit(10);
      
      if (usersWithoutGamification.length > 0) {
        console.log('👥 Users without gamification profiles (first 10):');
        usersWithoutGamification.forEach(user => {
          console.log(`   - ${user.email}`);
        });
      }
    }
    
  } catch (error) {
    console.error('💥 Verification failed:', error);
    throw error;
  }
}

// CLI interface
async function main() {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'migrate':
        await initializeGamificationForExistingUsers();
        break;
      case 'rollback':
        console.log('⚠️  WARNING: This will delete all gamification data!');
        console.log('Press Ctrl+C to cancel, or wait 10 seconds to continue...');
        await new Promise(resolve => setTimeout(resolve, 10000));
        await rollbackGamificationMigration();
        break;
      case 'verify':
        await verifyGamificationMigration();
        break;
      default:
        console.log('Usage: npm run migrate:gamification [migrate|rollback|verify]');
        console.log('');
        console.log('Commands:');
        console.log('  migrate  - Initialize gamification for all existing users');
        console.log('  rollback - Remove all gamification data (DESTRUCTIVE)');
        console.log('  verify   - Verify migration results');
        process.exit(1);
    }
  } catch (error) {
    console.error('Script failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('👋 Database disconnected');
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

export {
  initializeGamificationForExistingUsers,
  rollbackGamificationMigration,
  verifyGamificationMigration
};