import DiscoveryEngine, { DiscoveryCategory } from './discoveryEngine';
import { discoveryResetService } from './discoveryResetService';

/**
 * Discovery Service
 * 
 * High-level service that coordinates discovery operations
 * Delegates to DiscoveryEngine for core logic and DiscoveryResetService for scheduling
 * 
 * Responsibilities:
 * - Provide public API for discovery operations
 * - Coordinate between engine and reset service
 * - Handle error cases and logging
 */
class DiscoveryService {
  /**
   * Get discovery categories for a user
   * Returns categorized profiles with reset schedules
   * 
   * @param userId - The user ID requesting discovery categories
   * @returns Promise with discovery categories
   */
  async getDiscoveryCategories(userId: string): Promise<DiscoveryCategory[]> {
    try {
      // Validate userId
      if (!userId || typeof userId !== 'string') {
        throw new Error('Invalid userId provided');
      }

      console.log(`[DiscoveryService] Getting discovery categories for user: ${userId}`);

      // Delegate to discovery engine
      const categories = await DiscoveryEngine.generateDiscoveryCategories(userId);

      return categories;
    } catch (error) {
      console.error('[DiscoveryService] Error getting discovery categories:', error);
      throw error;
    }
  }

  /**
   * Reset discovery categories for a user
   * Called when reset time is reached
   * 
   * @param userId - The user ID
   * @returns Promise with reset status
   */
  async resetDiscoveryCategories(userId: string): Promise<boolean> {
    try {
      if (!userId || typeof userId !== 'string') {
        throw new Error('Invalid userId provided');
      }

      console.log(`[DiscoveryService] Resetting discovery categories for user: ${userId}`);

      // Delegate to discovery engine
      return await DiscoveryEngine.resetDiscoveryCategories(userId);
    } catch (error) {
      console.error('[DiscoveryService] Error resetting discovery categories:', error);
      throw error;
    }
  }

  /**
   * Update discovery category count
   * Called when profiles are added/removed from a category
   * 
   * @param userId - The user ID
   * @param categoryId - The category ID
   * @param count - New count
   * @returns Promise with update status
   */
  async updateCategoryCount(userId: string, categoryId: string, count: number): Promise<boolean> {
    try {
      if (!userId || !categoryId || typeof count !== 'number') {
        throw new Error('Invalid parameters provided');
      }

      console.log(`[DiscoveryService] Updating category ${categoryId} count to ${count} for user ${userId}`);

      // Delegate to discovery engine
      return await DiscoveryEngine.updateCategoryCount(userId, categoryId, count);
    } catch (error) {
      console.error('[DiscoveryService] Error updating category count:', error);
      throw error;
    }
  }

  /**
   * Refresh all discovery categories for a user
   * 
   * @param userId - The user ID
   * @returns Promise with refreshed categories
   */
  async refreshAllCategories(userId: string): Promise<DiscoveryCategory[]> {
    try {
      if (!userId || typeof userId !== 'string') {
        throw new Error('Invalid userId provided');
      }

      console.log(`[DiscoveryService] Refreshing all discovery categories for user: ${userId}`);

      // Delegate to discovery engine
      return await DiscoveryEngine.refreshAllCategories(userId);
    } catch (error) {
      console.error('[DiscoveryService] Error refreshing all categories:', error);
      throw error;
    }
  }

  /**
   * Get category recommendations for a user
   * 
   * @param userId - The user ID
   * @param categories - Array of discovery categories
   * @returns Array of recommended category IDs
   */
  getCategoryRecommendations(userId: string, categories: DiscoveryCategory[]): string[] {
    try {
      if (!userId || !Array.isArray(categories)) {
        throw new Error('Invalid parameters provided');
      }

      console.log(`[DiscoveryService] Getting category recommendations for user: ${userId}`);

      // Delegate to discovery engine
      return DiscoveryEngine.getCategoryRecommendations(userId, categories);
    } catch (error) {
      console.error('[DiscoveryService] Error getting category recommendations:', error);
      return [];
    }
  }

  /**
   * Get discovery statistics
   * 
   * @param categories - Array of discovery categories
   * @returns Statistics object
   */
  getDiscoveryStatistics(categories: DiscoveryCategory[]): {
    totalCategories: number;
    totalProfiles: number;
    averageProfilesPerCategory: number;
    categoriesNeedingReset: number;
  } {
    try {
      if (!Array.isArray(categories)) {
        throw new Error('Invalid categories provided');
      }

      console.log('[DiscoveryService] Getting discovery statistics');

      // Delegate to discovery engine
      return DiscoveryEngine.getDiscoveryStatistics(categories);
    } catch (error) {
      console.error('[DiscoveryService] Error getting discovery statistics:', error);
      return {
        totalCategories: 0,
        totalProfiles: 0,
        averageProfilesPerCategory: 0,
        categoriesNeedingReset: 0
      };
    }
  }

  /**
   * Trigger manual reset (for testing or emergency)
   * 
   * @returns Promise that resolves when reset is complete
   */
  async triggerManualReset(): Promise<void> {
    try {
      console.log('[DiscoveryService] Triggering manual discovery reset');

      // Delegate to reset service
      await discoveryResetService.triggerManualReset();
    } catch (error) {
      console.error('[DiscoveryService] Error triggering manual reset:', error);
      throw error;
    }
  }

  /**
   * Get reset service status
   * 
   * @returns Status object with isRunning and nextReset
   */
  getResetServiceStatus(): { isRunning: boolean; nextReset: string } {
    try {
      console.log('[DiscoveryService] Getting reset service status');

      // Delegate to reset service
      return discoveryResetService.getStatus();
    } catch (error) {
      console.error('[DiscoveryService] Error getting reset service status:', error);
      return {
        isRunning: false,
        nextReset: new Date().toISOString()
      };
    }
  }

  /**
   * Health check for discovery services
   * 
   * @returns Promise with health status
   */
  async healthCheck(): Promise<boolean> {
    try {
      console.log('[DiscoveryService] Performing health check');

      // Check reset service health
      const resetServiceHealthy = await discoveryResetService.healthCheck();

      return resetServiceHealthy;
    } catch (error) {
      console.error('[DiscoveryService] Health check failed:', error);
      return false;
    }
  }
}

export default new DiscoveryService();
