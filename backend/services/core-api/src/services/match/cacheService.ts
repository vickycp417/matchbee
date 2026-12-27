/**
 * Recommendation Cache Service
 * Handles local caching of recommendations with TTL
 * Stores recommendations in memory with expiration
 */

import Logger from '../../utils/logger';

export interface CachedRecommendation {
  userId: string;
  recommendations: any[];
  timestamp: number;
  ttl: number; // in seconds
}

export class RecommendationCacheService {
  private cache: Map<string, CachedRecommendation> = new Map();
  private logger: Logger;
  private cleanupInterval: NodeJS.Timeout | null = null;
  private readonly DEFAULT_TTL = 300; // 5 minutes in seconds

  constructor() {
    this.logger = new Logger('RecommendationCacheService');
    this.startCleanupInterval();
  }

  /**
   * Generate cache key from user ID and parameters
   */
  private generateCacheKey(userId: string, mode: string, latitude?: number, longitude?: number): string {
    const locationPart = latitude && longitude ? `_${latitude}_${longitude}` : '';
    return `recommendations_${userId}_${mode}${locationPart}`;
  }

  /**
   * Get cached recommendations if valid
   */
  get(userId: string, mode: string, latitude?: number, longitude?: number): any[] | null {
    const key = this.generateCacheKey(userId, mode, latitude, longitude);
    const cached = this.cache.get(key);

    if (!cached) {
      return null;
    }

    // Check if cache has expired
    const now = Date.now();
    const age = (now - cached.timestamp) / 1000; // age in seconds

    if (age > cached.ttl) {
      this.cache.delete(key);
      this.logger.debug('Cache expired', { userId, mode, age, ttl: cached.ttl });
      return null;
    }

    this.logger.debug('Cache hit', { userId, mode, age, ttl: cached.ttl });
    return cached.recommendations;
  }

  /**
   * Set recommendations in cache
   */
  set(userId: string, mode: string, recommendations: any[], ttl: number = this.DEFAULT_TTL, latitude?: number, longitude?: number): void {
    const key = this.generateCacheKey(userId, mode, latitude, longitude);

    this.cache.set(key, {
      userId,
      recommendations,
      timestamp: Date.now(),
      ttl,
    });

    this.logger.debug('Cache set', { userId, mode, count: recommendations.length, ttl });
  }

  /**
   * Invalidate cache for a specific user
   */
  invalidate(userId: string, mode?: string): void {
    if (mode) {
      // Invalidate specific mode cache
      const keysToDelete: string[] = [];
      this.cache.forEach((_, key) => {
        if (key.includes(`_${userId}_${mode}`)) {
          keysToDelete.push(key);
        }
      });
      keysToDelete.forEach(key => this.cache.delete(key));
      this.logger.debug('Cache invalidated for user and mode', { userId, mode, count: keysToDelete.length });
    } else {
      // Invalidate all cache for user
      const keysToDelete: string[] = [];
      this.cache.forEach((_, key) => {
        if (key.includes(`_${userId}_`)) {
          keysToDelete.push(key);
        }
      });
      keysToDelete.forEach(key => this.cache.delete(key));
      this.logger.debug('Cache invalidated for user', { userId, count: keysToDelete.length });
    }
  }

  /**
   * Clear all cache
   */
  clear(): void {
    const size = this.cache.size;
    this.cache.clear();
    this.logger.info('All cache cleared', { count: size });
  }

  /**
   * Get cache statistics
   */
  getStats(): { size: number; entries: Array<{ key: string; age: number; ttl: number }> } {
    const now = Date.now();
    const entries = Array.from(this.cache.entries()).map(([key, value]) => ({
      key,
      age: (now - value.timestamp) / 1000,
      ttl: value.ttl,
    }));

    return {
      size: this.cache.size,
      entries,
    };
  }

  /**
   * Start cleanup interval to remove expired entries
   */
  private startCleanupInterval(): void {
    // Run cleanup every minute
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 60000);

    this.logger.info('Cache cleanup interval started');
  }

  /**
   * Cleanup expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    let removedCount = 0;

    this.cache.forEach((value, key) => {
      const age = (now - value.timestamp) / 1000;
      if (age > value.ttl) {
        this.cache.delete(key);
        removedCount++;
      }
    });

    if (removedCount > 0) {
      this.logger.debug('Cache cleanup completed', { removedCount, remaining: this.cache.size });
    }
  }

  /**
   * Stop cleanup interval
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
      this.logger.info('Cache cleanup interval stopped');
    }
  }
}

/**
 * Singleton instance of Recommendation Cache Service
 */
let cacheServiceInstance: RecommendationCacheService | null = null;

export function getRecommendationCacheService(): RecommendationCacheService {
  if (!cacheServiceInstance) {
    cacheServiceInstance = new RecommendationCacheService();
  }
  return cacheServiceInstance;
}

export default RecommendationCacheService;
