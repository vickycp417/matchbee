import cron from 'node-cron';
import mongoose from 'mongoose';
import User from '../../../models/User';
import UserCategoryPreferences from '../../../models/UserCategoryPreferences';
import MatchAnalytics from '../../../models/MatchAnalytics';

/**
 * Discovery Reset Service
 * 
 * Handles midnight reset of discovery profiles and categories
 * to ensure fresh content daily for all users
 */
export class DiscoveryResetService {
  private static instance: DiscoveryResetService;
  private isRunning: boolean = false;

  private constructor() {
    this.initializeCronJob();
  }

  public static getInstance(): DiscoveryResetService {
    if (!DiscoveryResetService.instance) {
      DiscoveryResetService.instance = new DiscoveryResetService();
    }
    return DiscoveryResetService.instance;
  }

  /**
   * Initialize the midnight cron job
   */
  private initializeCronJob(): void {
    // Run every day at midnight (00:00)
    cron.schedule('0 0 * * *', async () => {
      if (this.isRunning) {
        console.log('[DiscoveryResetService] Reset already in progress, skipping...');
        return;
      }

      console.log('[DiscoveryResetService] Starting midnight discovery reset...');
      await this.performMidnightReset();
    }, {
      timezone: 'UTC' // Use UTC for consistency across timezones
    });

    console.log('[DiscoveryResetService] Midnight reset cron job initialized');
  }

  /**
   * Perform the complete midnight reset
   */
  public async performMidnightReset(): Promise<void> {
    this.isRunning = true;
    const startTime = Date.now();

    try {
      console.log('[DiscoveryResetService] Beginning midnight reset process...');

      // 1. Reset user discovery cache flags
      await this.resetUserDiscoveryFlags();

      // 2. Clear category interaction cache
      await this.resetCategoryInteractions();

      // 3. Update discovery analytics
      await this.updateDiscoveryAnalytics();

      // 4. Clean up old discovery data
      await this.cleanupOldDiscoveryData();

      const duration = Date.now() - startTime;
      console.log(`[DiscoveryResetService] Midnight reset completed successfully in ${duration}ms`);

    } catch (error) {
      console.error('[DiscoveryResetService] Error during midnight reset:', error);
      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Reset user discovery cache flags to force fresh profile generation
   */
  private async resetUserDiscoveryFlags(): Promise<void> {
    try {
      console.log('[DiscoveryResetService] Resetting user discovery flags...');

      // Add discovery reset timestamp to all active users
      const result = await User.updateMany(
        { 
          isActive: true,
          lastActive: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Active in last 7 days
        },
        {
          $set: {
            'discoveryCache.lastReset': new Date(),
            'discoveryCache.needsRefresh': true
          }
        }
      );

      console.log(`[DiscoveryResetService] Reset discovery flags for ${result.modifiedCount} users`);

    } catch (error) {
      console.error('[DiscoveryResetService] Error resetting user discovery flags:', error);
      throw error;
    }
  }

  /**
   * Reset daily category interaction counters
   */
  private async resetCategoryInteractions(): Promise<void> {
    try {
      console.log('[DiscoveryResetService] Resetting category interactions...');

      // Reset daily interaction counters but preserve historical data
      const result = await UserCategoryPreferences.updateMany(
        {},
        {
          $set: {
            'dailyInteractions': {},
            'lastDailyReset': new Date()
          }
        }
      );

      console.log(`[DiscoveryResetService] Reset category interactions for ${result.modifiedCount} users`);

    } catch (error) {
      console.error('[DiscoveryResetService] Error resetting category interactions:', error);
      throw error;
    }
  }

  /**
   * Update discovery analytics for the previous day
   */
  private async updateDiscoveryAnalytics(): Promise<void> {
    try {
      console.log('[DiscoveryResetService] Updating discovery analytics...');

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Aggregate discovery metrics for yesterday
      const discoveryStats = await MatchAnalytics.aggregate([
        {
          $match: {
            createdAt: {
              $gte: yesterday,
              $lt: today
            },
            'discoveryMetrics': { $exists: true }
          }
        },
        {
          $group: {
            _id: null,
            totalDiscoveryViews: { $sum: '$discoveryMetrics.categoryViews' },
            totalProfileViews: { $sum: '$discoveryMetrics.profileViews' },
            totalSwipes: { $sum: '$discoveryMetrics.swipeCount' },
            totalMatches: { $sum: '$discoveryMetrics.matchCount' },
            uniqueUsers: { $addToSet: '$userId' }
          }
        }
      ]);

      if (discoveryStats.length > 0) {
        const stats = discoveryStats[0];
        console.log(`[DiscoveryResetService] Yesterday's discovery stats:`, {
          totalDiscoveryViews: stats.totalDiscoveryViews,
          totalProfileViews: stats.totalProfileViews,
          totalSwipes: stats.totalSwipes,
          totalMatches: stats.totalMatches,
          uniqueUsers: stats.uniqueUsers.length
        });
      }

    } catch (error) {
      console.error('[DiscoveryResetService] Error updating discovery analytics:', error);
      throw error;
    }
  }

  /**
   * Clean up old discovery data to maintain performance
   */
  private async cleanupOldDiscoveryData(): Promise<void> {
    try {
      console.log('[DiscoveryResetService] Cleaning up old discovery data...');

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      // Clean up old match analytics (keep last 30 days)
      const cleanupResult = await MatchAnalytics.deleteMany({
        createdAt: { $lt: thirtyDaysAgo },
        'discoveryMetrics': { $exists: true }
      });

      console.log(`[DiscoveryResetService] Cleaned up ${cleanupResult.deletedCount} old discovery analytics records`);

      // Clean up old category preferences (reset very old interaction data)
      const preferencesCleanup = await UserCategoryPreferences.updateMany(
        {
          lastUpdated: { $lt: thirtyDaysAgo }
        },
        {
          $unset: {
            'categoryInteractions': 1
          },
          $set: {
            'categoryInteractions': {},
            'lastUpdated': new Date()
          }
        }
      );

      console.log(`[DiscoveryResetService] Reset old category preferences for ${preferencesCleanup.modifiedCount} users`);

    } catch (error) {
      console.error('[DiscoveryResetService] Error cleaning up old discovery data:', error);
      throw error;
    }
  }

  /**
   * Manual trigger for testing or emergency reset
   */
  public async triggerManualReset(): Promise<void> {
    console.log('[DiscoveryResetService] Manual reset triggered');
    await this.performMidnightReset();
  }

  /**
   * Get reset service status
   */
  public getStatus(): { isRunning: boolean; nextReset: string } {
    const now = new Date();
    const nextMidnight = new Date(now);
    nextMidnight.setDate(nextMidnight.getDate() + 1);
    nextMidnight.setHours(0, 0, 0, 0);

    return {
      isRunning: this.isRunning,
      nextReset: nextMidnight.toISOString()
    };
  }

  /**
   * Health check for the reset service
   */
  public async healthCheck(): Promise<boolean> {
    try {
      // Check if we can access the database
      await User.findOne().limit(1);
      await UserCategoryPreferences.findOne().limit(1);
      await MatchAnalytics.findOne().limit(1);
      
      return true;
    } catch (error) {
      console.error('[DiscoveryResetService] Health check failed:', error);
      return false;
    }
  }
}

// Initialize the service when the module is loaded
export const discoveryResetService = DiscoveryResetService.getInstance();