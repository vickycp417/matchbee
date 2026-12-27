#!/usr/bin/env ts-node
/**
 * Migration Script: Encrypt All Existing Messages
 * This script encrypts all plaintext messages currently in the database
 * Run this once when deploying message encryption
 */

import mongoose from 'mongoose';
import Chat from '../src/models/Chat';
import MessageEncryptionService from '../src/services/security/messageEncryption';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/dating-app';
const BATCH_SIZE = 100;

async function migrateMessages() {
  try {
    // Connect to MongoDB
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI, {
      // @ts-ignore
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Connected to MongoDB');

    // Get total count of chats
    const totalChats = await Chat.countDocuments();
    console.log(`📊 Found ${totalChats} chats to migrate`);

    let processedChats = 0;
    let encryptedMessages = 0;
    let skippedChats = 0;

    // Process chats in batches
    const chats = await Chat.find().cursor({ batchSize: BATCH_SIZE });

    for await (const chat of chats) {
      try {
        if (!chat.messages || chat.messages.length === 0) {
          skippedChats++;
          processedChats++;
          continue;
        }

        // Check if messages are already encrypted (content is an object with encryptedContent)
        const hasEncryptedMessages = chat.messages.some(
          (msg: any) => msg.content && typeof msg.content === 'object' && msg.content.encryptedContent
        );

        if (hasEncryptedMessages) {
          console.log(`⏭️  Chat ${chat._id} already has encrypted messages, skipping...`);
          skippedChats++;
          processedChats++;
          continue;
        }

        // Encrypt messages
        const encryptedMessages_count = chat.messages.length;
        chat.messages = chat.messages.map((msg: any) => {
          // Only encrypt text content, skip media messages
          if (msg.messageType === 'text' || msg.messageType === 'emoji') {
            return {
              ...msg.toObject ? msg.toObject() : msg,
              content: MessageEncryptionService.encrypt(msg.content)
            };
          }
          return msg.toObject ? msg.toObject() : msg;
        });

        // Save encrypted chat
        await chat.save();
        encryptedMessages += encryptedMessages_count;

        processedChats++;
        if (processedChats % 10 === 0) {
          console.log(`⏳ Processed ${processedChats}/${totalChats} chats (${encryptedMessages} messages encrypted)`);
        }
      } catch (chatError) {
        console.error(`❌ Error migrating chat ${chat._id}:`, chatError);
        processedChats++;
      }
    }

    console.log(`\n✅ Migration completed!`);
    console.log(`   📊 Total chats processed: ${processedChats}`);
    console.log(`   🔐 Messages encrypted: ${encryptedMessages}`);
    console.log(`   ⏭️  Chats skipped: ${skippedChats}`);

    await mongoose.connection.close();
    console.log('\n✅ Database connection closed');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run migration
migrateMessages().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
