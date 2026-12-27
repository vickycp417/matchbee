import { Request, Response } from 'express';
import * as eventProcessor from '../services/events/eventProcessor';

/**
 * Event Controller for Worker Service
 * Handles swipe and match events from Core API
 * Validates requests and queues events for asynchronous processing
 */

interface SwipeEventRequest {
  userId: string;
  targetUserId: string;
  swipeType: 'like' | 'pass';
  mode?: string;
}

interface MatchEventRequest {
  userId: string;
  targetUserId: string;
  matchId: string;
  mode?: string;
}

/**
 * Handle swipe event from Core API
 * Records swipe, updates gamification, checks challenges
 * Returns immediately without waiting for processing
 */
export const handleSwipeEvent = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { userId, targetUserId, swipeType, mode } = req.body as SwipeEventRequest;

    // Validate required fields
    if (!userId || !targetUserId || !swipeType) {
      res.status(400).json({
        success: false,
        message: 'Missing required fields: userId, targetUserId, swipeType',
        code: 'INVALID_REQUEST'
      });
      return;
    }

    // Validate swipeType
    if (!['like', 'pass'].includes(swipeType)) {
      res.status(400).json({
        success: false,
        message: 'Invalid swipeType. Must be "like" or "pass"',
        code: 'INVALID_SWIPE_TYPE'
      });
      return;
    }

    // Queue event for asynchronous processing
    const eventId = await eventProcessor.queueSwipeEvent(
      userId,
      targetUserId,
      swipeType,
      mode
    );

    console.log(`[Worker Service] Swipe event queued: ${eventId}`, {
      userId,
      targetUserId,
      swipeType,
      mode,
      timestamp: new Date().toISOString()
    });

    // Return success immediately (non-blocking)
    res.status(200).json({
      success: true,
      queued: true,
      eventId,
      message: 'Swipe event queued for processing'
    });
  } catch (error: any) {
    console.error('[Worker Service] Swipe event error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process swipe event',
      code: 'SWIPE_ERROR',
      error: error.message
    });
  }
};

/**
 * Handle match event from Core API
 * Generates notifications, updates gamification, queues notifications
 * Returns immediately without waiting for processing
 */
export const handleMatchEvent = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { userId, targetUserId, matchId, mode } = req.body as MatchEventRequest;

    // Validate required fields
    if (!userId || !targetUserId || !matchId) {
      res.status(400).json({
        success: false,
        message: 'Missing required fields: userId, targetUserId, matchId',
        code: 'INVALID_REQUEST'
      });
      return;
    }

    // Queue event for asynchronous processing
    const eventId = await eventProcessor.queueMatchEvent(
      userId,
      targetUserId,
      matchId,
      mode
    );

    console.log(`[Worker Service] Match event queued: ${eventId}`, {
      userId,
      targetUserId,
      matchId,
      mode,
      timestamp: new Date().toISOString()
    });

    // Return success immediately (non-blocking)
    res.status(200).json({
      success: true,
      queued: true,
      eventId,
      message: 'Match event queued for processing'
    });
  } catch (error: any) {
    console.error('[Worker Service] Match event error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process match event',
      code: 'MATCH_ERROR',
      error: error.message
    });
  }
};

export default {
  handleSwipeEvent,
  handleMatchEvent
};
