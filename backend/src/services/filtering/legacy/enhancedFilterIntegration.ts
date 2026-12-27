import { advancedFilterEngine, FilterOptions, FilterResult } from './advancedFilterEngine';
import { geospatialOptimizer, LocationPoint } from '../../analytics/geospatialOptimizer';
import { filterSuggestionEngine, FilterSuggestion } from './filterSuggestionEngine';
import { CacheInitializer } from '../../infrastructure/cache/cacheInitializer';
import { logger } from '../../../utils/logger';

/**
 * Enhanced Filter Integration Service
 * Provides a unified interface for all enhanced filtering capabilities
 */
export class EnhancedFilterIntegration {
  private static instance: EnhancedFilterIntegration;

  public static getInstance(): EnhancedFilterIntegration {
    if (!EnhancedFilterIntegration.instance) {
      EnhancedFilterIntegration.instance = new EnhancedFilterIntegration();
    }
    return EnhancedFilterIntegration.instance;
  }

  /**
   * Initialize the enhanced filtering system
   */
  public async initialize(): Promise<void> {
    try {
      logger.info('Initializing Enhanced Filter Integration...');

      // Initialize cache service
      await CacheInitializer.initialize();

      logger.info('Enhanced Filter Integration initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Enhanced Filter Integration:', error);
      throw error;
    }
  }

  /**
   * Execute enhanced filtered search with all optimizations
   */
  public async executeEnhancedSearch(options: FilterOptions): Promise<FilterResult> {
    try {
      logger.info(`Executing enhanced search for user ${options.userId} in ${options.mode} mode`);

      // Execute the search using advanced filter engine
      const result = await advancedFilterEngine.executeFilteredSearch(options);

      // If no results found, generate suggestions
      if (result.totalCount === 0) {
        const suggestions = await filterSuggestionEngine.generateSuggestions(
          options.userId,
          options.mode,
          result.totalCount
        );

        if (suggestions.length > 0) {
          const relaxedFilters = await advancedFilterEngine.suggestRelaxedFilters(
            options.userId,
            options.mode
          );
          result.suggestions = relaxedFilters || undefined;
        }
      }

      logger.info(`Enhanced search completed: ${result.totalCount} matches found`);
      return result;

    } catch (error) {
      logger.error('Error executing enhanced search:', error);
      throw error;
    }
  }

  /**
   * Get nearby users with geospatial optimization
   */
  public async getNearbyUsers(
    userLocation: LocationPoint,
    radiusKm: number,
    excludeUserIds: string[] = [],
    limit: number = 50
  ): Promise<any[]> {
    try {
      return await geospatialOptimizer.findNearbyUsers(
        userLocation,
        radiusKm,
        excludeUserIds,
        limit
      );
    } catch (error) {
      logger.error('Error getting nearby users:', error);
      throw error;
    }
  }

  /**
   * Get filter suggestions for improving match results
   */
  public async getFilterSuggestions(
    userId: string,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam',
    currentResultCount: number = 0
  ): Promise<FilterSuggestion[]> {
    try {
      return await filterSuggestionEngine.generateSuggestions(
        userId,
        mode,
        currentResultCount
      );
    } catch (error) {
      logger.error('Error getting filter suggestions:', error);
      return [];
    }
  }

  /**
   * Get comprehensive filter analytics
   */
  public async getFilterAnalytics(
    userId: string,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'
  ): Promise<{
    effectiveness: any[];
    suggestions: FilterSuggestion[];
    modeOptimizations: string[];
    locationStats?: any;
  }> {
    try {
      const [effectiveness, modeSpecific] = await Promise.all([
        filterSuggestionEngine.analyzeFilterEffectiveness(mode),
        filterSuggestionEngine.getModeSpecificOptimizations(userId, mode)
      ]);

      return {
        effectiveness,
        suggestions: modeSpecific.suggestions,
        modeOptimizations: modeSpecific.modeOptimizations
      };
    } catch (error) {
      logger.error('Error getting filter analytics:', error);
      return {
        effectiveness: [],
        suggestions: [],
        modeOptimizations: []
      };
    }
  }

  /**
   * Invalidate caches for a specific user
   */
  public invalidateUserCaches(userId: string): void {
    try {
      // Invalidate filter result caches for this user
      advancedFilterEngine.invalidateCache(`.*${userId}.*`);

      logger.info(`Invalidated caches for user ${userId}`);
    } catch (error) {
      logger.error('Error invalidating user caches:', error);
    }
  }

  /**
   * Get system health status
   */
  public getHealthStatus(): {
    cacheHealth: any;
    geospatialStats: any;
    systemStatus: string;
  } {
    try {
      const cacheHealth = CacheInitializer.getHealthStatus();
      const geospatialStats = geospatialOptimizer.getStats();

      const systemStatus = cacheHealth.initialized && cacheHealth.cacheCount > 0
        ? 'healthy'
        : 'degraded';

      return {
        cacheHealth,
        geospatialStats,
        systemStatus
      };
    } catch (error) {
      logger.error('Error getting health status:', error);
      return {
        cacheHealth: { initialized: false, cacheCount: 0, totalMemoryUsage: 0, cacheStats: {} },
        geospatialStats: { totalQueries: 0, cacheHits: 0, averageDistance: 0, queryExecutionTime: 0 },
        systemStatus: 'error'
      };
    }
  }

  /**
   * Shutdown the enhanced filtering system
   */
  public async shutdown(): Promise<void> {
    try {
      logger.info('Shutting down Enhanced Filter Integration...');

      await CacheInitializer.shutdown();

      logger.info('Enhanced Filter Integration shutdown completed');
    } catch (error) {
      logger.error('Error during Enhanced Filter Integration shutdown:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const enhancedFilterIntegration = EnhancedFilterIntegration.getInstance();