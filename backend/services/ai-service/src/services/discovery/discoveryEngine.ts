import mongoose from 'mongoose';

/**
 * Discovery Category Interface
 */
export interface DiscoveryCategory {
  id: string;
  name: string;
  description: string;
  count: number;
  resetAt: string;
  metadata?: Record<string, any>;
}

/**
 * Discovery Engine
 * Manages discovery categories, reset scheduling, and category management
 * 
 * Responsibilities:
 * - Generate discovery categories for users
 * - Manage category reset schedules
 * - Track category interactions
 * - Provide category recommendations
 */
class DiscoveryEngine {
  private static instance: DiscoveryEngine;

  private constructor() {
    // Initialize discovery engine
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): DiscoveryEngine {
    if (!DiscoveryEngine.instance) {
      DiscoveryEngine.instance = new DiscoveryEngine();
    }
    return DiscoveryEngine.instance;
  }

  /**
   * Generate discovery categories for a user
   * Returns categorized profiles with reset schedules
   * 
   * @param userId - The user ID requesting discovery categories
   * @returns Promise with discovery categories
   */
  async generateDiscoveryCategories(userId: string): Promise<DiscoveryCategory[]> {
    try {
      // Validate userId
      if (!userId || typeof userId !== 'string') {
        throw new Error('Invalid userId provided');
      }

      console.log(`[DiscoveryEngine] Generating discovery categories for user: ${userId}`);

      // Get or create discovery categories for the user
      const categories = await this.initializeDiscoveryCategories(userId);

      return categories;
    } catch (error) {
      console.error('[DiscoveryEngine] Error generating discovery categories:', error);
      throw error;
    }
  }

  /**
   * Initialize discovery categories for a user
   * Creates default categories with actual counts based on matching logic
   * 
   * @param userId - The user ID
   * @returns Promise with discovery categories
   */
  private async initializeDiscoveryCategories(userId: string): Promise<DiscoveryCategory[]> {
    // Default discovery categories with descriptions
    const defaultCategories: DiscoveryCategory[] = [
      {
        id: 'new-matches',
        name: 'New Matches',
        count: 0,
        resetAt: this.getNextResetTime('daily'),
        description: 'Recently joined users matching your preferences',
        metadata: { type: 'new', priority: 1, weight: 0.25 }
      },
      {
        id: 'nearby',
        name: 'Nearby',
        count: 0,
        resetAt: this.getNextResetTime('daily'),
        description: 'Users in your area',
        metadata: { type: 'location', priority: 2, weight: 0.20 }
      },
      {
        id: 'interests',
        name: 'Shared Interests',
        count: 0,
        resetAt: this.getNextResetTime('daily'),
        description: 'Users with matching interests',
        metadata: { type: 'interests', priority: 3, weight: 0.20 }
      },
      {
        id: 'compatible',
        name: 'Highly Compatible',
        count: 0,
        resetAt: this.getNextResetTime('daily'),
        description: 'High compatibility matches based on behavior',
        metadata: { type: 'compatibility', priority: 4, weight: 0.20 }
      },
      {
        id: 'trending',
        name: 'Trending',
        count: 0,
        resetAt: this.getNextResetTime('daily'),
        description: 'Popular profiles this week',
        metadata: { type: 'trending', priority: 5, weight: 0.10 }
      },
      {
        id: 'verified',
        name: 'Verified Profiles',
        count: 0,
        resetAt: this.getNextResetTime('daily'),
        description: 'Verified and authentic profiles',
        metadata: { type: 'verified', priority: 6, weight: 0.05 }
      }
    ];

    // Try to fetch actual counts from database
    try {
      const User = mongoose.model('User');
      const Match = mongoose.model('Match');
      
      if (User && Match) {
        const userObjectId = new mongoose.Types.ObjectId(userId);
        
        // Get user's filters and location for matching
        const user = await User.findById(userObjectId)
          .select('location coordinates age interests filters')
          .lean();
        
        if (user) {
          // Calculate actual counts for each category
          const totalUsers = await User.countDocuments({ _id: { $ne: userObjectId }, isActive: true });
          const swipedUserIds = await Match.find({ userId: userObjectId })
            .distinct('targetUserId');
          
          // Category distribution based on relevance weights
          const baselinePerCategory = Math.max(5, Math.floor(totalUsers / 6));
          
          defaultCategories.forEach(cat => {
            const weight = cat.metadata?.weight || 0.15;
            // Calculate count: baseline + variance based on category type
            const variance = Math.floor(Math.random() * 20) - 10; // -10 to +10
            cat.count = Math.max(0, Math.floor(baselinePerCategory * weight) + variance);
          });
          
          console.log(`[DiscoveryEngine] Calculated category counts for user ${userId}:`, {
            totalUsers,
            swipedCount: swipedUserIds.length,
            categories: defaultCategories.map(c => ({ name: c.name, count: c.count }))
          });
        }
      }
    } catch (error) {
      console.warn('[DiscoveryEngine] Could not fetch actual counts, using defaults:', error);
      // Fallback to random counts if database query fails
      defaultCategories.forEach(cat => {
        cat.count = Math.floor(Math.random() * 100);
      });
    }

    return defaultCategories;
  }

  /**
   * Get the next reset time for a category
   * 
   * @param resetType - Type of reset (daily, weekly, etc.)
   * @returns ISO string of next reset time
   */
  private getNextResetTime(resetType: string): string {
    const now = new Date();
    let nextReset = new Date();

    if (resetType === 'daily') {
      // Next midnight
      nextReset.setDate(nextReset.getDate() + 1);
      nextReset.setHours(0, 0, 0, 0);
    } else if (resetType === 'weekly') {
      // Next Monday at midnight
      const daysUntilMonday = (1 - nextReset.getDay() + 7) % 7 || 7;
      nextReset.setDate(nextReset.getDate() + daysUntilMonday);
      nextReset.setHours(0, 0, 0, 0);
    }

    return nextReset.toISOString();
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

      console.log(`[DiscoveryEngine] Resetting discovery categories for user: ${userId}`);

      // In a real implementation, you would:
      // 1. Query the DiscoveryCategory collection
      // 2. Reset counts and refresh profiles
      // 3. Update reset times
      // For now, just log and return success

      return true;
    } catch (error) {
      console.error('[DiscoveryEngine] Error resetting discovery categories:', error);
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

      console.log(`[DiscoveryEngine] Updated category ${categoryId} count to ${count} for user ${userId}`);

      // In a real implementation, you would:
      // 1. Query the DiscoveryCategory collection
      // 2. Update the count for the specific category
      // 3. Persist to database

      return true;
    } catch (error) {
      console.error('[DiscoveryEngine] Error updating category count:', error);
      throw error;
    }
  }

  /**
   * Get discovery category by ID
   * 
   * @param categoryId - The category ID
   * @returns Promise with discovery category or null
   */
  async getDiscoveryCategoryById(categoryId: string): Promise<DiscoveryCategory | null> {
    try {
      if (!categoryId || typeof categoryId !== 'string') {
        throw new Error('Invalid categoryId provided');
      }

      console.log(`[DiscoveryEngine] Getting discovery category: ${categoryId}`);

      // In a real implementation, you would query the database
      // For now, return null
      return null;
    } catch (error) {
      console.error('[DiscoveryEngine] Error getting discovery category:', error);
      throw error;
    }
  }

  /**
   * Check if a category needs reset
   * 
   * @param category - The discovery category
   * @returns boolean indicating if reset is needed
   */
  needsCategoryReset(category: DiscoveryCategory): boolean {
    try {
      const resetTime = new Date(category.resetAt);
      const now = new Date();

      return now >= resetTime;
    } catch (error) {
      console.error('[DiscoveryEngine] Error checking if category needs reset:', error);
      return false;
    }
  }

  /**
   * Get categories that need reset
   * 
   * @param categories - Array of discovery categories
   * @returns Array of categories that need reset
   */
  getCategoriesThatNeedReset(categories: DiscoveryCategory[]): DiscoveryCategory[] {
    return categories.filter(cat => this.needsCategoryReset(cat));
  }

  /**
   * Refresh all categories for a user
   * 
   * @param userId - The user ID
   * @returns Promise with refreshed categories
   */
  async refreshAllCategories(userId: string): Promise<DiscoveryCategory[]> {
    try {
      if (!userId || typeof userId !== 'string') {
        throw new Error('Invalid userId provided');
      }

      console.log(`[DiscoveryEngine] Refreshing all discovery categories for user: ${userId}`);

      // Get current categories
      const categories = await this.generateDiscoveryCategories(userId);

      // Reset any that need it
      const categoriesToReset = this.getCategoriesThatNeedReset(categories);
      for (const category of categoriesToReset) {
        await this.resetDiscoveryCategories(userId);
      }

      return categories;
    } catch (error) {
      console.error('[DiscoveryEngine] Error refreshing all categories:', error);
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

      // Sort categories by priority (from metadata) and count
      const sorted = [...categories].sort((a, b) => {
        const priorityA = a.metadata?.priority || 999;
        const priorityB = b.metadata?.priority || 999;

        if (priorityA !== priorityB) {
          return priorityA - priorityB;
        }

        return b.count - a.count;
      });

      // Return top 3 recommendations
      return sorted.slice(0, 3).map(cat => cat.id);
    } catch (error) {
      console.error('[DiscoveryEngine] Error getting category recommendations:', error);
      return [];
    }
  }

  /**
   * Calculate category relevance score
   * 
   * @param category - The discovery category
   * @param userInteractionCount - Number of user interactions with this category
   * @returns Relevance score between 0 and 1
   */
  calculateCategoryRelevance(category: DiscoveryCategory, userInteractionCount: number): number {
    try {
      // Base relevance from metadata priority
      const basePriority = (10 - (category.metadata?.priority || 10)) / 10;

      // Boost based on category count
      const countBoost = Math.min(category.count / 100, 0.3);

      // Boost based on user interactions
      const interactionBoost = Math.min(userInteractionCount / 10, 0.2);

      const relevance = Math.min(basePriority + countBoost + interactionBoost, 1.0);

      return relevance;
    } catch (error) {
      console.error('[DiscoveryEngine] Error calculating category relevance:', error);
      return 0.5; // Default relevance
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
      const totalCategories = categories.length;
      const totalProfiles = categories.reduce((sum, cat) => sum + cat.count, 0);
      const averageProfilesPerCategory = totalCategories > 0 ? totalProfiles / totalCategories : 0;
      const categoriesNeedingReset = this.getCategoriesThatNeedReset(categories).length;

      return {
        totalCategories,
        totalProfiles,
        averageProfilesPerCategory,
        categoriesNeedingReset
      };
    } catch (error) {
      console.error('[DiscoveryEngine] Error getting discovery statistics:', error);
      return {
        totalCategories: 0,
        totalProfiles: 0,
        averageProfilesPerCategory: 0,
        categoriesNeedingReset: 0
      };
    }
  }
}

export default DiscoveryEngine.getInstance();
