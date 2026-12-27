import { JobStatus } from '../../models/JobStatus';
import { Match } from '../../models/Match';
import { NotificationService } from '../notifications/notificationService';

const JOB_ID = 'ninja_expire_hourly';
const JOB_TYPE = 'ninja_expire';
const NINJA_MATCH_TTL_MS = 24 * 60 * 60 * 1000;

export const executeNinjaExpireJob = async (): Promise<{
  success: boolean;
  expiredCount: number;
  notificationsSent: number;
  errors: string[];
}> => {
  const errors: string[] = [];
  let expiredCount = 0;
  let notificationsSent = 0;

  try {
    await JobStatus.findOneAndUpdate(
      { jobId: JOB_ID },
      { jobType: JOB_TYPE, status: 'running', lastRun: new Date(), retryCount: 0 },
      { upsert: true, new: true },
    );

    const expiredMatches = await Match.find({
      mode: 'ninja',
      isMatch: true,
      status: { $in: ['active', 'accepted'] },
      createdAt: { $lte: new Date(Date.now() - NINJA_MATCH_TTL_MS) },
    }).select('_id userId targetUserId users').lean();

    for (const match of expiredMatches) {
      const update = await Match.updateOne(
        { _id: match._id, status: { $in: ['active', 'accepted'] } },
        { $set: { status: 'expired' } },
      );
      if (update.modifiedCount === 0) continue;
      expiredCount++;

      const users = [match.userId, match.targetUserId]
        .filter((value): value is NonNullable<typeof value> => value !== undefined && value !== null)
        .map(String);
      const uniqueUsers = [...new Set(users)];
      const outcomes = await Promise.allSettled(uniqueUsers.map((userId) =>
        NotificationService.sendToUser({
          userId,
          type: 'ninja_match_expired',
          title: 'Ninja match expired',
          body: 'Your Ninja match has expired. Find a new match to keep connecting.',
          data: { matchId: String(match._id) },
          priority: 'medium',
        }),
      ));
      notificationsSent += outcomes.reduce((count, outcome) =>
        count + (outcome.status === 'fulfilled' && outcome.value.success > 0 ? 1 : 0), 0);
      outcomes.forEach((outcome, index) => {
        if (outcome.status === 'rejected') {
          errors.push(`Match ${String(match._id)} notification failed for ${uniqueUsers[index]}: ${String(outcome.reason)}`);
        }
      });
    }

    const success = errors.length === 0;
    await JobStatus.findOneAndUpdate(
      { jobId: JOB_ID },
      {
        jobType: JOB_TYPE,
        status: success ? 'completed' : 'failed',
        lastRun: new Date(),
        nextRun: new Date(Date.now() + 60 * 60 * 1000),
        retryCount: errors.length,
        lastError: errors.length ? errors.join('; ').slice(0, 2000) : undefined,
        data: { expiredCount, notificationsSent, errorCount: errors.length },
      },
      { upsert: true },
    );

    return { success, expiredCount, notificationsSent, errors };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    errors.push(errorMessage);
    await JobStatus.findOneAndUpdate(
      { jobId: JOB_ID },
      { jobType: JOB_TYPE, status: 'failed', lastRun: new Date(), lastError: errorMessage },
      { upsert: true },
    );
    return { success: false, expiredCount, notificationsSent, errors };
  }
};

export default { executeNinjaExpireJob, JOB_ID, JOB_TYPE };
