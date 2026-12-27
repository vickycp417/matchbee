import { v4 as uuidv4 } from 'uuid';
import * as gamificationService from '../gamification/gamificationService';
import { NotificationService } from '../notifications/notificationService';

/**
 * Event Processor for Worker Service
 * Handles asynchronous processing of swipe and match events from Core API
 * Updates gamification, generates notifications, and manages challenges
 */

export interface SwipeEvent {
  eventId: string;
  userId: string;
  targetUserId: string;
  swipeType: 'like' | 'pass';
  mode?: string;
  timestamp: Date;
}

export interface MatchEvent {
  eventId: string;
  userId: string;
  targetUserId: string;
  matchId: string;
  mode?: string;
  timestamp: Date;
}

/**
 * Process swipe event asynchronously
 * - Update gamification points for swiper
 * - Check for challenge completion
 * - Update badges if applicable
 */
export const processSwipeEvent = async (event: SwipeEvent): Promise<void> => {
  try {
    console.log(`[Event Processor] Processing swipe event: ${event.eventId}`, {
      userId: event.userId,
      targetUserId: event.targetUserId,
      swipeType: event.swipeType,
      mode: event.mode
    });

    // Only award points for "like" swipes
    if (event.swipeType === 'like') {
      // Award points for liking a profile
      const gamificationResponse = await gamificationService.updateGamification({
        userId: event.userId,
        action: 'swipe',
        points: 10, // Base points for a swipe
        metadata: {
          targetUserId: event.targetUserId,
          swipeType: event.swipeType,
          mode: event.mode
        }
      });

      console.log(`[Event Processor] Swipe event processed successfully: ${event.eventId}`, {
        userId: event.userId,
        newPoints: gamificationResponse.newPoints,
        newLevel: gamificationResponse.newLevel,
        badgesEarned: gamificationResponse.badgesEarned,
        challengesCompleted: gamificationResponse.challengesCompleted
      });

      // Log badges earned if any
      if (gamificationResponse.badgesEarned && gamificationResponse.badgesEarned.length > 0) {
        console.log(`[Event Processor] Badges earned for user ${event.userId}:`, gamificationResponse.badgesEarned);
      }

      // Log challenges completed if any
      if (gamificationResponse.challengesCompleted && gamificationResponse.challengesCompleted.length > 0) {
        console.log(`[Event Processor] Challenges completed for user ${event.userId}:`, gamificationResponse.challengesCompleted);
      }
    } else {
      // Pass swipes don't award points but still count toward challenges
      console.log(`[Event Processor] Pass swipe recorded for user ${event.userId} on target ${event.targetUserId}`);
    }
  } catch (error) {
    console.error(`[Event Processor] Error processing swipe event ${event.eventId}:`, error);
    throw error;
  }
};

/**
 * Process match event asynchronously
 * - Generate match notifications for both users
 * - Update gamification points for both users
 * - Queue notifications for delivery
 * - Update badges if applicable
 */
export const processMatchEvent = async (event: MatchEvent): Promise<void> => {
  try {
    console.log(`[Event Processor] Processing match event: ${event.eventId}`, {
      userId: event.userId,
      targetUserId: event.targetUserId,
      matchId: event.matchId,
      mode: event.mode
    });

    // Award points to both users for matching
    const [user1Response, user2Response] = await Promise.all([
      gamificationService.updateGamification({
        userId: event.userId,
        action: 'match',
        points: 50, // Base points for a match
        metadata: {
          matchedUserId: event.targetUserId,
          matchId: event.matchId,
          mode: event.mode
        }
      }),
      gamificationService.updateGamification({
        userId: event.targetUserId,
        action: 'match',
        points: 50, // Base points for a match
        metadata: {
          matchedUserId: event.userId,
          matchId: event.matchId,
          mode: event.mode
        }
      })
    ]);

    console.log(`[Event Processor] Gamification updated for both users:`, {
      user1: {
        userId: event.userId,
        newPoints: user1Response.newPoints,
        newLevel: user1Response.newLevel
      },
      user2: {
        userId: event.targetUserId,
        newPoints: user2Response.newPoints,
        newLevel: user2Response.newLevel
      }
    });

    // Generate and queue notifications for both users
    await Promise.all([
      NotificationService.sendToUser({
        userId: event.userId,
        type: 'new_match',
        title: 'New Match!',
        body: 'You have a new match. Start chatting now!',
        data: {
          matchId: event.matchId,
          targetUserId: event.targetUserId,
          mode: event.mode
        },
        priority: 'high'
      }),
      NotificationService.sendToUser({
        userId: event.targetUserId,
        type: 'new_match',
        title: 'New Match!',
        body: 'You have a new match. Start chatting now!',
        data: {
          matchId: event.matchId,
          targetUserId: event.userId,
          mode: event.mode
        },
        priority: 'high'
      })
    ]);

    console.log(`[Event Processor] Match notifications queued for both users:`, {
      user1: event.userId,
      user2: event.targetUserId,
      matchId: event.matchId
    });

    // Log badges earned if any
    if (user1Response.badgesEarned && user1Response.badgesEarned.length > 0) {
      console.log(`[Event Processor] Badges earned for user ${event.userId}:`, user1Response.badgesEarned);
    }
    if (user2Response.badgesEarned && user2Response.badgesEarned.length > 0) {
      console.log(`[Event Processor] Badges earned for user ${event.targetUserId}:`, user2Response.badgesEarned);
    }

    // Log challenges completed if any
    if (user1Response.challengesCompleted && user1Response.challengesCompleted.length > 0) {
      console.log(`[Event Processor] Challenges completed for user ${event.userId}:`, user1Response.challengesCompleted);
    }
    if (user2Response.challengesCompleted && user2Response.challengesCompleted.length > 0) {
      console.log(`[Event Processor] Challenges completed for user ${event.targetUserId}:`, user2Response.challengesCompleted);
    }

    console.log(`[Event Processor] Match event processed successfully: ${event.eventId}`);
  } catch (error) {
    console.error(`[Event Processor] Error processing match event ${event.eventId}:`, error);
    throw error;
  }
};

/**
 * Queue a swipe event for asynchronous processing
 * Returns immediately without waiting for processing
 */
export const queueSwipeEvent = async (
  userId: string,
  targetUserId: string,
  swipeType: 'like' | 'pass',
  mode?: string
): Promise<string> => {
  const eventId = `evt_${uuidv4()}`;
  const event: SwipeEvent = {
    eventId,
    userId,
    targetUserId,
    swipeType,
    mode,
    timestamp: new Date()
  };

  // Process event asynchronously (fire and forget)
  processSwipeEvent(event).catch((error) => {
    console.error(`[Event Processor] Failed to process swipe event ${eventId}:`, error);
    // In production, this would be retried via a job queue
  });

  return eventId;
};

/**
 * Queue a match event for asynchronous processing
 * Returns immediately without waiting for processing
 */
export const queueMatchEvent = async (
  userId: string,
  targetUserId: string,
  matchId: string,
  mode?: string
): Promise<string> => {
  const eventId = `evt_${uuidv4()}`;
  const event: MatchEvent = {
    eventId,
    userId,
    targetUserId,
    matchId,
    mode,
    timestamp: new Date()
  };

  // Process event asynchronously (fire and forget)
  processMatchEvent(event).catch((error) => {
    console.error(`[Event Processor] Failed to process match event ${eventId}:`, error);
    // In production, this would be retried via a job queue
  });

  return eventId;
};
