/**
 * Event Processor
 * Runs periodically to process pending events from the event queue
 * Handles retry logic and cleanup
 */

import Logger from '../../utils/logger';
import { processPendingEvents, retryFailedEvents, cleanupOldEvents, getEventQueueStats } from './eventQueueService';

const logger = new Logger('EventProcessor');

let processingInterval: NodeJS.Timeout | null = null;
let retryInterval: NodeJS.Timeout | null = null;
let cleanupInterval: NodeJS.Timeout | null = null;

/**
 * Start the event processor
 * Processes pending events every 5 seconds
 * Retries failed events every 30 seconds
 * Cleans up old events every hour
 */
export function startEventProcessor(): void {
  if (processingInterval) {
    logger.warn('Event processor is already running');
    return;
  }

  logger.info('Starting event processor');

  // Process pending events every 5 seconds
  processingInterval = setInterval(async () => {
    try {
      await processPendingEvents();
    } catch (error) {
      logger.error('Error in event processing interval', error as Error);
    }
  }, 5000);

  // Retry failed events every 30 seconds
  retryInterval = setInterval(async () => {
    try {
      await retryFailedEvents();
    } catch (error) {
      logger.error('Error in retry interval', error as Error);
    }
  }, 30000);

  // Clean up old events every hour
  cleanupInterval = setInterval(async () => {
    try {
      await cleanupOldEvents();
    } catch (error) {
      logger.error('Error in cleanup interval', error as Error);
    }
  }, 60 * 60 * 1000);

  logger.info('Event processor started successfully');
}

/**
 * Stop the event processor
 */
export function stopEventProcessor(): void {
  if (processingInterval) {
    clearInterval(processingInterval);
    processingInterval = null;
  }

  if (retryInterval) {
    clearInterval(retryInterval);
    retryInterval = null;
  }

  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }

  logger.info('Event processor stopped');
}

/**
 * Get event processor status
 */
export async function getEventProcessorStatus(): Promise<{
  running: boolean;
  stats: Awaited<ReturnType<typeof getEventQueueStats>>;
}> {
  try {
    const stats = await getEventQueueStats();
    return {
      running: processingInterval !== null,
      stats,
    };
  } catch (error) {
    logger.error('Error getting event processor status', error as Error);
    throw error;
  }
}
