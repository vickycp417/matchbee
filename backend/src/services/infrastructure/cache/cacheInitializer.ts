import { cacheService, DEFAULT_CACHE_CONFIGS } from '../cache/cacheService';
import { logger } from '../../../utils/logger';

/**
 * Initialize all default cache instances for the application
 */
export class CacheInitializer {
  private static initialized = false;

  /**
   * Initialize all default caches
   */
  public static async initialize(): Promise<void> {
    if (this.initialized) {
      logger.warn('Cache initializer already initialized');
      return;
    }

    try {
      logger.info('Initializing cache service...');

      // Initialize user recommendations cache
      cacheService.createCache('userRecommendations', DEFAULT_CACHE_CONFIGS.userRecommendations);

      // Initialize filter results cache
      cacheService.createCache('filterResults', DEFAULT_CACHE_CONFIGS.filterResults);

      // Initialize AI predictions cache
      cacheService.createCache('aiPredictions', DEFAULT_CACHE_CONFIGS.aiPredictions);

      // Initialize face recognition cache
      cacheService.createCache('faceRecognition', DEFAULT_CACHE_CONFIGS.faceRecognition);

      // Initialize geospatial queries cache
      cacheService.createCache('geospatialQueries', DEFAULT_CACHE_CONFIGS.geospatialQueries);

      this.initialized = true;
      logger.info('Cache service initialized successfully');

      // Log initial cache metrics
      const metrics = cacheService.getMetrics();
      logger.info(`Initialized ${Object.keys(metrics.cacheInstances).length} cache instances`);

    } catch (error) {
      logger.error('Failed to initialize cache service:', error);
      throw error;
    }
  }

  /**
   * Check if cache service is initialized
   */
  public static isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Shutdown cache service
   */
  public static async shutdown(): Promise<void> {
    try {
      logger.info('Shutting down cache service...');
      cacheService.shutdown();
      this.initialized = false;
      logger.info('Cache service shutdown completed');
    } catch (error) {
      logger.error('Error during cache service shutdown:', error);
      throw error;
    }
  }

  /**
   * Get cache health status
   */
  public static getHealthStatus(): {
    initialized: boolean;
    cacheCount: number;
    totalMemoryUsage: number;
    cacheStats: { [key: string]: any };
  } {
    const metrics = cacheService.getMetrics();
    const cacheNames = cacheService.getCacheNames();
    const cacheStats: { [key: string]: any } = {};

    for (const name of cacheNames) {
      cacheStats[name] = cacheService.getStats(name);
    }

    return {
      initialized: this.initialized,
      cacheCount: cacheNames.length,
      totalMemoryUsage: metrics.totalMemoryUsage,
      cacheStats
    };
  }
}