import mongoose from 'mongoose';
import { FieldEncryptionService } from '../services/security/encryption/fieldEncryption';
import { KeyManagementService } from '../services/security/keyManagement';
import { EncryptionUtils } from '../utils/encryption';
import User from '../models/User';
import Chat from '../models/Chat';
import Match from '../models/Match';

/**
 * Comprehensive encryption testing service
 * Tests all encryption functionality and data integrity
 */
export class EncryptionTestService {
  private fieldEncryption: FieldEncryptionService;
  private keyManager: KeyManagementService;

  constructor() {
    this.fieldEncryption = new FieldEncryptionService();
    this.keyManager = new KeyManagementService();
  }

  /**
   * Run all encryption tests
   */
  async runAllTests(): Promise<void> {
    console.log('🧪 Starting comprehensive encryption tests...\n');

    try {
      // Test 1: Basic encryption utilities
      await this.testEncryptionUtils();

      // Test 2: Key management
      await this.testKeyManagement();

      // Test 3: Field encryption service
      await this.testFieldEncryption();

      // Test 4: Model encryption integration
      await this.testModelEncryption();

      // Test 5: Performance tests
      await this.testEncryptionPerformance();

      // Test 6: Data integrity tests
      await this.testDataIntegrity();

      console.log('\n✅ All encryption tests passed successfully!');
    } catch (error) {
      console.error('\n❌ Encryption tests failed:', error);
      throw error;
    }
  }

  /**
   * Test basic encryption utilities
   */
  private async testEncryptionUtils(): Promise<void> {
    console.log('🔧 Testing encryption utilities...');

    // Test key generation
    const key = EncryptionUtils.generateKey();
    console.log(`  ✓ Generated key: ${key.length} bytes`);

    // Test string encryption/decryption
    const plaintext = 'This is sensitive user data';
    const encrypted = EncryptionUtils.encryptToString(plaintext, key);
    const decrypted = EncryptionUtils.decryptFromString(encrypted, key);
    
    if (decrypted !== plaintext) {
      throw new Error('String encryption/decryption failed');
    }
    console.log('  ✓ String encryption/decryption works');

    // Test JSON encryption/decryption
    const jsonData = { name: 'John Doe', email: 'john@example.com', age: 30 };
    const encryptedJson = EncryptionUtils.encryptJSON(jsonData, key);
    const decryptedJson = EncryptionUtils.decryptJSON(encryptedJson, key);
    
    if (JSON.stringify(decryptedJson) !== JSON.stringify(jsonData)) {
      throw new Error('JSON encryption/decryption failed');
    }
    console.log('  ✓ JSON encryption/decryption works');

    // Test HMAC generation/verification
    const data = 'test data';
    const hmac = EncryptionUtils.generateHMAC(data, key);
    const isValid = EncryptionUtils.verifyHMAC(data, key, hmac);
    
    if (!isValid) {
      throw new Error('HMAC generation/verification failed');
    }
    console.log('  ✓ HMAC generation/verification works');

    console.log('✅ Encryption utilities tests passed\n');
  }

  /**
   * Test key management service
   */
  private async testKeyManagement(): Promise<void> {
    console.log('🔑 Testing key management...');

    // Initialize keys
    await this.keyManager.initializeDefaultKeys();
    console.log('  ✓ Default keys initialized');

    // Test key generation
    const keyId = await this.keyManager.generateKey('data');
    console.log(`  ✓ Generated key: ${keyId}`);

    // Test key retrieval
    const key = await this.keyManager.getKey(keyId);
    console.log(`  ✓ Retrieved key: ${key.length} bytes`);

    // Test active key retrieval
    const activeKeyId = await this.keyManager.getActiveKeyId('data');
    console.log(`  ✓ Active key ID: ${activeKeyId}`);

    // Test key statistics
    const stats = await this.keyManager.getKeyStatistics();
    console.log(`  ✓ Key statistics: ${stats.active} active, ${stats.total} total`);

    console.log('✅ Key management tests passed\n');
  }

  /**
   * Test field encryption service
   */
  private async testFieldEncryption(): Promise<void> {
    console.log('🔐 Testing field encryption service...');

    // Test single field encryption
    const testData = 'sensitive user information';
    const encryptedField = await this.fieldEncryption.encryptField(testData);
    
    console.log(`  ✓ Encrypted field: ${encryptedField.keyId}`);

    // Test field decryption
    const decryptedData = await this.fieldEncryption.decryptField(encryptedField);
    
    if (decryptedData !== testData) {
      throw new Error('Field encryption/decryption failed');
    }
    console.log('  ✓ Field decryption works');

    // Test multiple fields encryption
    const userData = {
      name: 'John Doe',
      email: 'john@example.com',
      bio: 'Software developer'
    };
    
    const encryptedData = await this.fieldEncryption.encryptFields(
      userData, 
      ['name', 'email', 'bio']
    );
    
    console.log('  ✓ Multiple fields encrypted');

    // Test multiple fields decryption
    const decryptedUserData = await this.fieldEncryption.decryptFields(
      encryptedData,
      ['name', 'email', 'bio']
    );
    
    if (decryptedUserData.name !== userData.name ||
        decryptedUserData.email !== userData.email ||
        decryptedUserData.bio !== userData.bio) {
      throw new Error('Multiple fields encryption/decryption failed');
    }
    console.log('  ✓ Multiple fields decryption works');

    // Test field integrity validation
    const isValid = await this.fieldEncryption.validateFieldIntegrity(encryptedField);
    if (!isValid) {
      throw new Error('Field integrity validation failed');
    }
    console.log('  ✓ Field integrity validation works');

    console.log('✅ Field encryption service tests passed\n');
  }

  /**
   * Test model encryption integration
   */
  private async testModelEncryption(): Promise<void> {
    console.log('👤 Testing model encryption integration...');

    // Test User model encryption
    const testUser = new User({
      name: 'Test User',
      email: 'test@example.com',
      dateOfBirth: new Date('1990-01-01'),
      bio: 'This is a test bio',
      interests: ['coding', 'music'],
      gender: 'Male',
      location: {
        type: 'Point',
        coordinates: [-122.4194, 37.7749]
      },
      height: '6ft',
      weight: '180lbs',
      hometown: 'San Francisco',
      job: 'Software Engineer',
      education: 'Computer Science',
      lookingFor: ['Life partner'],
      drinking: 'Socially',
      smoking: 'Nope',
      kids: 'Maybe someday',
      zodiac: 'Capricorn',
      religion: 'Spiritual-ish'
    });

    // Test encryption on save
    await testUser.encryptSensitiveFields();
    console.log('  ✓ User sensitive fields encrypted');

    // Verify fields are encrypted
    if (!testUser.isFieldEncrypted('name') || 
        !testUser.isFieldEncrypted('email') ||
        !testUser.isFieldEncrypted('bio')) {
      throw new Error('User fields not properly encrypted');
    }
    console.log('  ✓ User encryption verification passed');

    // Test decryption
    await testUser.decryptSensitiveFields();
    if (testUser.name !== 'Test User' || 
        testUser.email !== 'test@example.com') {
      throw new Error('User field decryption failed');
    }
    console.log('  ✓ User field decryption works');

    // Test Chat model encryption
    const testChat = new Chat({
      matchId: new mongoose.Types.ObjectId(),
      participants: [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()],
      messages: [{
        senderId: new mongoose.Types.ObjectId(),
        content: 'This is a secret message',
        messageType: 'text',
        timestamp: new Date(),
        status: 'sent'
      }],
      mode: 'swipeSizzle',
      encryptionKey: 'test-encryption-key'
    });

    await testChat.encryptSensitiveFields();
    console.log('  ✓ Chat sensitive fields encrypted');

    // Test Match model encryption
    const testMatch = new Match({
      userId: new mongoose.Types.ObjectId(),
      targetUserId: new mongoose.Types.ObjectId(),
      swipeType: 'like',
      mode: 'ninja',
      secretMessage: 'This is a secret message',
      encryptedMatch: 'encrypted-match-data'
    });

    await testMatch.encryptSensitiveFields();
    console.log('  ✓ Match sensitive fields encrypted');

    console.log('✅ Model encryption integration tests passed\n');
  }

  /**
   * Test encryption performance
   */
  private async testEncryptionPerformance(): Promise<void> {
    console.log('⚡ Testing encryption performance...');

    const testData = 'This is test data for performance testing';
    const iterations = 1000;

    // Test field encryption performance
    const startTime = Date.now();
    
    for (let i = 0; i < iterations; i++) {
      const encrypted = await this.fieldEncryption.encryptField(testData);
      await this.fieldEncryption.decryptField(encrypted);
    }
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    const opsPerSecond = Math.round((iterations * 2) / (duration / 1000));
    
    console.log(`  ✓ Performance: ${opsPerSecond} ops/sec (${iterations} encrypt+decrypt cycles)`);
    
    if (opsPerSecond < 100) {
      console.warn('  ⚠️  Performance warning: encryption is slower than expected');
    }

    console.log('✅ Performance tests completed\n');
  }

  /**
   * Test data integrity
   */
  private async testDataIntegrity(): Promise<void> {
    console.log('🔍 Testing data integrity...');

    // Test tampering detection
    const testData = 'sensitive data';
    const encryptedField = await this.fieldEncryption.encryptField(testData);
    
    // Tamper with the encrypted data
    const tamperedField = { ...encryptedField };
    tamperedField.data = tamperedField.data.slice(0, -2) + 'XX';
    
    try {
      await this.fieldEncryption.decryptField(tamperedField);
      throw new Error('Tampering detection failed - should have thrown error');
    } catch (error) {
      if (error instanceof Error && error.message.includes('Tampering detection failed')) {
        throw error;
      }
      console.log('  ✓ Tampering detection works');
    }

    // Test key rotation
    const originalKeyId = encryptedField.keyId;
    const newKeyId = await this.keyManager.generateKey('data');
    
    const reencryptedField = await this.fieldEncryption.reencryptField(
      encryptedField, 
      newKeyId
    );
    
    if (reencryptedField.keyId === originalKeyId) {
      throw new Error('Key rotation failed');
    }
    
    const decryptedAfterRotation = await this.fieldEncryption.decryptField(reencryptedField);
    if (decryptedAfterRotation !== testData) {
      throw new Error('Data integrity lost during key rotation');
    }
    
    console.log('  ✓ Key rotation maintains data integrity');

    console.log('✅ Data integrity tests passed\n');
  }
}

/**
 * CLI interface for encryption testing
 */
export async function runEncryptionTests(): Promise<void> {
  // Connect to database
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/dating-app-test';
  await mongoose.connect(mongoUri);

  const testService = new EncryptionTestService();

  try {
    await testService.runAllTests();
    console.log('🎉 All encryption tests completed successfully!');
  } catch (error) {
    console.error('💥 Encryption tests failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

// Run tests if called directly
if (require.main === module) {
  runEncryptionTests();
}

export default EncryptionTestService;