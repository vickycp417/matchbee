import { ApiEncryptionService, EncryptedResponse } from '../../services/security/encryption/apiEncryptionService';
import { apiEncryptionMiddleware, EncryptedRequest, requireEncryption, getEncryptionStatus } from '../../middleware/security/apiEncryptionMiddleware';
import express, { Request, Response } from 'express';
import request from 'supertest';
import crypto from 'crypto';

describe('API Encryption Service', () => {
  let encryptionService: ApiEncryptionService;

  beforeEach(() => {
    encryptionService = new ApiEncryptionService({
      algorithm: 'aes-256-gcm',
      keySize: 32,
      rotationInterval: 60000, // 1 minute for testing
      maxKeys: 3
    });
  });

  describe('Key Management', () => {
    test('should generate initial key on creation', () => {
      const keyId = encryptionService.getActiveKeyId();
      expect(keyId).toBeDefined();
      expect(typeof keyId).toBe('string');
    });

    test('should generate new keys with unique IDs', () => {
      const keyId1 = encryptionService.generateNewKey();
      const keyId2 = encryptionService.generateNewKey();
      
      expect(keyId1).not.toBe(keyId2);
      expect(encryptionService.isValidKey(keyId1)).toBe(true);
      expect(encryptionService.isValidKey(keyId2)).toBe(true);
    });

    test('should rotate keys and maintain old keys for decryption', async () => {
      const originalKeyId = encryptionService.getActiveKeyId();
      
      await encryptionService.rotateKeys();
      
      const newKeyId = encryptionService.getActiveKeyId();
      expect(newKeyId).not.toBe(originalKeyId);
      expect(encryptionService.isValidKey(originalKeyId)).toBe(true); // Should still be valid for decryption
      expect(encryptionService.isValidKey(newKeyId)).toBe(true);
    });

    test('should limit maximum number of keys', () => {
      const maxKeys = 3;
      const service = new ApiEncryptionService({ maxKeys });
      
      // Generate more keys than the limit
      for (let i = 0; i < maxKeys + 2; i++) {
        service.generateNewKey();
      }
      
      const stats = service.getStats();
      expect(stats.totalKeys).toBeLessThanOrEqual(maxKeys);
    });

    test('should provide encryption statistics', () => {
      const stats = encryptionService.getStats();
      
      expect(stats).toHaveProperty('totalKeys');
      expect(stats).toHaveProperty('activeKeys');
      expect(stats).toHaveProperty('rotatingKeys');
      expect(stats).toHaveProperty('expiredKeys');
      expect(stats).toHaveProperty('activeKeyId');
      
      expect(typeof stats.totalKeys).toBe('number');
      expect(typeof stats.activeKeys).toBe('number');
      expect(stats.activeKeyId).toBe(encryptionService.getActiveKeyId());
    });
  });

  describe('Data Encryption/Decryption', () => {
    test('should encrypt and decrypt simple data correctly', async () => {
      const testData = { message: 'Hello, World!', userId: '12345' };
      
      const encrypted = await encryptionService.encryptResponse(testData);
      expect(encrypted).toHaveProperty('data');
      expect(encrypted).toHaveProperty('keyId');
      expect(encrypted).toHaveProperty('timestamp');
      expect(encrypted).toHaveProperty('signature');
      expect(encrypted).toHaveProperty('nonce');
      
      const decrypted = await encryptionService.decryptRequest(
        encrypted.data,
        encrypted.keyId,
        encrypted.nonce,
        encrypted.signature
      );
      
      expect(decrypted).toEqual(testData);
    });

    test('should encrypt and decrypt complex nested data', async () => {
      const complexData = {
        user: {
          id: '12345',
          profile: {
            name: 'John Doe',
            email: 'john@example.com',
            preferences: {
              ageRange: [25, 35],
              interests: ['music', 'travel', 'cooking']
            }
          }
        },
        metadata: {
          timestamp: Date.now(),
          version: '1.0',
          encrypted: true
        }
      };
      
      const encrypted = await encryptionService.encryptResponse(complexData);
      const decrypted = await encryptionService.decryptRequest(
        encrypted.data,
        encrypted.keyId,
        encrypted.nonce,
        encrypted.signature
      );
      
      expect(decrypted).toEqual(complexData);
    });

    test('should handle empty and null data', async () => {
      const testCases = [
        {},
        { empty: null },
        { array: [] },
        { nested: { empty: {} } }
      ];
      
      for (const testData of testCases) {
        const encrypted = await encryptionService.encryptResponse(testData);
        const decrypted = await encryptionService.decryptRequest(
          encrypted.data,
          encrypted.keyId,
          encrypted.nonce,
          encrypted.signature
        );
        
        expect(decrypted).toEqual(testData);
      }
    });

    test('should fail decryption with wrong key', async () => {
      const testData = { secret: 'confidential' };
      const encrypted = await encryptionService.encryptResponse(testData);
      
      // Generate a different key
      const wrongKeyId = encryptionService.generateNewKey();
      
      await expect(
        encryptionService.decryptRequest(
          encrypted.data,
          wrongKeyId,
          encrypted.nonce,
          encrypted.signature
        )
      ).rejects.toThrow('Decryption failed');
    });

    test('should fail decryption with tampered data', async () => {
      const testData = { secret: 'confidential' };
      const encrypted = await encryptionService.encryptResponse(testData);
      
      // Tamper with the encrypted data
      const tamperedData = encrypted.data.slice(0, -4) + 'XXXX';
      
      await expect(
        encryptionService.decryptRequest(
          tamperedData,
          encrypted.keyId,
          encrypted.nonce,
          encrypted.signature
        )
      ).rejects.toThrow('Decryption failed');
    });

    test('should fail decryption with invalid signature', async () => {
      const testData = { secret: 'confidential' };
      const encrypted = await encryptionService.encryptResponse(testData);
      
      // Use wrong signature
      const wrongSignature = crypto.randomBytes(32).toString('hex');
      
      await expect(
        encryptionService.decryptRequest(
          encrypted.data,
          encrypted.keyId,
          encrypted.nonce,
          wrongSignature
        )
      ).rejects.toThrow('Invalid signature');
    });

    test('should handle large data payloads', async () => {
      // Create a large data payload (1MB)
      const largeData = {
        users: Array.from({ length: 1000 }, (_, i) => ({
          id: `user_${i}`,
          name: `User ${i}`,
          email: `user${i}@example.com`,
          profile: {
            bio: 'A'.repeat(1000), // 1KB bio per user
            interests: Array.from({ length: 10 }, (_, j) => `interest_${j}`)
          }
        }))
      };
      
      const startTime = Date.now();
      const encrypted = await encryptionService.encryptResponse(largeData);
      const encryptionTime = Date.now() - startTime;
      
      const decryptStartTime = Date.now();
      const decrypted = await encryptionService.decryptRequest(
        encrypted.data,
        encrypted.keyId,
        encrypted.nonce,
        encrypted.signature
      );
      const decryptionTime = Date.now() - decryptStartTime;
      
      expect(decrypted).toEqual(largeData);
      
      // Performance assertions (should complete within reasonable time)
      expect(encryptionTime).toBeLessThan(5000); // 5 seconds
      expect(decryptionTime).toBeLessThan(5000); // 5 seconds
      
      console.log(`Large data encryption: ${encryptionTime}ms, decryption: ${decryptionTime}ms`);
    });
  });

  describe('Security Features', () => {
    test('should generate unique nonces for each encryption', async () => {
      const testData = { message: 'test' };
      
      const encrypted1 = await encryptionService.encryptResponse(testData);
      const encrypted2 = await encryptionService.encryptResponse(testData);
      
      expect(encrypted1.nonce).not.toBe(encrypted2.nonce);
      expect(encrypted1.data).not.toBe(encrypted2.data); // Different nonces should produce different ciphertext
    });

    test('should include timestamp in encrypted response', async () => {
      const testData = { message: 'test' };
      const beforeEncryption = Date.now();
      
      const encrypted = await encryptionService.encryptResponse(testData);
      const afterEncryption = Date.now();
      
      expect(encrypted.timestamp).toBeGreaterThanOrEqual(beforeEncryption);
      expect(encrypted.timestamp).toBeLessThanOrEqual(afterEncryption);
    });

    test('should validate key existence before operations', async () => {
      const nonExistentKeyId = 'non-existent-key-id';
      
      expect(encryptionService.isValidKey(nonExistentKeyId)).toBe(false);
      
      await expect(
        encryptionService.decryptRequest('data', nonExistentKeyId, 'nonce')
      ).rejects.toThrow('Encryption key not found');
    });

    test('should handle concurrent encryption operations', async () => {
      const testData = { message: 'concurrent test' };
      const concurrentOperations = 10;
      
      const promises = Array.from({ length: concurrentOperations }, () =>
        encryptionService.encryptResponse(testData)
      );
      
      const results = await Promise.all(promises);
      
      // All operations should succeed
      expect(results).toHaveLength(concurrentOperations);
      
      // All should have unique nonces
      const nonces = results.map(r => r.nonce);
      const uniqueNonces = new Set(nonces);
      expect(uniqueNonces.size).toBe(concurrentOperations);
      
      // All should decrypt correctly
      for (const encrypted of results) {
        const decrypted = await encryptionService.decryptRequest(
          encrypted.data,
          encrypted.keyId,
          encrypted.nonce,
          encrypted.signature
        );
        expect(decrypted).toEqual(testData);
      }
    });
  });

  describe('Error Handling', () => {
    test('should handle invalid JSON data gracefully', async () => {
      // Create a circular reference that can't be JSON.stringified
      const circularData: any = { name: 'test' };
      circularData.self = circularData;
      
      await expect(
        encryptionService.encryptResponse(circularData)
      ).rejects.toThrow('Encryption failed');
    });

    test('should handle malformed encrypted data', async () => {
      const keyId = encryptionService.getActiveKeyId();
      
      await expect(
        encryptionService.decryptRequest('invalid:data:format', keyId, 'nonce')
      ).rejects.toThrow('Decryption failed');
      
      await expect(
        encryptionService.decryptRequest('invaliddata', keyId, 'nonce')
      ).rejects.toThrow('Invalid encrypted data format');
    });

    test('should handle invalid nonce format', async () => {
      const testData = { message: 'test' };
      const encrypted = await encryptionService.encryptResponse(testData);
      
      await expect(
        encryptionService.decryptRequest(
          encrypted.data,
          encrypted.keyId,
          'invalid-nonce',
          encrypted.signature
        )
      ).rejects.toThrow('Decryption failed');
    });
  });
});

describe('API Encryption Middleware', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
  });

  describe('Request/Response Encryption', () => {
    test('should encrypt API responses by default', async () => {
      app.use(apiEncryptionMiddleware());
      app.get('/test', (req, res) => {
        res.json({ message: 'Hello, World!' });
      });

      const response = await request(app)
        .get('/test')
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('keyId');
      expect(response.body).toHaveProperty('signature');
      expect(response.body).toHaveProperty('nonce');
      expect(response.headers['x-content-encrypted']).toBe('true');
    });

    test('should skip encryption for configured routes', async () => {
      app.use(apiEncryptionMiddleware({
        skipRoutes: ['/health', '/public']
      }));
      
      app.get('/health', (req, res) => {
        res.json({ status: 'ok' });
      });
      
      app.get('/private', (req, res) => {
        res.json({ secret: 'data' });
      });

      // Health endpoint should not be encrypted
      const healthResponse = await request(app)
        .get('/health')
        .expect(200);
      
      expect(healthResponse.body).toEqual({ status: 'ok' });
      expect(healthResponse.body).not.toHaveProperty('encrypted');

      // Private endpoint should be encrypted
      const privateResponse = await request(app)
        .get('/private')
        .expect(200);
      
      expect(privateResponse.body).toHaveProperty('encrypted', true);
    });

    test('should skip encryption for configured HTTP methods', async () => {
      app.use(apiEncryptionMiddleware({
        skipMethods: ['OPTIONS', 'HEAD']
      }));
      
      app.options('/test', (req, res) => {
        res.json({ methods: ['GET', 'POST'] });
      });

      const response = await request(app)
        .options('/test')
        .expect(200);

      expect(response.body).toEqual({ methods: ['GET', 'POST'] });
      expect(response.body).not.toHaveProperty('encrypted');
    });

    test('should handle encrypted request data', async () => {
      const encryptionService = new ApiEncryptionService();
      const testData = { userId: '12345', action: 'update_profile' };
      
      const encrypted = await encryptionService.encryptResponse(testData);
      
      app.use(apiEncryptionMiddleware());
      app.post('/test', (req: EncryptedRequest, res) => {
        res.json({ received: req.body, encrypted: req.encryptionEnabled });
      });

      const response = await request(app)
        .post('/test')
        .send({
          encryptedData: encrypted.data,
          keyId: encrypted.keyId,
          nonce: encrypted.nonce,
          signature: encrypted.signature
        })
        .expect(200);

      // Response should be encrypted
      expect(response.body).toHaveProperty('encrypted', true);
      
      // Decrypt the response to verify the request was processed correctly
      const decryptedResponse = await encryptionService.decryptRequest(
        response.body.data,
        response.body.keyId,
        response.body.nonce,
        response.body.signature
      );
      
      expect(decryptedResponse.received).toEqual(testData);
      expect(decryptedResponse.encrypted).toBe(true);
    });

    test('should add security headers to encrypted responses', async () => {
      app.use(apiEncryptionMiddleware());
      app.get('/test', (req, res) => {
        res.json({ data: 'test' });
      });

      const response = await request(app)
        .get('/test')
        .expect(200);

      expect(response.headers['x-content-encrypted']).toBe('true');
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBe('DENY');
      expect(response.headers['strict-transport-security']).toContain('max-age=31536000');
    });

    test('should not encrypt error responses', async () => {
      app.use(apiEncryptionMiddleware());
      app.get('/error', (req, res) => {
        res.status(400).json({ error: 'Bad Request' });
      });

      const response = await request(app)
        .get('/error')
        .expect(400);

      expect(response.body).toEqual({ error: 'Bad Request' });
      expect(response.body).not.toHaveProperty('encrypted');
    });

    test('should handle encryption failures gracefully', async () => {
      // Mock the encryption service to throw an error
      const originalEncryptResponse = ApiEncryptionService.prototype.encryptResponse;
      ApiEncryptionService.prototype.encryptResponse = jest.fn().mockRejectedValue(new Error('Encryption failed'));

      app.use(apiEncryptionMiddleware());
      app.get('/test', (req, res) => {
        res.json({ data: 'test' });
      });

      const response = await request(app)
        .get('/test')
        .expect(200);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('ENC_002');

      // Restore original method
      ApiEncryptionService.prototype.encryptResponse = originalEncryptResponse;
    });
  });

  describe('Encryption Requirement Middleware', () => {
    test('should require encryption for non-GET requests', async () => {
      app.use(apiEncryptionMiddleware());
      app.use(requireEncryption());
      
      app.post('/test', (req, res) => {
        res.json({ success: true });
      });

      const response = await request(app)
        .post('/test')
        .send({ data: 'unencrypted' })
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.error.code).toBe('ENC_004');
    });

    test('should allow GET requests without encryption', async () => {
      app.use(apiEncryptionMiddleware());
      app.use(requireEncryption());
      
      app.get('/test', (req, res) => {
        res.json({ success: true });
      });

      const response = await request(app)
        .get('/test')
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);
    });
  });

  describe('Encryption Status', () => {
    test('should provide encryption status information', () => {
      const status = getEncryptionStatus();
      
      expect(status).toHaveProperty('service');
      expect(status).toHaveProperty('timestamp');
      expect(status.service).toHaveProperty('totalKeys');
      expect(status.service).toHaveProperty('activeKeys');
      expect(status.service).toHaveProperty('activeKeyId');
    });
  });
});