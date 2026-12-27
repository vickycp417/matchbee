import {
  calculateBackoffDelay,
  calculateNextRetryTime
} from './retryHandler';

/**
 * Test suite for Retry Handler
 * Tests exponential backoff logic
 */

describe('Retry Handler', () => {

  describe('calculateBackoffDelay', () => {
    it('should return 1000ms for first retry (index 0)', () => {
      const delay = calculateBackoffDelay(0);
      expect(delay).toBe(1000);
    });

    it('should return 2000ms for second retry (index 1)', () => {
      const delay = calculateBackoffDelay(1);
      expect(delay).toBe(2000);
    });

    it('should return 4000ms for third retry (index 2)', () => {
      const delay = calculateBackoffDelay(2);
      expect(delay).toBe(4000);
    });

    it('should return 4000ms for retries beyond the array length', () => {
      const delay = calculateBackoffDelay(5);
      expect(delay).toBe(4000);
    });

    it('should return 0ms for negative retry count', () => {
      const delay = calculateBackoffDelay(-1);
      expect(delay).toBe(0);
    });
  });

  describe('calculateNextRetryTime', () => {
    it('should return a future date approximately 1 second from now for first retry', () => {
      const before = Date.now();
      const nextRetryTime = calculateNextRetryTime(0);
      const after = Date.now();

      const expectedTime = before + 1000;
      const actualTime = nextRetryTime.getTime();

      // Allow 100ms tolerance for test execution time
      expect(actualTime).toBeGreaterThanOrEqual(expectedTime - 100);
      expect(actualTime).toBeLessThanOrEqual(expectedTime + 100);
    });

    it('should return a future date approximately 2 seconds from now for second retry', () => {
      const before = Date.now();
      const nextRetryTime = calculateNextRetryTime(1);
      const after = Date.now();

      const expectedTime = before + 2000;
      const actualTime = nextRetryTime.getTime();

      // Allow 100ms tolerance for test execution time
      expect(actualTime).toBeGreaterThanOrEqual(expectedTime - 100);
      expect(actualTime).toBeLessThanOrEqual(expectedTime + 100);
    });

    it('should return a future date approximately 4 seconds from now for third retry', () => {
      const before = Date.now();
      const nextRetryTime = calculateNextRetryTime(2);
      const after = Date.now();

      const expectedTime = before + 4000;
      const actualTime = nextRetryTime.getTime();

      // Allow 100ms tolerance for test execution time
      expect(actualTime).toBeGreaterThanOrEqual(expectedTime - 100);
      expect(actualTime).toBeLessThanOrEqual(expectedTime + 100);
    });
  });
});
