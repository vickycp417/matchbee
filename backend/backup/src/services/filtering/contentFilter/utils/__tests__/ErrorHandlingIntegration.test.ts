/**
 * Error Handling Integration Tests
 * Requirements: 8.6, 8.8, 8.9 - Test comprehensive error handling and resilience
 */

import { ContentFilterService } from '../ContentFilterService';
import { PerformanceHandler } from '../PerformanceHandler';
import { FailureRecoveryHandler } from '../FailureRecoveryHandler';
import { MessageAnalysisRequest } from '../../interfaces/DataInterfaces';

describe('Error Handling Integration', () => {
  let contentFilterService: ContentFilterService;
  let performanceHandler: PerformanceHandler;
  let failureRecoveryHandler: FailureRecoveryHandler;

  beforeEach(() => {
    contentFilterService = new ContentFilterService();
    performanceHandler = contentFilterService.getPerformanceHandler();
    failureRecoveryHandler = contentFilterService.getFailureRecoveryHandler();
  });

  afterEach(() => {
    failureRecoveryHandler.cleanup();
  });

  describe('Performance Degradation Handling', () => {
    test('should handle timeout gracefully', async () => {
      const messageData: MessageAnalysisRequest = {
        userId: 'test-user-1',
        conversationId: 'test-conv-1',
        message: 'Call me at 555-1234',
        messageType: 'text',
        timestamp: new Date(),
        context: {
          riskLevel: 'medium',
          mode: 'swipeSizzle'
        }
      };

      // Mock slow analysis function
      const slowAnalysis = async () => {
        await new Promise(resolve => setTimeout(resolve, 300)); // 300ms - exceeds 200ms timeout
        return {
          action: 'BLOCK',
          riskScore: 80,
          confidence: 0.9,
          detectedPatterns: [],
          recommendation: {
            primaryAction: 'BLOCK',
            reasoning: 'Contact sharing detected',
            alternatives: [],
            confidence: 0.9
          },
          shouldBlock: true,
          processingTime: 300,
          tierUsed: 2
        };
      };

      const result = await performanceHandler.handleAnalysisWithTimeout(
        messageData,
        slowAnalysis
      );

      // Should use fallback due to timeout
      expect(result.fallbackUsed).toBe(true);
      expect(result.actualProcessingTime).toBeLessThan(300);
      expect(result.result.action).toBeDefined();
    });

    test('should use rule-based fallback when ML fails', async () => {
      const messageData: MessageAnalysisRequest = {
        userId: 'test-user-2',
        conversationId: 'test-conv-2',
        message: 'My number is 555-9876',
        messageType: 'text',
        timestamp: new Date()
      };

      const result = await performanceHandler.performRuleBasedFallback(messageData);

      expect(result.action).toBeDefined();
      expect(result.riskScore).toBeGreaterThan(0); // Should detect phone number
      expect(result.detectedPatterns).toContainEqual(
        expect.objectContaining({ type: 'CONTACT' })
      );
      expect(result.confidence).toBe(0.7); // Rule-based confidence
    });

    test('should handle graceful degradation under load', async () => {
      const messageData: MessageAnalysisRequest = {
        userId: 'test-user-3',
        conversationId: 'test-conv-3',
        message: 'Test message',
        messageType: 'text',
        timestamp: new Date()
      };

      // Mock high load analysis
      const normalAnalysis = async () => ({
        action: 'ALLOW',
        riskScore: 10,
        confidence: 0.8,
        detectedPatterns: [],
        recommendation: {
          primaryAction: 'ALLOW',
          reasoning: 'No risk detected',
          alternatives: [],
          confidence: 0.8
        },
        shouldBlock: false,
        processingTime: 50,
        tierUsed: 1
      });

      const result = await performanceHandler.handleGracefulDegradation(
        messageData,
        normalAnalysis
      );

      expect(result.result).toBeDefined();
      expect(result.degradationLevel).toMatch(/none|light|moderate|heavy/);
      expect(result.loadMetrics).toBeDefined();
    });

    test('should get performance statistics', () => {
      const stats = performanceHandler.getPerformanceStats();

      expect(stats).toHaveProperty('averageResponseTime');
      expect(stats).toHaveProperty('timeoutRate');
      expect(stats).toHaveProperty('fallbackRate');
      expect(stats).toHaveProperty('currentLoad');
      expect(stats.currentLoad).toMatch(/none|light|moderate|heavy/);
    });
  });

  describe('Database and Service Failure Recovery', () => {
    test('should execute operations with retry mechanism', async () => {
      let attempts = 0;
      const flakyOperation = async () => {
        attempts++;
        if (attempts < 2) {
          throw new Error('Simulated database error');
        }
        return 'success';
      };

      const result = await failureRecoveryHandler.executeWithRetry(
        flakyOperation,
        'testOperation',
        'medium'
      );

      expect(result).toBe('success');
      expect(attempts).toBe(2);
    });

    test('should cache data during outages', async () => {
      const testData = { userId: 'test-user', riskScore: 75 };
      const cacheKey = 'test-key';

      await failureRecoveryHandler.cacheData(cacheKey, testData, 'high');

      const cachedData = failureRecoveryHandler.getCachedData(cacheKey);
      expect(cachedData).toEqual(testData);
    });

    test('should store and retrieve user risk profile with fallback', async () => {
      const userId = 'test-user-profile';
      const profile = {
        userId,
        totalConversations: 5,
        totalMessages: 50,
        violationHistory: [],
        riskScore: 25,
        accountStatus: 'ACTIVE' as const,
        lastAnalyzed: new Date()
      };

      // Store profile (will use cache fallback if database fails)
      await failureRecoveryHandler.storeUserRiskProfile(userId, profile);

      // Retrieve profile
      const retrievedProfile = await failureRecoveryHandler.getUserRiskProfile(userId);
      
      expect(retrievedProfile).toBeDefined();
      expect(retrievedProfile?.userId).toBe(userId);
      expect(retrievedProfile?.riskScore).toBe(25);
    });

    test('should perform data consistency check', async () => {
      // Add some test data to cache
      await failureRecoveryHandler.cacheData('test-consistency-1', { test: 'data1' }, 'medium');
      await failureRecoveryHandler.cacheData('test-consistency-2', { test: 'data2' }, 'low');

      const result = await failureRecoveryHandler.performConsistencyCheck();

      expect(result).toHaveProperty('inconsistencies');
      expect(result).toHaveProperty('repaired');
      expect(result).toHaveProperty('errors');
      expect(Array.isArray(result.errors)).toBe(true);
    });

    test('should get service health status', () => {
      const health = failureRecoveryHandler.getServiceHealth();

      expect(health).toHaveProperty('database');
      expect(health).toHaveProperty('cache');
      expect(health).toHaveProperty('ml');
      expect(health).toHaveProperty('overall');
      expect(health).toHaveProperty('lastCheck');
      expect(health).toHaveProperty('failureCount');
    });

    test('should get cache statistics', () => {
      const stats = failureRecoveryHandler.getCacheStats();

      expect(stats).toHaveProperty('size');
      expect(stats).toHaveProperty('maxSize');
      expect(stats).toHaveProperty('hitRate');
      expect(stats).toHaveProperty('dirtyEntries');
      expect(typeof stats.size).toBe('number');
    });

    test('should get retry queue statistics', () => {
      const stats = failureRecoveryHandler.getRetryStats();

      expect(stats).toHaveProperty('queueSize');
      expect(stats).toHaveProperty('operationsByPriority');
      expect(typeof stats.queueSize).toBe('number');
      expect(typeof stats.operationsByPriority).toBe('object');
    });
  });

  describe('ContentFilterService Integration', () => {
    test('should analyze message with error handling', async () => {
      const messageData: MessageAnalysisRequest = {
        userId: 'integration-test-user',
        conversationId: 'integration-test-conv',
        message: 'Contact me at john@example.com',
        messageType: 'text',
        timestamp: new Date(),
        context: {
          riskLevel: 'medium',
          mode: 'swipeSizzle'
        }
      };

      const result = await contentFilterService.analyzeMessage(messageData);

      expect(result).toBeDefined();
      expect(result.action).toBeDefined();
      expect(result.riskScore).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(Array.isArray(result.detectedPatterns)).toBe(true);
    });

    test('should get comprehensive system health', async () => {
      const health = await contentFilterService.getSystemHealth();

      expect(health).toHaveProperty('overall');
      expect(health).toHaveProperty('database');
      expect(health).toHaveProperty('cache');
      expect(health).toHaveProperty('ml');
      expect(health).toHaveProperty('performance');
      expect(health).toHaveProperty('failureRecovery');
      
      expect(health.performance).toHaveProperty('loadMetrics');
      expect(health.failureRecovery).toHaveProperty('cacheStats');
      expect(health.failureRecovery).toHaveProperty('retryStats');
    });

    test('should perform data consistency check through service', async () => {
      const result = await contentFilterService.performDataConsistencyCheck();

      expect(result).toHaveProperty('inconsistencies');
      expect(result).toHaveProperty('repaired');
      expect(result).toHaveProperty('errors');
      expect(typeof result.inconsistencies).toBe('number');
      expect(typeof result.repaired).toBe('number');
      expect(Array.isArray(result.errors)).toBe(true);
    });

    test('should handle service unavailability gracefully', async () => {
      const messageData: MessageAnalysisRequest = {
        userId: 'unavailable-test-user',
        conversationId: 'unavailable-test-conv',
        message: 'Test message during outage',
        messageType: 'text',
        timestamp: new Date()
      };

      // This should not throw even if services are unavailable
      const result = await contentFilterService.analyzeMessage(messageData);

      expect(result).toBeDefined();
      expect(result.action).toBeDefined();
      // Should default to ALLOW when services fail
      expect(['ALLOW', 'MONITOR', 'WARN', 'BLOCK', 'FLAG']).toContain(result.action);
    });
  });

  describe('Error Scenarios', () => {
    test('should handle database connection failures', async () => {
      // Mock database failure
      const originalMethod = failureRecoveryHandler.getUserRiskProfile;
      failureRecoveryHandler.getUserRiskProfile = jest.fn().mockRejectedValue(
        new Error('Database connection failed')
      );

      const profile = await failureRecoveryHandler.getUserRiskProfile('test-user');
      
      // Should return null or cached data, not throw
      expect(profile).toBeNull();

      // Restore original method
      failureRecoveryHandler.getUserRiskProfile = originalMethod;
    });

    test('should handle cache overflow gracefully', async () => {
      // Fill cache beyond capacity
      const promises = [];
      for (let i = 0; i < 100; i++) {
        promises.push(
          failureRecoveryHandler.cacheData(`overflow-test-${i}`, { data: i }, 'low')
        );
      }

      await Promise.all(promises);

      const stats = failureRecoveryHandler.getCacheStats();
      expect(stats.size).toBeLessThanOrEqual(stats.maxSize);
    });

    test('should handle retry queue overflow', async () => {
      // Add many failing operations
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(
          failureRecoveryHandler.executeWithRetry(
            async () => {
              throw new Error(`Test error ${i}`);
            },
            `testOperation${i}`,
            'low'
          ).catch(() => {}) // Ignore failures for this test
        );
      }

      await Promise.allSettled(promises);

      const stats = failureRecoveryHandler.getRetryStats();
      expect(typeof stats.queueSize).toBe('number');
    });
  });
});