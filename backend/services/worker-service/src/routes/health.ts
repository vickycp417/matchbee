import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { isSchedulerRunning, getActiveJobs } from '../services/jobs/jobScheduler';

const router = Router();

/**
 * GET /api/health
 * Health check endpoint with database connectivity and job scheduler status checks
 * 
 * Returns:
 * - 200 OK: Service is healthy
 * - 503 Service Unavailable: Service is unhealthy
 * 
 * Checks performed:
 * 1. Database connectivity: Verifies MongoDB connection is active
 * 2. Job scheduler status: Verifies job scheduler is running and has active jobs
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const checks: any = {};
    let isHealthy = true;

    // Check 1: Database Connectivity
    try {
      const dbState = mongoose.connection.readyState;
      // readyState: 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
      if (dbState === 1) {
        checks.database = {
          status: 'ok',
          connected: true,
          readyState: dbState
        };
      } else {
        checks.database = {
          status: 'degraded',
          connected: false,
          readyState: dbState,
          message: 'Database connection not ready'
        };
        isHealthy = false;
      }
    } catch (dbError: any) {
      checks.database = {
        status: 'error',
        connected: false,
        error: dbError.message
      };
      isHealthy = false;
    }

    // Check 2: Job Scheduler Status
    try {
      const schedulerRunning = isSchedulerRunning();
      const activeJobs = getActiveJobs();

      if (schedulerRunning && activeJobs.length > 0) {
        checks.jobScheduler = {
          status: 'ok',
          running: true,
          activeJobs: activeJobs,
          jobCount: activeJobs.length
        };
      } else if (schedulerRunning) {
        checks.jobScheduler = {
          status: 'degraded',
          running: true,
          activeJobs: activeJobs,
          jobCount: activeJobs.length,
          message: 'Job scheduler running but no active jobs'
        };
        isHealthy = false;
      } else {
        checks.jobScheduler = {
          status: 'error',
          running: false,
          message: 'Job scheduler is not running'
        };
        isHealthy = false;
      }
    } catch (schedulerError: any) {
      checks.jobScheduler = {
        status: 'error',
        error: schedulerError.message
      };
      isHealthy = false;
    }

    // Return response based on health status
    if (isHealthy) {
      res.status(200).json({
        success: true,
        message: 'Worker Service is healthy',
        service: 'worker-service',
        timestamp: new Date().toISOString(),
        checks: checks
      });
    } else {
      res.status(503).json({
        success: false,
        message: 'Worker Service is degraded or unhealthy',
        service: 'worker-service',
        timestamp: new Date().toISOString(),
        checks: checks
      });
    }
  } catch (error: any) {
    console.error('[Worker Service] Health check error:', error);
    res.status(503).json({
      success: false,
      message: 'Worker Service is unhealthy',
      service: 'worker-service',
      timestamp: new Date().toISOString(),
      error: error.message,
      checks: {
        database: { status: 'unknown', error: 'Health check failed' },
        jobScheduler: { status: 'unknown', error: 'Health check failed' }
      }
    });
  }
});

export default router;
