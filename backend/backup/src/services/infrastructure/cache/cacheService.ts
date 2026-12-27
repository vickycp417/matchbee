import NodeCache from 'node-cache';
import { logger } from '../../../utils/logger';

export interface CacheConfig {
  ttl: number; // Time to live in seconds
  maxSize: number; // Maximum number of keys
  evictionPolicy: 'LRU' | 'LFU' | 'TTL';
  checkPeriod?: number; // Check period for expired keys in seconds
}

export interface CacheStats {
  hits: number;
  misses: number;
  keys: number;
  memoryUsage: number;
  hitRatio: number;
}

export interface CacheMetrics {
  totalMemoryUsage: number;
  cacheInstances: {
    [key: string]: {
      keys: number;
      memoryUsage: number;
      hitRatio: number;
    };
  };
}

/**
 * In-memory caching service using node-cache with TTL management
 * Provides cache invalidation strategies and memory usage monitoring
 */
export class CacheService {
  private caches: Map<string, NodeCache> = new Map();
  private stats: Map<string, { hits: number; misses: number }> = new Map();
  private configs: Map<string, CacheConfig> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.initializeCleanupRoutine();
  }

  /**
   * Create a new cache instance with specific configuration
   */
  public createCache(name: string, config: CacheConfig): void {
    try {
      const cache = new NodeCache({
        stdTTL: config.ttl,
        checkperiod: config.checkPeriod || 600, // Default 10 minutes
        useClones: false, // Better performance, but be careful with object mutations
        deleteOnExpire: true,
        maxKeys: config.maxSize
      });

      // Set up event listeners for monitoring
      cache.on('set', (key, value) => {
        logger.debug(`Cache ${name}: Key '${key}' set`);
      });

      cache.on('del', (key, value) => {
        logger.debug(`Cache ${name}: Key '${key}' deleted`);
      });

      cache.on('expired', (key, value) => {
        logger.debug(`Cache ${name}: Key '${key}' expired`);
      });

      this.caches.set(name, cache);
      this.configs.set(name, config);
      this.stats.set(name, { hits: 0, misses: 0 });

      logger.info(`Cache '${name}' created with TTL: ${config.ttl}s, MaxSize: ${config.maxSize}`);
    } catch (error) {
      logger.error(`Failed to create cache '${name}':`, error);
      throw error;
    }
  }

  /**
   * Get value from cache
   */
  public get<T>(cacheName: string, key: string): T | null {
    const cache = this.caches.get(cacheName);
    const stats = this.stats.get(cacheName);

    if (!cache || !stats) {
      logger.warn(`Cache '${cacheName}' not found`);
      return null;
    }

    try {
      const value = cache.get<T>(key);

      if (value !== undefined) {
        stats.hits++;
        logger.debug(`Cache ${cacheName}: HIT for key '${key}'`);
        return value;
      } else {
        stats.misses++;
        logger.debug(`Cache ${cacheName}: MISS for key '${key}'`);
        return null;
      }
    } catch (error) {
      logger.error(`Cache ${cacheName}: Error getting key '${key}':`, error);
      stats.misses++;
      return null;
    }
  }

  /**
   * Set value in cache
   */
  public set<T>(cacheName: string, key: string, value: T, ttl?: number): boolean {
    const cache = this.caches.get(cacheName);

    if (!cache) {
      logger.warn(`Cache '${cacheName}' not found`);
      return false;
    }

    try {
      const success = ttl !== undefined ? cache.set(key, value, ttl) : cache.set(key, value);
      if (success) {
        logger.debug(`Cache ${cacheName}: SET key '${key}' with TTL: ${ttl || 'default'}`);
      }
      return success;
    } catch (error) {
      logger.error(`Cache ${cacheName}: Error setting key '${key}':`, error);
      return false;
    }
  }

  /**
   * Delete specific key from cache
   */
  public del(cacheName: string, key: string): boolean {
    const cache = this.caches.get(cacheName);

    if (!cache) {
      logger.warn(`Cache '${cacheName}' not found`);
      return false;
    }

    try {
      const deleted = cache.del(key);
      if (deleted > 0) {
        logger.debug(`Cache ${cacheName}: DELETED key '${key}'`);
      }
      return deleted > 0;
    } catch (error) {
      logger.error(`Cache ${cacheName}: Error deleting key '${key}':`, error);
      return false;
    }
  }

  /**
   * Delete multiple keys from cache
   */
  public delMultiple(cacheName: string, keys: string[]): number {
    const cache = this.caches.get(cacheName);

    if (!cache) {
      logger.warn(`Cache '${cacheName}' not found`);
      return 0;
    }

    try {
      const deleted = cache.del(keys);
      logger.debug(`Cache ${cacheName}: DELETED ${deleted} keys`);
      return deleted;
    } catch (error) {
      logger.error(`Cache ${cacheName}: Error deleting multiple keys:`, error);
      return 0;
    }
  }

  /**
   * Clear all keys from a specific cache
   */
  public flush(cacheName: string): void {
    const cache = this.caches.get(cacheName);

    if (!cache) {
      logger.warn(`Cache '${cacheName}' not found`);
      return;
    }

    try {
      cache.flushAll();
      logger.info(`Cache '${cacheName}' flushed`);
    } catch (error) {
      logger.error(`Cache ${cacheName}: Error flushing cache:`, error);
    }
  }

  /**
   * Clear all caches
   */
  public flushAll(): void {
    try {
      for (const [name, cache] of this.caches) {
        cache.flushAll();
        logger.debug(`Cache '${name}' flushed`);
      }
      logger.info('All caches flushed');
    } catch (error) {
      logger.error('Error flushing all caches:', error);
    }
  }

  /**
   * Get cache statistics
   */
  public getStats(cacheName: string): CacheStats | null {
    const cache = this.caches.get(cacheName);
    const stats = this.stats.get(cacheName);

    if (!cache || !stats) {
      return null;
    }

    try {
      const keys = cache.keys();
      const totalRequests = stats.hits + stats.misses;
      const hitRatio = totalRequests > 0 ? (stats.hits / totalRequests) * 100 : 0;

      return {
        hits: stats.hits,
        misses: stats.misses,
        keys: keys.length,
        memoryUsage: this.estimateMemoryUsage(cache),
        hitRatio: Math.round(hitRatio * 100) / 100
      };
    } catch (error) {
      logger.error(`Error getting stats for cache '${cacheName}':`, error);
      return null;
    }
  }

  /**
   * Get comprehensive cache metrics
   */
  public getMetrics(): CacheMetrics {
    const metrics: CacheMetrics = {
      totalMemoryUsage: 0,
      cacheInstances: {}
    };

    try {
      for (const [name, cache] of this.caches) {
        const stats = this.getStats(name);
        if (stats) {
          metrics.cacheInstances[name] = {
            keys: stats.keys,
            memoryUsage: stats.memoryUsage,
            hitRatio: stats.hitRatio
          };
          metrics.totalMemoryUsage += stats.memoryUsage;
        }
      }
    } catch (error) {
      logger.error('Error getting cache metrics:', error);
    }

    return metrics;
  }

  /**
   * Check if cache exists
   */
  public hasCache(cacheName: string): boolean {
    return this.caches.has(cacheName);
  }

  /**
   * Get all cache names
   */
  public getCacheNames(): string[] {
    return Array.from(this.caches.keys());
  }

  /**
   * Invalidate cache entries based on pattern
   */
  public invalidatePattern(cacheName: string, pattern: string): number {
    const cache = this.caches.get(cacheName);

    if (!cache) {
      logger.warn(`Cache '${cacheName}' not found`);
      return 0;
    }

    try {
      const keys = cache.keys();
      const regex = new RegExp(pattern);
      const keysToDelete = keys.filter(key => regex.test(key));

      if (keysToDelete.length > 0) {
        const deleted = cache.del(keysToDelete);
        logger.info(`Cache ${cacheName}: Invalidated ${deleted} keys matching pattern '${pattern}'`);
        return deleted;
      }

      return 0;
    } catch (error) {
      logger.error(`Cache ${cacheName}: Error invalidating pattern '${pattern}':`, error);
      return 0;
    }
  }

  /**
   * Estimate memory usage of a cache (rough estimation)
   */
  private estimateMemoryUsage(cache: NodeCache): number {
    try {
      const keys = cache.keys();
      let totalSize = 0;

      for (const key of keys) {
        const value = cache.get(key);
        if (value !== undefined) {
          // Rough estimation: key size + JSON string size
          totalSize += key.length * 2; // UTF-16 encoding
          totalSize += JSON.stringify(value).length * 2;
        }
      }

      return totalSize; // bytes
    } catch (error) {
      logger.error('Error estimating memory usage:', error);
      return 0;
    }
  }

  /**
   * Initialize cleanup routine for memory management
   */
  private initializeCleanupRoutine(): void {
    // Run cleanup every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.performCleanup();
    }, 5 * 60 * 1000);

    logger.info('Cache cleanup routine initialized');
  }

  /**
   * Perform memory cleanup and optimization
   */
  private performCleanup(): void {
    try {
      const metrics = this.getMetrics();
      const totalMemoryMB = metrics.totalMemoryUsage / (1024 * 1024);

      logger.debug(`Cache cleanup: Total memory usage: ${totalMemoryMB.toFixed(2)} MB`);

      // If total memory usage exceeds 100MB, perform aggressive cleanup
      if (totalMemoryMB > 100) {
        logger.warn('High cache memory usage detected, performing cleanup');

        for (const [name, cache] of this.caches) {
          const config = this.configs.get(name);
          if (config) {
            // Remove expired keys manually
            const keys = cache.keys();
            let removedCount = 0;

            for (const key of keys) {
              const ttl = cache.getTtl(key);
              if (ttl && ttl < Date.now()) {
                cache.del(key);
                removedCount++;
              }
            }

            if (removedCount > 0) {
              logger.info(`Cache ${name}: Cleaned up ${removedCount} expired keys`);
            }
          }
        }
      }

      // Log cache statistics periodically
      for (const [name] of this.caches) {
        const stats = this.getStats(name);
        if (stats) {
          logger.debug(`Cache ${name}: ${stats.keys} keys, ${stats.hitRatio}% hit ratio, ${(stats.memoryUsage / 1024).toFixed(2)} KB`);
        }
      }
    } catch (error) {
      logger.error('Error during cache cleanup:', error);
    }
  }

  /**
   * Shutdown cache service and cleanup resources
   */
  public shutdown(): void {
    try {
      if (this.cleanupInterval) {
        clearInterval(this.cleanupInterval);
        this.cleanupInterval = null;
      }

      this.flushAll();
      this.caches.clear();
      this.stats.clear();
      this.configs.clear();

      logger.info('Cache service shutdown completed');
    } catch (error) {
      logger.error('Error during cache service shutdown:', error);
    }
  }
}

// Singleton instance
export const cacheService = new CacheService();

// Default cache configurations
export const DEFAULT_CACHE_CONFIGS = {
  userRecommendations: {
    ttl: 300, // 5 minutes
    maxSize: 1000,
    evictionPolicy: 'LRU' as const,
    checkPeriod: 60
  },
  filterResults: {
    ttl: 600, // 10 minutes
    maxSize: 500,
    evictionPolicy: 'LRU' as const,
    checkPeriod: 120
  },
  aiPredictions: {
    ttl: 3600, // 1 hour
    maxSize: 200,
    evictionPolicy: 'TTL' as const,
    checkPeriod: 300
  },
  faceRecognition: {
    ttl: 86400, // 24 hours
    maxSize: 100,
    evictionPolicy: 'LFU' as const,
    checkPeriod: 3600
  },
  geospatialQueries: {
    ttl: 300, // 5 minutes
    maxSize: 200,
    evictionPolicy: 'LRU' as const,
    checkPeriod: 60
  }
};