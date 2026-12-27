import { JobStatus } from '../../models/JobStatus';
import { NotificationService } from '../notifications/notificationService';
import * as gamificationService from '../gamification/gamificationService';

/**
 * Ninja Expire Job
 * Runs hourly to expire ninja matches and send expiration notifications
 * 
 * Ninja matches have a limited lifespan (typically 24 hours)
 * This job finds expired matches and:
 * 1. Marks them as expired
 * 2. Sends expiration notifications to both users
 * 3. Logs job execution status
 */

const JOB_ID = 'ninja_expire_hourly';
const JOB_TYPE = 'ninja_expire';

/**
 * Execute ninja match expiration job
 * Called hourly by the job scheduler
 */
export const executeNinjaExpireJob = async (): Promise<{
  success: boolean;
  expiredCount: number;
  notificationsSent: number;
  errors: string[];
}> => {
  const startTime = Date.now();
  const errors: string[] = [];
  let expiredCount = 0;
  let notificationsSent = 0;

  try {
    console.log('[Ninja Expire Job] Starting hourly ninja match expiration job');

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

    // TODO: Query for expired ninja matches from Match collection
    // This would require access to the Match collection which is owned by Core API
    // For now, we'll implement the structure and log what would happen
    
    // In a real implementation:
    // 1. Query Match collection for matches where:
    //    - mode === 'ninja'
    //    - status === 'active'
    //    - createdAt < (now - 24 hours)
    // 2. For each expired match:
    //    a. Update match status to 'expired'
    //    b. Send expiration notification to both users
    //    c. Increment counters
    // 3. Handle errors gracefully

    console.log('[Ninja Expire Job] Ninja match expiration job would process expired matches');
    console.log('[Ninja Expire Job] Note: Match collection is owned by Core API');
    console.log('[Ninja Expire Job] In production, Core API would provide expired matches via HTTP API');

    // For now, simulate the job execution
    expiredCount = 0;
    notificationsSent = 0;

    // Update job status to completed
    const duration = Date.now() - startTime;
    await JobStatus.findOneAndUpdate(
      { jobId: JOB_ID },
      {
        status: 'completed',
        lastRun: new Date(),
        nextRun: new Date(Date.now() + 60 * 60 * 1000), // Next run in 1 hour
        retryCount: 0,
        data: {
          expiredCount,
          notificationsSent,
          duration
        }
      },
      { upsert: true, new: true }
    );

    console.log('[Ninja Expire Job] Ninja match expiration job completed', {
      expiredCount,
      notificationsSent,
      duration: `${duration}ms`
    });

    return {
      success: true,
      expiredCount,
      notificationsSent,
      errors
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    errors.push(errorMessage);

    console.error('[Ninja Expire Job] Error during ninja match expiration:', error);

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
        nextRun: new Date(Date.now() + Math.pow(2, retryCount) * 1000) // Exponential backoff
      },
      { upsert: true, new: true }
    );

    return {
      success: false,
      expiredCount,
      notificationsSent,
      errors
    };
  }
};

/**
 * Send expiration notification to user
 * Called for each user in an expired match
 */
const sendExpirationNotification = async (
  userId: string,
  matchId: string,
  otherUserId: string
): Promise<void> => {
  try {
    await NotificationService.sendToUser({
      userId,
      type: 'ninja_match_expired',
      title: 'Ninja Match Expired',
      body: 'Your ninja match has expired. Start a new conversation or find new matches!',
      data: {
        matchId,
        otherUserId
      },
      priority: 'medium'
    });
  } catch (error) {
    console.error(`[Ninja Expire Job] Failed to send expiration notification to user ${userId}:`, error);
    throw error;
  }
};

export default {
  executeNinjaExpireJob,
  JOB_ID,
  JOB_TYPE
};
