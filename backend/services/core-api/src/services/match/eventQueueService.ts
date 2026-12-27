/**
 * Event Queue Service
 * Manages local event queue for Worker Service events
 * Handles retry logic for failed events
 */

import EventQueue, { IEventQueue } from '../../models/EventQueue';
import { getWorkerServiceClient } from '../clients/workerServiceClient';
import Logger from '../../utils/logger';
import mongoose from 'mongoose';

const logger = new Logger('EventQueueService');

/**
 * Queue a swipe event for processing
 */
export async function queueSwipeEvent(
  userId: string,
  targetUserId: string,
  swipeType: 'like' | 'pass',
  mode: string
): Promise<IEventQueue> {
  try {
    const event = new EventQueue({
      eventType: 'swipe',
      userId: new mongoose.Types.ObjectId(userId),
      targetUserId: new mongoose.Types.ObjectId(targetUserId),
      swipeType,
      mode,
      payload: {
        userId,
        targetUserId,
        swipeType,
        mode,
      },
      status: 'pending',
      retryCount: 0,
      maxRetries: 3,
    });

    await event.save();
    logger.info('Queued swipe event', {
      eventId: event._id,
      userId,
      targetUserId,
      swipeType,
      mode,
    });

    return event;
  } catch (error) {
    logger.error('Failed to queue swipe event', error as Error, {
      userId,
      targetUserId,
      swipeType,
      mode,
    });
    throw error;
  }
}

/**
 * Queue a match event for processing
 */
export async function queueMatchEvent(
  userId: string,
  targetUserId: string,
  matchId: string,
  mode: string
): Promise<IEventQueue> {
  try {
    const event = new EventQueue({
      eventType: 'match',
      userId: new mongoose.Types.ObjectId(userId),
      targetUserId: new mongoose.Types.ObjectId(targetUserId),
      matchId: new mongoose.Types.ObjectId(matchId),
      mode,
      payload: {
        userId,
        targetUserId,
        matchId,
        mode,
      },
      status: 'pending',
      retryCount: 0,
      maxRetries: 3,
    });

    await event.save();
    logger.info('Queued match event', {
      eventId: event._id,
      userId,
      targetUserId,
      matchId,
      mode,
    });

    return event;
  } catch (error) {
    logger.error('Failed to queue match event', error as Error, {
      userId,
      targetUserId,
      matchId,
      mode,
    });
    throw error;
  }
}

/**
 * Process pending events asynchronously
 * This should be called periodically (e.g., every 5 seconds)
 */
export async function processPendingEvents(): Promise<void> {
  try {
    const pendingEvents = await EventQueue.find({
      status: 'pending',
    })
      .sort({ createdAt: 1 })
      .limit(10);

    if (pendingEvents.length === 0) {
      return;
    }

    logger.debug(`Processing ${pendingEvents.length} pending events`);

    for (const event of pendingEvents) {
      await processEvent(event);
    }
  } catch (error) {
    logger.error('Error processing pending events', error as Error);
  }
}

/**
 * Process a single event
 */
async function processEvent(event: IEventQueue): Promise<void> {
  try {
    // Mark as processing
    event.status = 'processing';
    await event.save();

    const workerServiceClient = getWorkerServiceClient();

    if (event.eventType === 'swipe') {
      const response = await workerServiceClient.recordSwipeEvent({
        userId: event.userId.toString(),
        targetUserId: event.targetUserId.toString(),
        swipeType: event.swipeType || 'like',
        mode: event.mode,
      });

      if (response && response.success) {
        event.status = 'completed';
        await event.save();
        logger.info('Successfully processed swipe event', {
          eventId: event._id,
          userId: event.userId,
          targetUserId: event.targetUserId,
        });
      } else {
        throw new Error('Worker Service returned unsuccessful response');
      }
    } else if (event.eventType === 'match') {
      const response = await workerServiceClient.recordMatchEvent({
        userId: event.userId.toString(),
        targetUserId: event.targetUserId.toString(),
        matchId: event.matchId?.toString() || '',
        mode: event.mode,
      });

      if (response && response.success) {
        event.status = 'completed';
        await event.save();
        logger.info('Successfully processed match event', {
          eventId: event._id,
          userId: event.userId,
          targetUserId: event.targetUserId,
        });
      } else {
        throw new Error('Worker Service returned unsuccessful response');
      }
    }
  } catch (error) {
    logger.warn('Failed to process event, will retry', error as Error, {
      eventId: event._id,
      eventType: event.eventType,
      retryCount: event.retryCount,
      maxRetries: event.maxRetries,
    });

    // Update retry count and last error
    event.retryCount += 1;
    event.lastError = error instanceof Error ? error.message : 'Unknown error';
    event.lastRetryAt = new Date();

    if (event.retryCount >= event.maxRetries) {
      event.status = 'failed';
      logger.error('Event failed after max retries', error as Error, {
        eventId: event._id,
        eventType: event.eventType,
        retryCount: event.retryCount,
      });
    } else {
      event.status = 'pending';
    }

    await event.save();
  }
}

/**
 * Retry failed events
 * This should be called periodically (e.g., every minute)
 */
export async function retryFailedEvents(): Promise<void> {
  try {
    // Find events that failed and haven't been retried recently
    const failedEvents = await EventQueue.find({
      status: 'pending',
      retryCount: { $gt: 0 },
      lastRetryAt: {
        $lt: new Date(Date.now() - 30000), // Last retry was more than 30 seconds ago
      },
    })
      .sort({ lastRetryAt: 1 })
      .limit(5);

    if (failedEvents.length === 0) {
      return;
    }

    logger.debug(`Retrying ${failedEvents.length} failed events`);

    for (const event of failedEvents) {
      await processEvent(event);
    }
  } catch (error) {
    logger.error('Error retrying failed events', error as Error);
  }
}

/**
 * Get event queue statistics
 */
export async function getEventQueueStats(): Promise<{
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  total: number;
}> {
  try {
    const stats = await EventQueue.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    const result = {
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0,
      total: 0,
    };

    stats.forEach((stat: any) => {
      result[stat._id as keyof typeof result] = stat.count;
      result.total += stat.count;
    });

    return result;
  } catch (error) {
    logger.error('Error getting event queue stats', error as Error);
    throw error;
  }
}

/**
 * Clean up old completed events (older than 7 days)
 */
export async function cleanupOldEvents(): Promise<number> {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const result = await EventQueue.deleteMany({
      status: 'completed',
      createdAt: { $lt: sevenDaysAgo },
    });

    logger.info('Cleaned up old events', {
      deletedCount: result.deletedCount,
    });

    return result.deletedCount || 0;
  } catch (error) {
    logger.error('Error cleaning up old events', error as Error);
    throw error;
  }
}
