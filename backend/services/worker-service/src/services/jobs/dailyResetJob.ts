import { JobStatus } from '../../models/JobStatus';
import { Gamification } from '../../models/Gamification';
import * as gamificationService from '../gamification/gamificationService';

const JOB_ID = 'daily_reset_midnight';
const JOB_TYPE = 'daily_reset';

export const executeDailyResetJob = async (): Promise<{
  success: boolean;
  usersReset: number;
  challengesReset: number;
  leaderboardUpdated: boolean;
  errors: string[];
}> => {
  const startTime = Date.now();
  const errors: string[] = [];
  let challengesReset = 0;

  try {
    await JobStatus.findOneAndUpdate(
      { jobId: JOB_ID },
      { jobType: JOB_TYPE, status: 'running', lastRun: new Date(), retryCount: 0 },
      { upsert: true, new: true },
    );

    // Only reset challenge progress here. Swipe limits belong to Core API,
    // and leaderboard results are computed on demand rather than persisted.
    const users = await Gamification.find({}, { userId: 1 }).lean();
    const results = await Promise.allSettled(
      users.map(({ userId }) => gamificationService.resetDailyChallenges(userId)),
    );
    challengesReset = results.filter((result) => result.status === 'fulfilled').length;
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        errors.push(`Failed to reset challenges for user ${users[index].userId}: ${String(result.reason)}`);
      }
    });

    const duration = Date.now() - startTime;
    const success = errors.length === 0;
    await JobStatus.findOneAndUpdate(
      { jobId: JOB_ID },
      {
        jobType: JOB_TYPE,
        status: success ? 'completed' : 'failed',
        lastRun: new Date(),
        nextRun: calculateNextMidnight(),
        retryCount: errors.length,
        lastError: errors.length ? errors.join('; ').slice(0, 2000) : undefined,
        data: { challengesReset, duration, errorCount: errors.length },
      },
      { upsert: true },
    );

    return { success, usersReset: 0, challengesReset, leaderboardUpdated: false, errors };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    errors.push(errorMessage);
    await JobStatus.findOneAndUpdate(
      { jobId: JOB_ID },
      { jobType: JOB_TYPE, status: 'failed', lastRun: new Date(), lastError: errorMessage },
      { upsert: true },
    );
    return { success: false, usersReset: 0, challengesReset, leaderboardUpdated: false, errors };
  }
};

const calculateNextMidnight = (): Date => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  return tomorrow;
};

export default { executeDailyResetJob, JOB_ID, JOB_TYPE };
