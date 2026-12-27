import { Request, Response } from 'express';
import { JobStatus, IJobStatus } from '../models/JobStatus';
import { v4 as uuidv4 } from 'uuid';

/**
 * Job Controller for Worker Service
 * Handles job status retrieval and retry logic
 */

interface JobStatusRequest {
  jobType?: string;
  status?: string;
}

interface JobRetryRequest {
  jobId: string;
}

/**
 * Get status of background jobs
 * Returns status of all scheduled jobs, queued events, and failed retries
 */
export const getJobStatus = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { jobType, status } = req.query as JobStatusRequest;

    // Build query filter
    const filter: Record<string, any> = {};
    if (jobType) {
      filter.jobType = jobType;
    }
    if (status) {
      filter.status = status;
    }

    // Fetch job statuses from database
    const jobs = await JobStatus.find(filter)
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    // Group jobs by type for summary
    const summary: Record<string, any> = {
      ninja_expire: { status: 'unknown', lastRun: null, nextRun: null },
      daily_reset: { status: 'unknown', lastRun: null, nextRun: null },
      notification_queue: { status: 'unknown', pending: 0 },
      event_processing: { status: 'unknown', pending: 0 }
    };

    // Populate summary from database records
    jobs.forEach((job) => {
      if (summary[job.jobType]) {
        summary[job.jobType].status = job.status;
        summary[job.jobType].lastRun = job.lastRun;
        summary[job.jobType].nextRun = job.nextRun;
        summary[job.jobType].retryCount = job.retryCount;
        summary[job.jobType].lastError = job.lastError;
      }
    });

    // Count pending jobs by type
    const pendingCounts = await JobStatus.aggregate([
      { $match: { status: 'pending' } },
      { $group: { _id: '$jobType', count: { $sum: 1 } } }
    ]);

    pendingCounts.forEach((item) => {
      if (summary[item._id]) {
        summary[item._id].pending = item.count;
      }
    });

    res.status(200).json({
      success: true,
      jobs: summary,
      details: jobs,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('[Worker Service] Job status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get job status',
      code: 'JOB_STATUS_ERROR',
      error: error.message
    });
  }
};

/**
 * Retry a failed job
 * Finds a failed job and retries it with exponential backoff
 */
export const retryJob = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { jobId } = req.body as JobRetryRequest;

    // Validate required fields
    if (!jobId) {
      res.status(400).json({
        success: false,
        message: 'Missing required field: jobId',
        code: 'INVALID_REQUEST'
      });
      return;
    }

    // Find the job
    const job = await JobStatus.findOne({ jobId });

    if (!job) {
      res.status(404).json({
        success: false,
        message: `Job not found: ${jobId}`,
        code: 'JOB_NOT_FOUND'
      });
      return;
    }

    // Check if job can be retried
    if (job.retryCount >= job.maxRetries) {
      res.status(400).json({
        success: false,
        message: `Job has exceeded max retries (${job.maxRetries})`,
        code: 'MAX_RETRIES_EXCEEDED'
      });
      return;
    }

    // Calculate exponential backoff delay (1s, 2s, 4s)
    const backoffDelays = [1000, 2000, 4000];
    const delayMs = backoffDelays[Math.min(job.retryCount, backoffDelays.length - 1)];
    const nextRun = new Date(Date.now() + delayMs);

    // Update job for retry
    job.status = 'pending';
    job.retryCount += 1;
    job.nextRun = nextRun;
    job.lastError = undefined;
    await job.save();

    console.log(`[Worker Service] Job retry scheduled: ${jobId}`, {
      retryCount: job.retryCount,
      nextRun: nextRun.toISOString(),
      backoffMs: delayMs
    });

    res.status(200).json({
      success: true,
      retried: true,
      jobId,
      retryCount: job.retryCount,
      nextRun: nextRun.toISOString(),
      backoffMs: delayMs,
      message: 'Job scheduled for retry'
    });
  } catch (error: any) {
    console.error('[Worker Service] Job retry error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retry job',
      code: 'JOB_RETRY_ERROR',
      error: error.message
    });
  }
};

export default {
  getJobStatus,
  retryJob
};
