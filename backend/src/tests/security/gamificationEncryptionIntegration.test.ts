import request from 'supertest';
import express from 'express';
import { gamificationRoutes } from '../../routes/gamificationRoutes';
import { gamificationAdminRoutes } from '../../routes/gamificationAdminRoutes';
import { rewardsRoutes } from '../../routes/rewardsRoutes';
import { apiEncryptionService } from '../../services/security/encryption/apiEncryptionService';
import { pointsEncryptionService } from '../../services/security/encryption/pointsEncryptionService';
import { gamificationFraudMiddleware } from '../../middleware/security/gamificationFraudMiddleware';

describe('Gamification Encryption and Fraud Prevention Integration', () => {
  let app: express.Application;
  let authToken: string;
  let adminToken: string;

  beforeAll(async () => {
    // Setup test app
    app = express();
    app.use(express.json());
    
    // Mount routes
    app.use('/api/gamification', gamificationRoutes);
    app.use('/api/admin/gamification', gamificationAdminRoutes);
    app.use('/api/rewards', rewardsRoutes);

    // Mock authentication tokens
    authToken = 'mock-user-token';
    adminToken = 'mock-admin-token';

    // Initialize encryption service
    apiEncryptionService.generateNewKey();
  });

  describe('API Encryption Integration', () => {
    test('should encrypt gamification dashboard response', async () => {
      const response = await request(app)
        .get('/api/gamification/dashboard')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'application/json')
        .expect(200);

      // Verify response is encrypted
      expect(response.body.encrypted).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.keyId).toBeDefined();
      expect(response.body.signature).toBeDefined();
      
      // Verify encryption headers
      expect(response.headers['x-content-encrypted']).toBe('true');
      expect(response.headers['x-encryption-key-id']).toBeDefined();
    });

    test('should encrypt points balance response', async () => {
      const response = await request(app)
        .get('/api/gamification/balance')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'application/json')
        .expect(200);

      // Verify response is encrypted
      expect(response.body.encrypted).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.keyId).toBeDefined();
    });

    test('should handle encrypted purchase request', async () => {
      const purchaseData = {
        type: 'swipes',
        amount: 10,
        cost: 100
      };

      // Encrypt the request data
      const encryptedRequest = await apiEncryptionService.encryptResponse(purchaseData);

      const response = await request(app)
        .post('/api/gamification/purchase-swipes')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'application/json')
        .send({
          encryptedData: encryptedRequest.data,
          keyId: encryptedRequest.keyId,
          nonce: encryptedRequest.nonce,
          signature: encryptedRequest.signature
        })
        .expect(200);

      // Verify encrypted response
      expect(response.body.encrypted).toBe(true);
      expect(response.body.success).toBe(true);
    });

    test('should encrypt admin gamification overview', async () => {
      const response = await request(app)
        .get('/api/admin/gamification/overview')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .expect(200);

      // Verify response is encrypted with admin-level encryption
      expect(response.body.encrypted).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.keyId).toBeDefined();
    });

    test('should encrypt rewards profile response', async () => {
      const response = await request(app)
        .get('/api/rewards/profile')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'application/json')
        .expect(200);

      // Verify response is encrypted
      expect(response.body.encrypted).toBe(true);
      expect(response.body.data).toBeDefined();
    });
  });

  describe('Fraud Prevention Integration', () => {
    test('should validate legitimate points earning transaction', async () => {
      const response = await request(app)
        .post('/api/gamification/login-reward')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'application/json')
        .send({})
        .expect(200);

      expect(response.body.success).toBe(true);
    });

    test('should block suspicious points earning activity', async () => {
      // Simulate rapid successive login reward attempts
      const promises = Array(10).fill(null).map(() =>
        request(app)
          .post('/api/gamification/login-reward')
          .set('Authorization', `Bearer ${authToken}`)
          .set('Content-Type', 'application/json')
          .send({})
      );

      const responses = await Promise.all(promises);
      
      // Some requests should be rate limited
      const rateLimitedResponses = responses.filter(r => r.status === 429);
      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });

    test('should validate points spending transaction', async () => {
      const purchaseData = {
        type: 'swipes',
        amount: 5,
        cost: 50
      };

      const response = await request(app)
        .post('/api/gamification/purchase-swipes')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'application/json')
        .send(purchaseData)
        .expect(200);

      expect(response.body.success).toBe(true);
    });

    test('should block excessive points spending', async () => {
      const largeSpendingData = {
        type: 'swipes',
        amount: 1000, // Excessive amount
        cost: 10000
      };

      const response = await request(app)
        .post('/api/gamification/purchase-swipes')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'application/json')
        .send(largeSpendingData)
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('GAMIFICATION_ACTIVITY_BLOCKED');
    });

    test('should allow admin operations with bypass', async () => {
      const awardData = {
        userId: 'test-user-id',
        amount: 500,
        reason: 'Admin award'
      };

      const response = await request(app)
        .post('/api/admin/gamification/users/test-user-id/award-points')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(awardData)
        .expect(200);

      expect(response.body.success).toBe(true);
    });

    test('should enforce rate limits on rewards endpoints', async () => {
      // Make multiple rapid requests to rewards endpoints
      const promises = Array(20).fill(null).map(() =>
        request(app)
          .get('/api/rewards/profile')
          .set('Authorization', `Bearer ${authToken}`)
      );

      const responses = await Promise.all(promises);
      
      // Some requests should be rate limited
      const rateLimitedResponses = responses.filter(r => r.status === 429);
      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });
  });

  describe('Points Encryption Service', () => {
    test('should encrypt and decrypt points transaction', async () => {
      const transactionData = {
        userId: 'test-user-id',
        amount: 100,
        type: 'earn' as const,
        reason: 'Challenge completion',
        category: 'challenge',
        source: 'gamification',
        metadata: { challengeId: 'challenge-123' }
      };

      // Encrypt transaction
      const encrypted = await pointsEncryptionService.encryptPointsTransaction(transactionData);
      
      expect(encrypted.encryptedAmount).toBeDefined();
      expect(encrypted.encryptedReason).toBeDefined();
      expect(encrypted.encryptedMetadata).toBeDefined();
      expect(encrypted.keyId).toBeDefined();
      expect(encrypted.signature).toBeDefined();

      // Decrypt transaction
      const decrypted = await pointsEncryptionService.decryptPointsTransaction(
        encrypted,
        transactionData.userId,
        transactionData.type
      );

      expect(decrypted.amount).toBe(transactionData.amount);
      expect(decrypted.reason).toBe(transactionData.reason);
      expect(decrypted.metadata).toEqual(transactionData.metadata);
    });

    test('should validate transaction integrity', async () => {
      const transactionData = {
        userId: 'test-user-id',
        amount: 50,
        type: 'spend' as const,
        reason: 'Swipe purchase',
        category: 'purchase',
        source: 'gamification'
      };

      const encrypted = await pointsEncryptionService.encryptPointsTransaction(transactionData);
      const isValid = await pointsEncryptionService.validateTransactionIntegrity(encrypted, transactionData);

      expect(isValid).toBe(true);
    });

    test('should detect tampered transaction data', async () => {
      const transactionData = {
        userId: 'test-user-id',
        amount: 50,
        type: 'spend' as const,
        reason: 'Swipe purchase',
        category: 'purchase',
        source: 'gamification'
      };

      const encrypted = await pointsEncryptionService.encryptPointsTransaction(transactionData);
      
      // Tamper with the encrypted amount
      encrypted.encryptedAmount = 'tampered-data';

      const isValid = await pointsEncryptionService.validateTransactionIntegrity(encrypted, transactionData);

      expect(isValid).toBe(false);
    });

    test('should encrypt points balance', async () => {
      const balance = {
        currentPoints: 500,
        totalEarned: 1000,
        totalSpent: 500,
        pendingPoints: 50
      };

      const encryptedBalance = await pointsEncryptionService.encryptPointsBalance(balance);
      
      expect(encryptedBalance).toBeDefined();
      expect(typeof encryptedBalance).toBe('string');
    });

    test('should encrypt gamification dashboard', async () => {
      const dashboardData = {
        points: { current: 500, total: 1000 },
        streaks: { login: 5, challenge: 3 },
        challenges: [{ id: '1', name: 'Daily Login', progress: 80 }],
        achievements: [{ id: '1', name: 'First Login', earned: true }],
        leaderboard: [{ userId: 'user1', points: 1000, rank: 1 }]
      };

      const encrypted = await pointsEncryptionService.encryptGamificationDashboard(dashboardData);
      
      expect(encrypted.success).toBe(true);
      expect(encrypted.data.encryptedTransaction).toBeDefined();
      expect(encrypted.data.encryptedBalance).toBeDefined();
      expect(encrypted.keyId).toBeDefined();
      expect(encrypted.signature).toBeDefined();
    });
  });

  describe('Security Headers and Configuration', () => {
    test('should include security headers in responses', async () => {
      const response = await request(app)
        .get('/api/gamification/dashboard')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.headers['x-encryption-supported']).toBe('true');
      expect(response.headers['x-encryption-version']).toBe('1.0');
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBe('DENY');
      expect(response.headers['strict-transport-security']).toBeDefined();
    });

    test('should handle encryption service errors gracefully', async () => {
      // Mock encryption service failure
      const originalEncrypt = apiEncryptionService.encryptResponse;
      apiEncryptionService.encryptResponse = jest.fn().mockRejectedValue(new Error('Encryption failed'));

      const response = await request(app)
        .get('/api/gamification/balance')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('ENC_002');

      // Restore original function
      apiEncryptionService.encryptResponse = originalEncrypt;
    });

    test('should provide encryption statistics', () => {
      const stats = pointsEncryptionService.getEncryptionStats();
      
      expect(stats.algorithm).toBe('aes-256-gcm');
      expect(stats.keySize).toBe(32);
      expect(typeof stats.activeTransactions).toBe('number');
      expect(typeof stats.encryptionErrors).toBe('number');
      expect(typeof stats.decryptionErrors).toBe('number');
    });
  });

  describe('Error Handling and Edge Cases', () => {
    test('should handle missing user ID in fraud prevention', async () => {
      const response = await request(app)
        .post('/api/gamification/login-reward')
        .set('Content-Type', 'application/json')
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('USER_ID_REQUIRED');
    });

    test('should handle invalid encryption key', async () => {
      const invalidEncryptedData = {
        encryptedData: 'invalid-data',
        keyId: 'invalid-key-id',
        nonce: 'invalid-nonce',
        signature: 'invalid-signature'
      };

      const response = await request(app)
        .post('/api/gamification/purchase-swipes')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'application/json')
        .send(invalidEncryptedData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('ENC_001');
    });

    test('should handle gamification account not enabled', async () => {
      // Mock user without gamification profile
      const response = await request(app)
        .get('/api/rewards/profile')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('GAMIFICATION_NOT_ENABLED');
    });
  });
});