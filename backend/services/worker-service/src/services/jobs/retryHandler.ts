import { JobStatus, IJobStatus } from '../../models/JobStatus';

/**
 * Retry Handler for Worker Service
 * Manages retry logic with exponential backoff for failed operations
 * 
 * Features:
 * - Exponential backoff: 1s, 2s, 4s
 * - Max 3 retries per operation
 * - Persistent retry queue in MongoDB
 * - Automatic retry scheduling
 * - Error tracking and logging
 */

/**
 * Generate a unique operation ID
 */
const generateOperationId = (): string => {
  return `retry_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

export interface RetryableOperation {
  operationId: string;
  operationType: string;
  data: Record<string, any>;
  retryCount: number;
  maxRetries: number;
  lastError?: string;
  nextRetryTime?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Backoff delays in milliseconds
 * Retry 1: 1 second
 * Retry 2: 2 seconds
 * Retry 3: 4 seconds
 */
const BACKOFF_DELAYS = [1000, 2000, 4000];
const MAX_RETRIES = 3;

/**
 * Calculate the delay for the next retry based on retry count
 * Uses exponential backoff: 1s, 2s, 4s
 * 
 * @param retryCount - Current retry attempt number (0-based)
 * @returns Delay in milliseconds
 */
export const calculateBackoffDelay = (retryCount: number): number => {
  if (retryCount < 0) {
    return 0;
  }
  
  // Cap at the last backoff delay for retries beyond the array length
  const index = Math.min(retryCount, BACKOFF_DELAYS.length - 1);
  return BACKOFF_DELAYS[index];
};

/**
 * Calculate the next retry time based on current retry count
 * 
 * @param retryCount - Current retry attempt number (0-based)
 * @returns Date when the next retry should occur
 */
export const calculateNextRetryTime = (retryCount: number): Date => {
  const delayMs = calculateBackoffDelay(retryCount);
  return new Date(Date.now() + delayMs);
};

/**
 * Queue an operation for retry
 * Persists the operation to MongoDB for later retry
 * 
 * @param operationType - Type of operation (e.g., 'event_processing', 'notification_delivery')
 * @param data - Operation data to retry
 * @param error - Error that caused the retry
 * @returns Operation ID for tracking
 */
export const queueForRetry = async (
  operationType: string,
  data: Record<string, any>,
  error?: Error
): Promise<string> => {
  try {
    const operationId = generateOperationId();
    const now = new Date();

    const jobStatus = new JobStatus({
      jobId: operationId,
      jobType: 'event_processing',
      status: 'pending',
      retryCount: 0,
      maxRetries: MAX_RETRIES,
      lastError: error?.message || 'Unknown error',
      lastRun: now,
      nextRun: calculateNextRetryTime(0),
      data: {
        operationType,
        operationData: data,
        originalError: error?.message
      }
    });

    await jobStatus.save();

    console.log(`[Retry Handler] Operation queued for retry: ${operationId}`, {
      operationType,
      retryCount: 0,
      nextRetryTime: calculateNextRetryTime(0),
      error: error?.message
    });

    return operationId;
  } catch (error) {
    console.error('[Retry Handler] Failed to queue operation for retry:', error);
    throw error;
  }
};

/**
 * Retry a failed operation
 * Increments retry count and reschedules if retries remain
 * 
 * @param operationId - ID of the operation to retry
 * @param retryFn - Function to execute for the retry
 * @returns Success status
 */
export const retryOperation = async (
  operationId: string,
  retryFn: (data: Record<string, any>) => Promise<void>
): Promise<boolean> => {
  try {
    // Fetch the operation from the retry queue
    const jobStatus = await JobStatus.findOne({ jobId: operationId });

    if (!jobStatus) {
      console.warn(`[Retry Handler] Operation not found: ${operationId}`);
      return false;
    }

    // Check if max retries exceeded
    if (jobStatus.retryCount >= jobStatus.maxRetries) {
      console.error(`[Retry Handler] Max retries exceeded for operation: ${operationId}`, {
        retryCount: jobStatus.retryCount,
        maxRetries: jobStatus.maxRetries
      });

      // Update status to failed
      await JobStatus.updateOne(
        { jobId: operationId },
        {
          status: 'failed',
          updatedAt: new Date()
        }
      );

      return false;
    }

    // Update status to running
    await JobStatus.updateOne(
      { jobId: operationId },
      {
        status: 'running',
        lastRun: new Date()
      }
    );

    try {
      // Execute the retry function
      const operationData = jobStatus.data?.operationData || {};
      await retryFn(operationData);

      // Mark as completed
      await JobStatus.updateOne(
        { jobId: operationId },
        {
          status: 'completed',
          updatedAt: new Date()
        }
      );

      console.log(`[Retry Handler] Operation completed successfully: ${operationId}`, {
        retryCount: jobStatus.retryCount
      });

      return true;
    } catch (error) {
      // Increment retry count
      const newRetryCount = jobStatus.retryCount + 1;
      const nextRetryTime = calculateNextRetryTime(newRetryCount);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      console.warn(`[Retry Handler] Operation retry failed: ${operationId}`, {
        retryCount: newRetryCount,
        maxRetries: jobStatus.maxRetries,
        nextRetryTime,
        error: errorMessage
      });

      // Update retry count and schedule next retry
      await JobStatus.updateOne(
        { jobId: operationId },
        {
          status: newRetryCount < jobStatus.maxRetries ? 'pending' : 'failed',
          retryCount: newRetryCount,
          lastError: errorMessage,
          nextRun: newRetryCount < jobStatus.maxRetries ? nextRetryTime : undefined,
          updatedAt: new Date()
        }
      );

      return false;
    }
  } catch (error) {
    console.error(`[Retry Handler] Error retrying operation ${operationId}:`, error);
    throw error;
  }
};

/**
 * Get pending operations ready for retry
 * Returns operations where nextRun is in the past
 * 
 * @param limit - Maximum number of operations to return
 * @returns Array of pending operations
 */
export const getPendingRetries = async (limit: number = 10): Promise<IJobStatus[]> => {
  try {
    const now = new Date();

    const pendingOperations = await JobStatus.find({
      status: 'pending',
      nextRun: { $lte: now },
      retryCount: { $lt: MAX_RETRIES }
    })
      .limit(limit)
      .sort({ nextRun: 1 });

    return pendingOperations;
  } catch (error) {
    console.error('[Retry Handler] Error fetching pending retries:', error);
    throw error;
  }
};

/**
 * Process all pending retries
 * Executes retry function for each pending operation
 * 
 * @param retryFn - Function to execute for each retry
 * @returns Number of operations processed
 */
export const processPendingRetries = async (
  retryFn: (data: Record<string, any>) => Promise<void>
): Promise<number> => {
  try {
    const pendingOperations = await getPendingRetries();

    if (pendingOperations.length === 0) {
      return 0;
    }

    console.log(`[Retry Handler] Processing ${pendingOperations.length} pending retries`);

    let processedCount = 0;

    for (const operation of pendingOperations) {
      try {
        const success = await retryOperation(operation.jobId, retryFn);
        if (success) {
          processedCount++;
        }
      } catch (error) {
        console.error(
          `[Retry Handler] Error processing retry for operation ${operation.jobId}:`,
          error
        );
      }
    }

    console.log(`[Retry Handler] Processed ${processedCount}/${pendingOperations.length} retries`);

    return processedCount;
  } catch (error) {
    console.error('[Retry Handler] Error processing pending retries:', error);
    throw error;
  }
};

/**
 * Get retry statistics
 * Returns counts of operations by status
 * 
 * @returns Retry statistics
 */
export const getRetryStats = async (): Promise<{
  pending: number;
  running: number;
  completed: number;
  failed: number;
  total: number;
}> => {
  try {
    const stats = await JobStatus.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const result = {
      pending: 0,
      running: 0,
      completed: 0,
      failed: 0,
      total: 0
    };

    for (const stat of stats) {
      result[stat._id as keyof typeof result] = stat.count;
      result.total += stat.count;
    }

    return result;
  } catch (error) {
    console.error('[Retry Handler] Error getting retry statistics:', error);
    throw error;
  }
};

/**
 * Clear completed retries older than specified days
 * Helps keep the retry queue clean
 * 
 * @param daysOld - Number of days to keep (default: 7)
 * @returns Number of records deleted
 */
export const clearOldCompletedRetries = async (daysOld: number = 7): Promise<number> => {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const result = await JobStatus.deleteMany({
      status: 'completed',
      updatedAt: { $lt: cutoffDate }
    });

    console.log(`[Retry Handler] Cleared ${result.deletedCount} old completed retries`);

    return result.deletedCount || 0;
  } catch (error) {
    console.error('[Retry Handler] Error clearing old completed retries:', error);
    throw error;
  }
};

/**
 * Clear failed retries older than specified days
 * Helps keep the retry queue clean
 * 
 * @param daysOld - Number of days to keep (default: 30)
 * @returns Number of records deleted
 */
export const clearOldFailedRetries = async (daysOld: number = 30): Promise<number> => {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const result = await JobStatus.deleteMany({
      status: 'failed',
      updatedAt: { $lt: cutoffDate }
    });

    console.log(`[Retry Handler] Cleared ${result.deletedCount} old failed retries`);

    return result.deletedCount || 0;
  } catch (error) {
    console.error('[Retry Handler] Error clearing old failed retries:', error);
    throw error;
  }
};

export default {
  calculateBackoffDelay,
  calculateNextRetryTime,
  queueForRetry,
  retryOperation,
  getPendingRetries,
  processPendingRetries,
  getRetryStats,
  clearOldCompletedRetries,
  clearOldFailedRetries
};
