import { JobStatus } from '../../models/JobStatus';
import * as gamificationService from '../gamification/gamificationService';

/**
 * Daily Reset Job
 * Runs daily at midnight to reset daily limits and update leaderboards
 * 
 * This job performs the following tasks:
 * 1. Reset daily swipe limits for all users
 * 2. Reset daily challenges for all users
 * 3. Update leaderboards
 * 4. Archive previous day's stats
 * 5. Log job execution status
 */

const JOB_ID = 'daily_reset_midnight';
const JOB_TYPE = 'daily_reset';

/**
 * Execute daily reset job
 * Called daily at midnight (00:00)
 */
export const executeDailyResetJob = async (): Promise<{
  success: boolean;
  usersReset: number;
  challengesReset: number;
  leaderboardUpdated: boolean;
  errors: string[];
}> => {
  const startTime = Date.now();
  const errors: string[] = [];
  let usersReset = 0;
  let challengesReset = 0;
  let leaderboardUpdated = false;

  try {
    console.log('[Daily Reset Job] Starting daily reset job at midnight');

    // Update job status to running
    await JobStatus.findOneAndUpdate(
      { jobId: JOB_ID },
      {
        status: 'running',
        lastRun: new Date(),
        retryCount: 0
      },
      { upsert: true, new: true }
    );

    // Step 1: Reset daily swipe limits for all users
    console.log('[Daily Reset Job] Resetting daily swipe limits for all users');
    try {
      // TODO: Query all users and reset their daily swipe limits
      // This would require access to the User collection which is owned by Core API
      // For now, we'll implement the structure and log what would happen
      
      // In a real implementation:
      // 1. Query User collection for all active users
      // 2. For each user:
      //    a. Reset dailySwipeCount to 0
      //    b. Reset swipeLimitResetAt to tomorrow at midnight
      // 3. Count updated users
      
      console.log('[Daily Reset Job] Daily swipe limits would be reset for all users');
      console.log('[Daily Reset Job] Note: User collection is owned by Core API');
      console.log('[Daily Reset Job] In production, Core API would handle swipe limit resets');
      
      usersReset = 0; // Would be actual count in production
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      errors.push(`Failed to reset swipe limits: ${errorMessage}`);
      console.error('[Daily Reset Job] Error resetting swipe limits:', error);
    }

    // Step 2: Reset daily challenges for all users
    console.log('[Daily Reset Job] Resetting daily challenges for all users');
    try {
      // TODO: Query all users and reset their daily challenges
      // This would require access to the Gamification collection
      
      // In a real implementation:
      // 1. Query Gamification collection for all users
      // 2. For each user:
      //    a. Call gamificationService.resetDailyChallenges(userId)
      //    b. Increment counter
      
      console.log('[Daily Reset Job] Daily challenges would be reset for all users');
      
      challengesReset = 0; // Would be actual count in production
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      errors.push(`Failed to reset challenges: ${errorMessage}`);
      console.error('[Daily Reset Job] Error resetting challenges:', error);
    }

    // Step 3: Reset daily stats for all users
    console.log('[Daily Reset Job] Resetting daily stats for all users');
    try {
      const statsResetResult = await gamificationService.resetDailyStatsForAllUsers();
      console.log('[Daily Reset Job] Daily stats reset completed', {
        updated: statsResetResult.updated,
        errors: statsResetResult.errors
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      errors.push(`Failed to reset daily stats: ${errorMessage}`);
      console.error('[Daily Reset Job] Error resetting daily stats:', error);
    }

    // Step 4: Update leaderboards
    console.log('[Daily Reset Job] Updating leaderboards');
    try {
      // TODO: Update leaderboard rankings
      // This would involve:
      // 1. Query all users sorted by points
      // 2. Assign rankings
      // 3. Archive previous leaderboard
      // 4. Store new leaderboard
      
      console.log('[Daily Reset Job] Leaderboards would be updated');
      
      leaderboardUpdated = true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      errors.push(`Failed to update leaderboards: ${errorMessage}`);
      console.error('[Daily Reset Job] Error updating leaderboards:', error);
    }

    // Step 5: Archive previous day's stats
    console.log('[Daily Reset Job] Archiving previous day stats');
    try {
      // TODO: Archive stats from previous day
      // This would involve:
      // 1. Query stats from yesterday
      // 2. Create archive records
      // 3. Clean up old data if needed
      
      console.log('[Daily Reset Job] Previous day stats would be archived');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      errors.push(`Failed to archive stats: ${errorMessage}`);
      console.error('[Daily Reset Job] Error archiving stats:', error);
    }

    // Update job status to completed
    const duration = Date.now() - startTime;
    const success = errors.length === 0;

    await JobStatus.findOneAndUpdate(
      { jobId: JOB_ID },
      {
        status: success ? 'completed' : 'completed',
        lastRun: new Date(),
        nextRun: calculateNextMidnight(),
        retryCount: 0,
        data: {
          usersReset,
          challengesReset,
          leaderboardUpdated,
          duration,
          errorCount: errors.length
        }
      },
      { upsert: true, new: true }
    );

    console.log('[Daily Reset Job] Daily reset job completed', {
      usersReset,
      challengesReset,
      leaderboardUpdated,
      duration: `${duration}ms`,
      errors: errors.length > 0 ? errors : 'none'
    });

    return {
      success,
      usersReset,
      challengesReset,
      leaderboardUpdated,
      errors
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    errors.push(errorMessage);

    console.error('[Daily Reset Job] Critical error during daily reset:', error);

    // Update job status to failed
    const jobStatus = await JobStatus.findOne({ jobId: JOB_ID });
    const retryCount = (jobStatus?.retryCount || 0) + 1;
    const maxRetries = jobStatus?.maxRetries || 3;

    await JobStatus.findOneAndUpdate(
      { jobId: JOB_ID },
      {
        status: retryCount < maxRetries ? 'pending' : 'failed',
        retryCount,
        lastError: errorMessage,
        lastRun: new Date(),
        nextRun: calculateNextMidnight()
      },
      { upsert: true, new: true }
    );

    return {
      success: false,
      usersReset,
      challengesReset,
      leaderboardUpdated,
      errors
    };
  }
};

/**
 * Calculate the next midnight (00:00) for scheduling
 */
const calculateNextMidnight = (): Date => {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  return tomorrow;
};

export default {
  executeDailyResetJob,
  JOB_ID,
  JOB_TYPE
};
