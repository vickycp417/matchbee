import { ApiEncryptionService } from '../../services/security/encryption/apiEncryptionService';
import { apiEncryptionMiddleware } from '../../middleware/security/apiEncryptionMiddleware';
import express from 'express';
import request from 'supertest';

describe('API Encryption Performance Benchmarks', () => {
  let encryptionService: ApiEncryptionService;

  beforeEach(() => {
    encryptionService = new ApiEncryptionService();
  });

  describe('Encryption Performance', () => {
    test('should encrypt small payloads within performance threshold', async () => {
      const smallPayload = {
        userId: '12345',
        action: 'login',
        timestamp: Date.now()
      };

      const iterations = 1000;
      const startTime = process.hrtime.bigint();

      for (let i = 0; i < iterations; i++) {
        await encryptionService.encryptResponse(smallPayload);
      }

      const endTime = process.hrtime.bigint();
      const totalTimeMs = Number(endTime - startTime) / 1000000;
      const avgTimeMs = totalTimeMs / iterations;

      console.log(`Small payload encryption: ${avgTimeMs.toFixed(2)}ms average over ${iterations} iterations`);
      
      // Should encrypt small payloads in under 5ms on average
      expect(avgTimeMs).toBeLessThan(5);
    });

    test('should encrypt medium payloads within performance threshold', async () => {
      const mediumPayload = {
        user: {
          id: '12345',
          profile: {
            name: 'John Doe',
            email: 'john@example.com',
            bio: 'A'.repeat(1000), // 1KB bio
            interests: Array.from({ length: 50 }, (_, i) => `interest_${i}`),
            photos: Array.from({ length: 10 }, (_, i) => ({
              id: `photo_${i}`,
              url: `https://example.com/photo_${i}.jpg`,
              metadata: { size: 1024 * 100, type: 'image/jpeg' }
            }))
          }
        },
        matches: Array.from({ length: 100 }, (_, i) => ({
          id: `match_${i}`,
          score: Math.random(),
          timestamp: Date.now() - i * 1000
        }))
      };

      const iterations = 100;
      const startTime = process.hrtime.bigint();

      for (let i = 0; i < iterations; i++) {
        await encryptionService.encryptResponse(mediumPayload);
      }

      const endTime = process.hrtime.bigint();
      const totalTimeMs = Number(endTime - startTime) / 1000000;
      const avgTimeMs = totalTimeMs / iterations;

      console.log(`Medium payload encryption: ${avgTimeMs.toFixed(2)}ms average over ${iterations} iterations`);
      
      // Should encrypt medium payloads in under 20ms on average
      expect(avgTimeMs).toBeLessThan(20);
    });

    test('should encrypt large payloads within performance threshold', async () => {
      const largePayload = {
        users: Array.from({ length: 1000 }, (_, i) => ({
          id: `user_${i}`,
          name: `User ${i}`,
          email: `user${i}@example.com`,
          profile: {
            bio: 'A'.repeat(500),
            interests: Array.from({ length: 20 }, (_, j) => `interest_${j}`),
            photos: Array.from({ length: 5 }, (_, k) => ({
              id: `photo_${k}`,
              url: `https://example.com/user_${i}_photo_${k}.jpg`
            }))
          }
        }))
      };

      const iterations = 10;
      const startTime = process.hrtime.bigint();

      for (let i = 0; i < iterations; i++) {
        await encryptionService.encryptResponse(largePayload);
      }

      const endTime = process.hrtime.bigint();
      const totalTimeMs = Number(endTime - startTime) / 1000000;
      const avgTimeMs = totalTimeMs / iterations;

      console.log(`Large payload encryption: ${avgTimeMs.toFixed(2)}ms average over ${iterations} iterations`);
      
      // Should encrypt large payloads in under 100ms on average
      expect(avgTimeMs).toBeLessThan(100);
    });
  });

  describe('Decryption Performance', () => {
    test('should decrypt small payloads within performance threshold', async () => {
      const smallPayload = {
        userId: '12345',
        action: 'login',
        timestamp: Date.now()
      };

      // Pre-encrypt the payload
      const encrypted = await encryptionService.encryptResponse(smallPayload);

      const iterations = 1000;
      const startTime = process.hrtime.bigint();

      for (let i = 0; i < iterations; i++) {
        await encryptionService.decryptRequest(
          encrypted.data,
          encrypted.keyId,
          encrypted.nonce,
          encrypted.signature
        );
      }

      const endTime = process.hrtime.bigint();
      const totalTimeMs = Number(endTime - startTime) / 1000000;
      const avgTimeMs = totalTimeMs / iterations;

      console.log(`Small payload decryption: ${avgTimeMs.toFixed(2)}ms average over ${iterations} iterations`);
      
      // Should decrypt small payloads in under 5ms on average
      expect(avgTimeMs).toBeLessThan(5);
    });

    test('should decrypt medium payloads within performance threshold', async () => {
      const mediumPayload = {
        user: {
          id: '12345',
          profile: {
            name: 'John Doe',
            email: 'john@example.com',
            bio: 'A'.repeat(1000),
            interests: Array.from({ length: 50 }, (_, i) => `interest_${i}`)
          }
        }
      };

      const encrypted = await encryptionService.encryptResponse(mediumPayload);

      const iterations = 100;
      const startTime = process.hrtime.bigint();

      for (let i = 0; i < iterations; i++) {
        await encryptionService.decryptRequest(
          encrypted.data,
          encrypted.keyId,
          encrypted.nonce,
          encrypted.signature
        );
      }

      const endTime = process.hrtime.bigint();
      const totalTimeMs = Number(endTime - startTime) / 1000000;
      const avgTimeMs = totalTimeMs / iterations;

      console.log(`Medium payload decryption: ${avgTimeMs.toFixed(2)}ms average over ${iterations} iterations`);
      
      // Should decrypt medium payloads in under 20ms on average
      expect(avgTimeMs).toBeLessThan(20);
    });
  });

  describe('End-to-End API Performance', () => {
    test('should handle encrypted API requests within performance threshold', async () => {
      const app = express();
      app.use(express.json());
      app.use(apiEncryptionMiddleware());
      
      app.post('/api/test', (req, res) => {
        res.json({ 
          received: req.body,
          processed: true,
          timestamp: Date.now()
        });
      });

      const testPayload = {
        userId: '12345',
        data: {
          action: 'update_profile',
          changes: {
            bio: 'Updated bio',
            interests: ['music', 'travel']
          }
        }
      };

      // Pre-encrypt the payload
      const encrypted = await encryptionService.encryptResponse(testPayload);

      const iterations = 50;
      const startTime = process.hrtime.bigint();

      for (let i = 0; i < iterations; i++) {
        await request(app)
          .post('/api/test')
          .send({
            encryptedData: encrypted.data,
            keyId: encrypted.keyId,
            nonce: encrypted.nonce,
            signature: encrypted.signature
          })
          .expect(200);
      }

      const endTime = process.hrtime.bigint();
      const totalTimeMs = Number(endTime - startTime) / 1000000;
      const avgTimeMs = totalTimeMs / iterations;

      console.log(`End-to-end encrypted API: ${avgTimeMs.toFixed(2)}ms average over ${iterations} iterations`);
      
      // Should handle encrypted API requests in under 50ms on average
      expect(avgTimeMs).toBeLessThan(50);
    });

    test('should handle concurrent encrypted requests efficiently', async () => {
      const app = express();
      app.use(express.json());
      app.use(apiEncryptionMiddleware());
      
      app.post('/api/concurrent', (req, res) => {
        res.json({ 
          id: Math.random().toString(36),
          processed: true 
        });
      });

      const testPayload = { action: 'concurrent_test' };
      const encrypted = await encryptionService.encryptResponse(testPayload);

      const concurrentRequests = 20;
      const startTime = process.hrtime.bigint();

      const promises = Array.from({ length: concurrentRequests }, () =>
        request(app)
          .post('/api/concurrent')
          .send({
            encryptedData: encrypted.data,
            keyId: encrypted.keyId,
            nonce: encrypted.nonce,
            signature: encrypted.signature
          })
          .expect(200)
      );

      const responses = await Promise.all(promises);

      const endTime = process.hrtime.bigint();
      const totalTimeMs = Number(endTime - startTime) / 1000000;
      const avgTimeMs = totalTimeMs / concurrentRequests;

      console.log(`Concurrent encrypted requests: ${avgTimeMs.toFixed(2)}ms average for ${concurrentRequests} concurrent requests`);
      
      // All requests should succeed
      expect(responses).toHaveLength(concurrentRequests);
      responses.forEach(response => {
        expect(response.body).toHaveProperty('encrypted', true);
      });

      // Should handle concurrent requests efficiently (under 100ms average)
      expect(avgTimeMs).toBeLessThan(100);
    });
  });

  describe('Memory Usage', () => {
    test('should not cause memory leaks during encryption operations', async () => {
      const testPayload = {
        data: Array.from({ length: 1000 }, (_, i) => ({
          id: i,
          value: `test_${i}`,
          timestamp: Date.now()
        }))
      };

      const initialMemory = process.memoryUsage();
      
      // Perform many encryption operations
      for (let i = 0; i < 100; i++) {
        const encrypted = await encryptionService.encryptResponse(testPayload);
        await encryptionService.decryptRequest(
          encrypted.data,
          encrypted.keyId,
          encrypted.nonce,
          encrypted.signature
        );
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      const memoryIncreaseMB = memoryIncrease / (1024 * 1024);

      console.log(`Memory increase after 100 encryption/decryption cycles: ${memoryIncreaseMB.toFixed(2)}MB`);
      
      // Memory increase should be reasonable (less than 50MB)
      expect(memoryIncreaseMB).toBeLessThan(50);
    });

    test('should efficiently manage key storage', () => {
      const service = new ApiEncryptionService({ maxKeys: 10 });
      
      const initialMemory = process.memoryUsage();
      
      // Generate many keys to test key management
      for (let i = 0; i < 50; i++) {
        service.generateNewKey();
      }
      
      const stats = service.getStats();
      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      const memoryIncreaseMB = memoryIncrease / (1024 * 1024);

      console.log(`Key storage memory usage: ${memoryIncreaseMB.toFixed(2)}MB for ${stats.totalKeys} keys`);
      
      // Should not exceed max keys limit
      expect(stats.totalKeys).toBeLessThanOrEqual(10);
      
      // Memory usage should be reasonable
      expect(memoryIncreaseMB).toBeLessThan(10);
    });
  });

  describe('Throughput Benchmarks', () => {
    test('should measure encryption throughput', async () => {
      const testPayload = {
        userId: '12345',
        data: 'A'.repeat(1024) // 1KB payload
      };

      const duration = 5000; // 5 seconds
      const startTime = Date.now();
      let operations = 0;

      while (Date.now() - startTime < duration) {
        await encryptionService.encryptResponse(testPayload);
        operations++;
      }

      const actualDuration = Date.now() - startTime;
      const throughput = (operations / actualDuration) * 1000; // operations per second

      console.log(`Encryption throughput: ${throughput.toFixed(2)} operations/second`);
      console.log(`Total operations in ${actualDuration}ms: ${operations}`);
      
      // Should achieve reasonable throughput (at least 100 ops/sec)
      expect(throughput).toBeGreaterThan(100);
    });

    test('should measure decryption throughput', async () => {
      const testPayload = {
        userId: '12345',
        data: 'A'.repeat(1024) // 1KB payload
      };

      // Pre-encrypt the payload
      const encrypted = await encryptionService.encryptResponse(testPayload);

      const duration = 5000; // 5 seconds
      const startTime = Date.now();
      let operations = 0;

      while (Date.now() - startTime < duration) {
        await encryptionService.decryptRequest(
          encrypted.data,
          encrypted.keyId,
          encrypted.nonce,
          encrypted.signature
        );
        operations++;
      }

      const actualDuration = Date.now() - startTime;
      const throughput = (operations / actualDuration) * 1000; // operations per second

      console.log(`Decryption throughput: ${throughput.toFixed(2)} operations/second`);
      console.log(`Total operations in ${actualDuration}ms: ${operations}`);
      
      // Should achieve reasonable throughput (at least 100 ops/sec)
      expect(throughput).toBeGreaterThan(100);
    });
  });

  describe('Scalability Tests', () => {
    test('should handle increasing payload sizes gracefully', async () => {
      const payloadSizes = [1, 10, 100, 1000]; // KB
      const results: Array<{ size: number; time: number }> = [];

      for (const sizeKB of payloadSizes) {
        const payload = {
          data: 'A'.repeat(sizeKB * 1024),
          metadata: { size: sizeKB }
        };

        const startTime = process.hrtime.bigint();
        await encryptionService.encryptResponse(payload);
        const endTime = process.hrtime.bigint();
        
        const timeMs = Number(endTime - startTime) / 1000000;
        results.push({ size: sizeKB, time: timeMs });

        console.log(`${sizeKB}KB payload encryption: ${timeMs.toFixed(2)}ms`);
      }

      // Verify that encryption time scales reasonably with payload size
      for (let i = 1; i < results.length; i++) {
        const current = results[i];
        const previous = results[i - 1];
        
        // Time should not increase exponentially
        const timeRatio = current.time / previous.time;
        const sizeRatio = current.size / previous.size;
        
        expect(timeRatio).toBeLessThan(sizeRatio * 2); // Allow some overhead but not exponential growth
      }
    });

    test('should handle multiple concurrent key rotations', async () => {
      const services = Array.from({ length: 5 }, () => new ApiEncryptionService());
      
      const startTime = process.hrtime.bigint();
      
      // Rotate keys concurrently across multiple services
      await Promise.all(services.map(service => service.rotateKeys()));
      
      const endTime = process.hrtime.bigint();
      const totalTimeMs = Number(endTime - startTime) / 1000000;

      console.log(`Concurrent key rotation for ${services.length} services: ${totalTimeMs.toFixed(2)}ms`);
      
      // Should complete concurrent key rotations quickly
      expect(totalTimeMs).toBeLessThan(1000); // 1 second
      
      // Verify all services have new keys
      services.forEach(service => {
        const stats = service.getStats();
        expect(stats.activeKeys).toBeGreaterThan(0);
        expect(stats.activeKeyId).toBeDefined();
      });
    });
  });
});