import cron from 'node-cron';
import { ScheduledTask } from 'node-cron';

/**
 * Discovery Reset Service
 * 
 * Handles scheduled reset of discovery profiles and categories
 * to ensure fresh content daily for all users
 * 
 * Responsibilities:
 * - Schedule midnight reset cron job
 * - Reset user discovery cache flags
 * - Clear category interaction cache
 * - Update discovery analytics
 * - Clean up old discovery data
 */
export class DiscoveryResetService {
  private static instance: DiscoveryResetService;
  private isRunning: boolean = false;
  private cronJob: ScheduledTask | null = null;

  private constructor() {
    this.initializeCronJob();
  }

  /**
   * Get singleton instance
   */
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
    try {
      // Run every day at midnight (00:00) UTC
      this.cronJob = cron.schedule('0 0 * * *', async () => {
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
    } catch (error) {
      console.error('[DiscoveryResetService] Error initializing cron job:', error);
    }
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
   * 
   * In a real implementation, this would:
   * - Query all active users from the database
   * - Update their discoveryCache.needsRefresh flag
   * - Update their discoveryCache.lastReset timestamp
   */
  private async resetUserDiscoveryFlags(): Promise<void> {
    try {
      console.log('[DiscoveryResetService] Resetting user discovery flags...');

      // TODO: Implement database update
      // const result = await User.updateMany(
      //   { 
      //     isActive: true,
      //     lastActive: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
      //   },
      //   {
      //     $set: {
      //       'discoveryCache.lastReset': new Date(),
      //       'discoveryCache.needsRefresh': true
      //     }
      //   }
      // );

      console.log('[DiscoveryResetService] User discovery flags reset');

    } catch (error) {
      console.error('[DiscoveryResetService] Error resetting user discovery flags:', error);
      throw error;
    }
  }

  /**
   * Reset daily category interaction counters
   * 
   * In a real implementation, this would:
   * - Query all user category preferences
   * - Reset dailyInteractions counters
   * - Preserve historical data
   */
  private async resetCategoryInteractions(): Promise<void> {
    try {
      console.log('[DiscoveryResetService] Resetting category interactions...');

      // TODO: Implement database update
      // const result = await UserCategoryPreferences.updateMany(
      //   {},
      //   {
      //     $set: {
      //       'dailyInteractions': {},
      //       'lastDailyReset': new Date()
      //     }
      //   }
      // );

      console.log('[DiscoveryResetService] Category interactions reset');

    } catch (error) {
      console.error('[DiscoveryResetService] Error resetting category interactions:', error);
      throw error;
    }
  }

  /**
   * Update discovery analytics for the previous day
   * 
   * In a real implementation, this would:
   * - Query discovery metrics from the previous day
   * - Aggregate statistics
   * - Store analytics for reporting
   */
  private async updateDiscoveryAnalytics(): Promise<void> {
    try {
      console.log('[DiscoveryResetService] Updating discovery analytics...');

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // TODO: Implement analytics aggregation
      // const discoveryStats = await MatchAnalytics.aggregate([
      //   {
      //     $match: {
      //       createdAt: {
      //         $gte: yesterday,
      //         $lt: today
      //       },
      //       'discoveryMetrics': { $exists: true }
      //     }
      //   },
      //   {
      //     $group: {
      //       _id: null,
      //       totalDiscoveryViews: { $sum: '$discoveryMetrics.categoryViews' },
      //       totalProfileViews: { $sum: '$discoveryMetrics.profileViews' },
      //       totalSwipes: { $sum: '$discoveryMetrics.swipeCount' },
      //       totalMatches: { $sum: '$discoveryMetrics.matchCount' },
      //       uniqueUsers: { $addToSet: '$userId' }
      //     }
      //   }
      // ]);

      console.log('[DiscoveryResetService] Discovery analytics updated');

    } catch (error) {
      console.error('[DiscoveryResetService] Error updating discovery analytics:', error);
      throw error;
    }
  }

  /**
   * Clean up old discovery data to maintain performance
   * 
   * In a real implementation, this would:
   * - Delete old match analytics (keep last 30 days)
   * - Reset very old category preferences
   * - Archive historical data
   */
  private async cleanupOldDiscoveryData(): Promise<void> {
    try {
      console.log('[DiscoveryResetService] Cleaning up old discovery data...');

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      // TODO: Implement cleanup
      // const cleanupResult = await MatchAnalytics.deleteMany({
      //   createdAt: { $lt: thirtyDaysAgo },
      //   'discoveryMetrics': { $exists: true }
      // });

      console.log('[DiscoveryResetService] Old discovery data cleaned up');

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
      // Check if cron job is scheduled
      if (!this.cronJob) {
        console.error('[DiscoveryResetService] Cron job not initialized');
        return false;
      }

      // TODO: Add database connectivity check
      // await User.findOne().limit(1);
      // await UserCategoryPreferences.findOne().limit(1);
      // await MatchAnalytics.findOne().limit(1);

      return true;
    } catch (error) {
      console.error('[DiscoveryResetService] Health check failed:', error);
      return false;
    }
  }

  /**
   * Stop the reset service (for graceful shutdown)
   */
  public stop(): void {
    try {
      if (this.cronJob) {
        this.cronJob.stop();
        console.log('[DiscoveryResetService] Reset service stopped');
      }
    } catch (error) {
      console.error('[DiscoveryResetService] Error stopping reset service:', error);
    }
  }

  /**
   * Start the reset service (if it was stopped)
   */
  public start(): void {
    try {
      if (this.cronJob) {
        this.cronJob.start();
        console.log('[DiscoveryResetService] Reset service started');
      }
    } catch (error) {
      console.error('[DiscoveryResetService] Error starting reset service:', error);
    }
  }
}

// Initialize and export singleton instance
export const discoveryResetService = DiscoveryResetService.getInstance();
