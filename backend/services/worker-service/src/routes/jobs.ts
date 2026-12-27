import { Router } from 'express';
import { serviceAuthMiddleware } from '../middleware/auth';
import { getJobStatus, retryJob } from '../controllers/jobController';

const router = Router();

/**
 * GET /api/jobs/status
 * Get status of background jobs
 * Query params:
 *   - jobType: Filter by job type (ninja_expire, daily_reset, notification_queue, event_processing)
 *   - status: Filter by status (pending, running, completed, failed)
 */
router.get('/status', serviceAuthMiddleware, getJobStatus);

/**
 * POST /api/jobs/retry
 * Retry a failed job with exponential backoff
 * Request body:
 *   - jobId: The ID of the job to retry
 */
router.post('/retry', serviceAuthMiddleware, retryJob);

export default router;
