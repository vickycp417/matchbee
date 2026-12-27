/**
 * Job Scheduler Service
 * Manages background jobs and cron tasks for the Worker Service
 * 
 * Responsibilities:
 * - Hourly: Expire ninja matches
 * - Daily (midnight): Reset swipe limits, reset challenges, update leaderboards
 * - Continuous: Process notification queue
 * 
 * Uses node-cron for scheduling with the following patterns:
 * - Hourly: '0 * * * *' (every hour at minute 0)
 * - Daily: '0 0 * * *' (every day at midnight)
 */

import cron from 'node-cron';
import { executeNinjaExpireJob } from './ninjaExpireJob';
import { executeDailyResetJob } from './dailyResetJob';

let schedulerRunning = false;
const cronJobs: Map<string, cron.ScheduledTask> = new Map();

/**
 * Start the job scheduler
 * Initializes all background jobs with cron scheduling
 */
export const startJobScheduler = async (): Promise<void> => {
  try {
    if (schedulerRunning) {
      console.log('[Worker Service] Job scheduler already running');
      return;
    }

    schedulerRunning = true;
    console.log('[Worker Service] Job scheduler starting...');

    // Schedule hourly ninja match expiration job
    // Runs at the top of every hour (00:00, 01:00, 02:00, etc.)
    const ninjaExpireTask = cron.schedule('0 * * * *', async () => {
      try {
        console.log('[Worker Service] Executing hourly ninja expire job');
        await executeNinjaExpireJob();
      } catch (error) {
        console.error('[Worker Service] Error in ninja expire job:', error);
      }
    });
    cronJobs.set('ninja_expire', ninjaExpireTask);
    console.log('[Worker Service] Scheduled hourly ninja expire job (0 * * * *)');

    // Schedule daily reset job
    // Runs every day at midnight (00:00)
    const dailyResetTask = cron.schedule('0 0 * * *', async () => {
      try {
        console.log('[Worker Service] Executing daily reset job');
        await executeDailyResetJob();
      } catch (error) {
        console.error('[Worker Service] Error in daily reset job:', error);
      }
    });
    cronJobs.set('daily_reset', dailyResetTask);
    console.log('[Worker Service] Scheduled daily reset job (0 0 * * *)');

    // Schedule notification queue processor
    // Runs every minute to process queued notifications
    const notificationQueueTask = cron.schedule('* * * * *', async () => {
      try {
        // TODO: Implement notification queue processing
        // This would:
        // 1. Query pending notifications from Notification collection
        // 2. Check if optimal delivery time has been reached
        // 3. Send notifications via Firebase, Email, In-app
        // 4. Update notification status
        
        // For now, just log that it would run
        // console.log('[Worker Service] Processing notification queue');
      } catch (error) {
        console.error('[Worker Service] Error processing notification queue:', error);
      }
    });
    cronJobs.set('notification_queue', notificationQueueTask);
    console.log('[Worker Service] Scheduled notification queue processor (* * * * *)');

    console.log('[Worker Service] Job scheduler started successfully');
    console.log('[Worker Service] Active jobs:', Array.from(cronJobs.keys()).join(', '));
  } catch (error) {
    console.error('[Worker Service] Failed to start job scheduler:', error);
    schedulerRunning = false;
    throw error;
  }
};

/**
 * Stop the job scheduler
 * Gracefully shuts down all background jobs
 */
export const stopJobScheduler = async (): Promise<void> => {
  try {
    if (!schedulerRunning) {
      console.log('[Worker Service] Job scheduler not running');
      return;
    }

    console.log('[Worker Service] Stopping job scheduler...');

    // Stop all cron jobs
    for (const [jobName, task] of cronJobs.entries()) {
      try {
        task.stop();
        console.log(`[Worker Service] Stopped cron job: ${jobName}`);
      } catch (error) {
        console.error(`[Worker Service] Error stopping cron job ${jobName}:`, error);
      }
    }

    cronJobs.clear();
    schedulerRunning = false;
    console.log('[Worker Service] Job scheduler stopped successfully');
  } catch (error) {
    console.error('[Worker Service] Failed to stop job scheduler:', error);
    throw error;
  }
};

/**
 * Check if job scheduler is running
 */
export const isSchedulerRunning = (): boolean => {
  return schedulerRunning;
};

/**
 * Get list of active cron jobs
 */
export const getActiveJobs = (): string[] => {
  return Array.from(cronJobs.keys());
};

/**
 * Manually trigger a job (useful for testing)
 */
export const triggerJob = async (jobName: string): Promise<void> => {
  try {
    console.log(`[Worker Service] Manually triggering job: ${jobName}`);

    switch (jobName) {
      case 'ninja_expire':
        await executeNinjaExpireJob();
        break;
      case 'daily_reset':
        await executeDailyResetJob();
        break;
      default:
        throw new Error(`Unknown job: ${jobName}`);
    }

    console.log(`[Worker Service] Job ${jobName} completed successfully`);
  } catch (error) {
    console.error(`[Worker Service] Error triggering job ${jobName}:`, error);
    throw error;
  }
};

export default {
  startJobScheduler,
  stopJobScheduler,
  isSchedulerRunning,
  getActiveJobs,
  triggerJob
};
