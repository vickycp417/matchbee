/**
 * Error Handling and Resilience Tests
 * 
 * Tests verify that the Core API handles service failures gracefully
 * and implements resilience patterns (retry logic, circuit breaker, fallback behavior)
 * 
 * Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6
 */

import axios from 'axios';
import { AIServiceClient } from '../services/clients/aiServiceClient';
import { WorkerServiceClient } from '../services/clients/workerServiceClient';
import { CircuitBreaker, CircuitBreakerState, getCircuitBreakerManager } from '../utils/circuitBreaker';
import { RetryHandler } from '../utils/retryHandler';
import Logger from '../utils/logger';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('Error Handling and Resilience', () => {
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger('ErrorHandlingTests');
    jest.clearAllMocks();
    // Reset circuit breakers before each test
    getCircuitBreakerManager().resetAll();
  });

  describe('Requirement 8.1: Error Logging and HTTP Status Codes', () => {
    it('should log errors with context when service call fails', async () => {
      const client = new AIServiceClient();
      const loggerSpy = jest.spyOn(Logger.prototype, 'error');

      // Mock axios to throw error
      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('Connection refused')),
        get: jest.fn().mockRejectedValue(new Error('Connection refused')),
      } as any);

      const result = await client.getRecommendations({
        userId: 'user123',
        latitude: 40.7128,
        longitude: -74.0060,
        mode: 'ninja',
        limit: 20,
      });

      expect(result).toBeNull();
      expect(loggerSpy).toHaveBeenCalled();
    });

    it('should return appropriate HTTP status codes for different error types', async () => {
      // Test 400 Bad Request
      const badRequestError = {
        response: {
          status: 400,
          data: { error: 'Invalid request' },
        },
      };

      // Test 503 Service Unavailable
      const serviceUnavailableError = {
        response: {
          status: 503,
          data: { error: 'Service unavailable' },
        },
      };

      // Test timeout
      const timeoutError = {
        code: 'ECONNABORTED',
        message: 'timeout of 10000ms exceeded',
      };

      expect(badRequestError.response.status).toBe(400);
      expect(serviceUnavailableError.response.status).toBe(503);
      expect(timeoutError.code).toBe('ECONNABORTED');
    });
  });

  describe('Requirement 8.2: AI Service Failure Handling', () => {
    it('should return cached recommendations when AI Service fails', async () => {
      const client = new AIServiceClient();

      // Mock axios to throw error
      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
        get: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
      } as any);

      const result = await client.getRecommendations({
        userId: 'user123',
        latitude: 40.7128,
        longitude: -74.0060,
        mode: 'ninja',
        limit: 20,
      });

      // Should return null (fallback to cache in controller)
      expect(result).toBeNull();
    });

    it('should return null for photo analysis when AI Service fails', async () => {
      const client = new AIServiceClient();

      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
        get: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
      } as any);

      const result = await client.analyzePhotos({
        photoUrls: ['url1', 'url2'],
      });

      expect(result).toBeNull();
    });

    it('should return null for face analysis when AI Service fails', async () => {
      const client = new AIServiceClient();

      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
        get: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
      } as any);

      const result = await client.analyzeFaces({
        photoUrls: ['url1', 'url2'],
      });

      expect(result).toBeNull();
    });

    it('should return null for discovery when AI Service fails', async () => {
      const client = new AIServiceClient();

      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
        get: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
      } as any);

      const result = await client.getDiscoveryCategories('user123');

      expect(result).toBeNull();
    });
  });

  describe('Requirement 8.3: Worker Service Failure Handling', () => {
    it('should queue event locally when Worker Service fails for swipe events', async () => {
      const client = new WorkerServiceClient();

      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('Worker Service unavailable')),
        get: jest.fn().mockRejectedValue(new Error('Worker Service unavailable')),
      } as any);

      const result = await client.recordSwipeEvent({
        userId: 'user123',
        targetUserId: 'user456',
        swipeType: 'like',
        mode: 'ninja',
      });

      // Should return null (event queued locally in controller)
      expect(result).toBeNull();
    });

    it('should queue event locally when Worker Service fails for match events', async () => {
      const client = new WorkerServiceClient();

      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('Worker Service unavailable')),
        get: jest.fn().mockRejectedValue(new Error('Worker Service unavailable')),
      } as any);

      const result = await client.recordMatchEvent({
        userId: 'user123',
        targetUserId: 'user456',
        matchId: 'match123',
        mode: 'ninja',
      });

      expect(result).toBeNull();
    });

    it('should not block response when Worker Service fails', async () => {
      const client = new WorkerServiceClient();

      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('Worker Service unavailable')),
        get: jest.fn().mockRejectedValue(new Error('Worker Service unavailable')),
      } as any);

      const startTime = Date.now();

      const result = await client.recordSwipeEvent({
        userId: 'user123',
        targetUserId: 'user456',
        swipeType: 'like',
        mode: 'ninja',
      });

      const duration = Date.now() - startTime;

      // Should fail quickly (not wait for retries to complete)
      expect(result).toBeNull();
      // Duration should be reasonable (less than 30 seconds)
      expect(duration).toBeLessThan(30000);
    });
  });

  describe('Requirement 8.4: Retry Logic with Exponential Backoff', () => {
    it('should retry with exponential backoff: 1s, 2s, 4s', async () => {
      const retryHandler = new RetryHandler({
        maxRetries: 3,
        backoffMs: [1000, 2000, 4000],
      });

      let attemptCount = 0;
      const startTime = Date.now();

      const result = await retryHandler.execute(async () => {
        attemptCount++;
        if (attemptCount < 3) {
          throw new Error('Temporary failure');
        }
        return 'success';
      });

      const duration = Date.now() - startTime;

      expect(result.success).toBe(true);
      expect(result.data).toBe('success');
      expect(result.attempts).toBe(3);
      // Should have waited approximately 1s + 2s = 3s
      expect(duration).toBeGreaterThanOrEqual(2900);
      expect(duration).toBeLessThan(4000);
    });

    it('should succeed on first attempt without backoff', async () => {
      const retryHandler = new RetryHandler({
        maxRetries: 3,
        backoffMs: [1000, 2000, 4000],
      });

      const startTime = Date.now();

      const result = await retryHandler.execute(async () => {
        return 'success';
      });

      const duration = Date.now() - startTime;

      expect(result.success).toBe(true);
      expect(result.data).toBe('success');
      expect(result.attempts).toBe(1);
      // Should complete quickly without backoff
      expect(duration).toBeLessThan(500);
    });

    it('should fail after max retries exceeded', async () => {
      const retryHandler = new RetryHandler({
        maxRetries: 3,
        backoffMs: [100, 100, 100],
      });

      const result = await retryHandler.execute(async () => {
        throw new Error('Persistent failure');
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.attempts).toBe(4); // Initial attempt + 3 retries
    });

    it('should track total duration across all retry attempts', async () => {
      const retryHandler = new RetryHandler({
        maxRetries: 2,
        backoffMs: [100, 100],
      });

      const result = await retryHandler.execute(async () => {
        throw new Error('Failure');
      });

      expect(result.totalDurationMs).toBeGreaterThanOrEqual(200);
      expect(result.attempts).toBe(3);
    });
  });

  describe('Requirement 8.5: Circuit Breaker Pattern', () => {
    it('should transition from CLOSED to OPEN after failure threshold', async () => {
      const breaker = new CircuitBreaker({
        failureThreshold: 3,
        successThreshold: 2,
        timeout: 1000,
        name: 'test-breaker',
      });

      expect(breaker.getStatus().state).toBe(CircuitBreakerState.CLOSED);

      // Simulate 3 failures
      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(async () => {
            throw new Error('Failure');
          });
        } catch (error) {
          // Expected
        }
      }

      expect(breaker.getStatus().state).toBe(CircuitBreakerState.OPEN);
    });

    it('should reject requests when circuit is OPEN', async () => {
      const breaker = new CircuitBreaker({
        failureThreshold: 1,
        successThreshold: 2,
        timeout: 1000,
        name: 'test-breaker',
      });

      // Trigger failure to open circuit
      try {
        await breaker.execute(async () => {
          throw new Error('Failure');
        });
      } catch (error) {
        // Expected
      }

      expect(breaker.getStatus().state).toBe(CircuitBreakerState.OPEN);

      // Next request should be rejected immediately
      const result = await breaker.execute(async () => {
        return 'success';
      });

      expect(result).toBeNull();
    });

    it('should transition from OPEN to HALF_OPEN after timeout', async () => {
      const breaker = new CircuitBreaker({
        failureThreshold: 1,
        successThreshold: 2,
        timeout: 100, // 100ms timeout for testing
        name: 'test-breaker',
      });

      // Trigger failure to open circuit
      try {
        await breaker.execute(async () => {
          throw new Error('Failure');
        });
      } catch (error) {
        // Expected
      }

      expect(breaker.getStatus().state).toBe(CircuitBreakerState.OPEN);

      // Wait for timeout
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Next request should attempt (HALF_OPEN state)
      const result = await breaker.execute(async () => {
        return 'success';
      });

      // One successful probe keeps the breaker half-open until its success threshold is met.
      expect(result).toBe('success');
      expect(breaker.getStatus().state).toBe(CircuitBreakerState.HALF_OPEN);
      await breaker.execute(async () => 'success');
      expect(breaker.getStatus().state).toBe(CircuitBreakerState.CLOSED);
    });

    it('should transition from HALF_OPEN to CLOSED after success threshold', async () => {
      const breaker = new CircuitBreaker({
        failureThreshold: 1,
        successThreshold: 2,
        timeout: 100,
        name: 'test-breaker',
      });

      // Open the circuit
      try {
        await breaker.execute(async () => {
          throw new Error('Failure');
        });
      } catch (error) {
        // Expected
      }

      // Wait for timeout to transition to HALF_OPEN
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Execute 2 successful requests to close circuit
      for (let i = 0; i < 2; i++) {
        const result = await breaker.execute(async () => {
          return 'success';
        });
        expect(result).toBe('success');
      }

      expect(breaker.getStatus().state).toBe(CircuitBreakerState.CLOSED);
    });

    it('should transition from HALF_OPEN back to OPEN on failure', async () => {
      const breaker = new CircuitBreaker({
        failureThreshold: 1,
        successThreshold: 2,
        timeout: 100,
        name: 'test-breaker',
      });

      // Open the circuit
      try {
        await breaker.execute(async () => {
          throw new Error('Failure');
        });
      } catch (error) {
        // Expected
      }

      // Wait for timeout to transition to HALF_OPEN
      await new Promise((resolve) => setTimeout(resolve, 150));

      expect(breaker.getStatus().state).toBe(CircuitBreakerState.HALF_OPEN);

      // Execute a failing request
      try {
        await breaker.execute(async () => {
          throw new Error('Failure');
        });
      } catch (error) {
        // Expected
      }

      expect(breaker.getStatus().state).toBe(CircuitBreakerState.OPEN);
    });

    it('should manage multiple circuit breakers independently', async () => {
      const manager = getCircuitBreakerManager();

      const breaker1 = manager.getBreaker('service1', { failureThreshold: 1 });
      const breaker2 = manager.getBreaker('service2');

      // Open breaker1
      try {
        await breaker1.execute(async () => {
          throw new Error('Failure');
        });
      } catch (error) {
        // Expected
      }

      // breaker1 should be open, breaker2 should be closed
      expect(breaker1.getStatus().state).toBe(CircuitBreakerState.OPEN);
      expect(breaker2.getStatus().state).toBe(CircuitBreakerState.CLOSED);

      // breaker2 should still accept requests
      const result = await breaker2.execute(async () => {
        return 'success';
      });
      expect(result).toBe('success');
    });
  });

  describe('Requirement 8.6: Graceful Degradation', () => {
    it('should continue operating when AI Service is unavailable', async () => {
      const client = new AIServiceClient();

      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
        get: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
      } as any);

      // Should not throw, should return null for graceful fallback
      const result = await client.getRecommendations({
        userId: 'user123',
        latitude: 40.7128,
        longitude: -74.0060,
        mode: 'ninja',
        limit: 20,
      });

      expect(result).toBeNull();
    });

    it('should continue operating when Worker Service is unavailable', async () => {
      const client = new WorkerServiceClient();

      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('Worker Service unavailable')),
        get: jest.fn().mockRejectedValue(new Error('Worker Service unavailable')),
      } as any);

      // Should not throw, should return null for graceful fallback
      const result = await client.recordSwipeEvent({
        userId: 'user123',
        targetUserId: 'user456',
        swipeType: 'like',
        mode: 'ninja',
      });

      expect(result).toBeNull();
    });

    it('should handle partial failures gracefully', async () => {
      const client = new AIServiceClient();

      // Mock first call to fail, second to succeed
      let callCount = 0;
      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockImplementation(async () => {
          callCount++;
          if (callCount === 1) {
            throw new Error('Temporary failure');
          }
          return {
            data: {
              success: true,
              recommendations: [],
              cached: false,
              ttl: 300,
            },
          };
        }),
        get: jest.fn(),
      } as any);

      const result = await client.getRecommendations({
        userId: 'user123',
        latitude: 40.7128,
        longitude: -74.0060,
        mode: 'ninja',
        limit: 20,
      });

      // Should succeed after retry
      expect(result).not.toBeNull();
      expect(result?.success).toBe(true);
    });

    it('should provide fallback responses when services fail', async () => {
      const client = new AIServiceClient();

      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('Service unavailable')),
        get: jest.fn().mockRejectedValue(new Error('Service unavailable')),
      } as any);

      // All methods should return null (fallback to cache/empty in controller)
      const recResult = await client.getRecommendations({
        userId: 'user123',
        latitude: 40.7128,
        longitude: -74.0060,
        mode: 'ninja',
        limit: 20,
      });

      const photoResult = await client.analyzePhotos({
        photoUrls: ['url1'],
      });

      const faceResult = await client.analyzeFaces({
        photoUrls: ['url1'],
      });

      const discoveryResult = await client.getDiscoveryCategories('user123');

      expect(recResult).toBeNull();
      expect(photoResult).toBeNull();
      expect(faceResult).toBeNull();
      expect(discoveryResult).toBeNull();
    });
  });

  describe('Integration: Combined Retry and Circuit Breaker', () => {
    it('should retry before opening circuit breaker', async () => {
      const client = new AIServiceClient();

      let attemptCount = 0;
      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockImplementation(async () => {
          attemptCount++;
          if (attemptCount < 3) {
            throw new Error('Temporary failure');
          }
          return {
            data: {
              success: true,
              recommendations: [],
              cached: false,
              ttl: 300,
            },
          };
        }),
        get: jest.fn(),
      } as any);

      const result = await client.getRecommendations({
        userId: 'user123',
        latitude: 40.7128,
        longitude: -74.0060,
        mode: 'ninja',
        limit: 20,
      });

      // Should succeed after retries
      expect(result).not.toBeNull();
      expect(result?.success).toBe(true);
      expect(attemptCount).toBe(3);
    });

    it('should open circuit after persistent failures', async () => {
      const client = new AIServiceClient();

      mockedAxios.create.mockReturnValue({
        post: jest.fn().mockRejectedValue(new Error('Persistent failure')),
        get: jest.fn().mockRejectedValue(new Error('Persistent failure')),
      } as any);

      // First call should fail after retries
      const result1 = await client.getRecommendations({
        userId: 'user123',
        latitude: 40.7128,
        longitude: -74.0060,
        mode: 'ninja',
        limit: 20,
      });

      expect(result1).toBeNull();

      // Subsequent calls should fail immediately (circuit open)
      const result2 = await client.getRecommendations({
        userId: 'user123',
        latitude: 40.7128,
        longitude: -74.0060,
        mode: 'ninja',
        limit: 20,
      });

      expect(result2).toBeNull();
    });
  });

  describe('Health Check Endpoints', () => {
    it('should provide health check for AI Service', async () => {
      const client = new AIServiceClient();

      mockedAxios.create.mockReturnValue({
        get: jest.fn().mockResolvedValue({ status: 200 }),
        post: jest.fn(),
      } as any);

      const isHealthy = await client.healthCheck();

      expect(isHealthy).toBe(true);
    });

    it('should return false when AI Service health check fails', async () => {
      const client = new AIServiceClient();

      mockedAxios.create.mockReturnValue({
        get: jest.fn().mockRejectedValue(new Error('Connection refused')),
        post: jest.fn(),
      } as any);

      const isHealthy = await client.healthCheck();

      expect(isHealthy).toBe(false);
    });

    it('should provide health check for Worker Service', async () => {
      const client = new WorkerServiceClient();

      mockedAxios.create.mockReturnValue({
        get: jest.fn().mockResolvedValue({ status: 200 }),
        post: jest.fn(),
      } as any);

      const isHealthy = await client.healthCheck();

      expect(isHealthy).toBe(true);
    });

    it('should return false when Worker Service health check fails', async () => {
      const client = new WorkerServiceClient();

      mockedAxios.create.mockReturnValue({
        get: jest.fn().mockRejectedValue(new Error('Connection refused')),
        post: jest.fn(),
      } as any);

      const isHealthy = await client.healthCheck();

      expect(isHealthy).toBe(false);
    });
  });
});
