#!/usr/bin/env node

/**
 * Migration Script: Initialize Gamification for Existing Users
 * 
 * This script migrates existing users to the gamification system by:
 * 1. Creating gamification profiles for users who don't have them
 * 2. Awarding welcome bonuses to new gamification users
 * 3. Resetting daily swipes for all users
 * 
 * Usage: npm run migrate:gamification
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { gamificationInitService } from '../services/gamification/core/gamificationInitService';

// Load environment variables
dotenv.config();

async function connectToDatabase() {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/dating-app';
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ Failed to connect to MongoDB:', error);
    process.exit(1);
  }
}

async function migrateGamificationUsers() {
  console.log('🚀 Starting gamification user migration...\n');

  try {
    // Initialize the gamification service
    await gamificationInitService.initialize();
    console.log('✅ Gamification service initialized\n');

    // Migrate existing users
    console.log('📊 Migrating existing users to gamification system...');
    const migrationStats = await gamificationInitService.migrateExistingUsers();
    
    console.log('\n📈 Migration Results:');
    console.log(`   • Users migrated: ${migrationStats.migrated}`);
    console.log(`   • Users skipped: ${migrationStats.skipped}`);
    console.log(`   • Errors encountered: ${migrationStats.errors}`);

    if (migrationStats.errors > 0) {
      console.log('\n⚠️  Some users failed to migrate. Check logs for details.');
    }

    // Reset daily swipes for all users
    console.log('\n🔄 Resetting daily swipes for all users...');
    const resetStats = await gamificationInitService.resetDailySwipesForAllUsers();
    
    console.log('\n📈 Daily Swipe Reset Results:');
    console.log(`   • Users reset: ${resetStats.reset}`);
    console.log(`   • Errors encountered: ${resetStats.errors}`);

    console.log('\n✅ Gamification migration completed successfully!');

  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  }
}

async function main() {
  try {
    await connectToDatabase();
    await migrateGamificationUsers();
  } catch (error) {
    console.error('❌ Script failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
    process.exit(0);
  }
}

// Handle script termination
process.on('SIGINT', async () => {
  console.log('\n⚠️  Script interrupted by user');
  await mongoose.disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n⚠️  Script terminated');
  await mongoose.disconnect();
  process.exit(0);
});

// Run the migration
if (require.main === module) {
  main().catch(console.error);
}

export { migrateGamificationUsers };