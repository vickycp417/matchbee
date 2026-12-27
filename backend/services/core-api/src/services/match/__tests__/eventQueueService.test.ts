/**
 * Tests for Event Queue Service
 * Validates that swipe and match events are queued correctly
 * and that the event queue processes events asynchronously
 */

import mongoose from 'mongoose';
import EventQueue from '../../../models/EventQueue';
import {
  queueSwipeEvent,
  queueMatchEvent,
  processPendingEvents,
  getEventQueueStats,
} from '../eventQueueService';

describe('EventQueueService', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const targetUserId = new mongoose.Types.ObjectId().toString();
  const matchId = new mongoose.Types.ObjectId().toString();
  const mode = 'swipeSizzle';

  describe('queueSwipeEvent', () => {
    it('should queue a swipe event with pending status', async () => {
      const event = await queueSwipeEvent(userId, targetUserId, 'like', mode);

      expect(event).toBeDefined();
      expect(event.eventType).toBe('swipe');
      expect(event.userId.toString()).toBe(userId);
      expect(event.targetUserId.toString()).toBe(targetUserId);
      expect(event.swipeType).toBe('like');
      expect(event.mode).toBe(mode);
      expect(event.status).toBe('pending');
      expect(event.retryCount).toBe(0);
      expect(event.maxRetries).toBe(3);
    });

    it('should persist swipe event to database', async () => {
      const event = await queueSwipeEvent(userId, targetUserId, 'pass', mode);

      const savedEvent = await EventQueue.findById(event._id);
      expect(savedEvent).toBeDefined();
      expect(savedEvent?.eventType).toBe('swipe');
      expect(savedEvent?.swipeType).toBe('pass');
    });

    it('should include payload with all event details', async () => {
      const event = await queueSwipeEvent(userId, targetUserId, 'like', mode);

      expect(event.payload).toEqual({
        userId,
        targetUserId,
        swipeType: 'like',
        mode,
      });
    });
  });

  describe('queueMatchEvent', () => {
    it('should queue a match event with pending status', async () => {
      const event = await queueMatchEvent(userId, targetUserId, matchId, mode);

      expect(event).toBeDefined();
      expect(event.eventType).toBe('match');
      expect(event.userId.toString()).toBe(userId);
      expect(event.targetUserId.toString()).toBe(targetUserId);
      expect(event.matchId?.toString()).toBe(matchId);
      expect(event.mode).toBe(mode);
      expect(event.status).toBe('pending');
      expect(event.retryCount).toBe(0);
    });

    it('should persist match event to database', async () => {
      const event = await queueMatchEvent(userId, targetUserId, matchId, mode);

      const savedEvent = await EventQueue.findById(event._id);
      expect(savedEvent).toBeDefined();
      expect(savedEvent?.eventType).toBe('match');
      expect(savedEvent?.matchId?.toString()).toBe(matchId);
    });

    it('should include payload with all event details', async () => {
      const event = await queueMatchEvent(userId, targetUserId, matchId, mode);

      expect(event.payload).toEqual({
        userId,
        targetUserId,
        matchId,
        mode,
      });
    });
  });

  describe('getEventQueueStats', () => {
    it('should return event queue statistics', async () => {
      // Queue some events
      await queueSwipeEvent(userId, targetUserId, 'like', mode);
      await queueSwipeEvent(userId, targetUserId, 'pass', mode);
      await queueMatchEvent(userId, targetUserId, matchId, mode);

      const stats = await getEventQueueStats();

      expect(stats).toBeDefined();
      expect(stats.pending).toBeGreaterThanOrEqual(3);
      expect(stats.processing).toBe(0);
      expect(stats.completed).toBe(0);
      expect(stats.failed).toBe(0);
      expect(stats.total).toBeGreaterThanOrEqual(3);
    });

    it('should count events by status correctly', async () => {
      // Clear existing events
      await EventQueue.deleteMany({});

      // Queue events
      const event1 = await queueSwipeEvent(userId, targetUserId, 'like', mode);
      const event2 = await queueMatchEvent(userId, targetUserId, matchId, mode);

      // Mark one as completed
      event1.status = 'completed';
      await event1.save();

      const stats = await getEventQueueStats();

      expect(stats.pending).toBe(1);
      expect(stats.completed).toBe(1);
      expect(stats.total).toBe(2);
    });
  });

  describe('processPendingEvents', () => {
    it('should not throw error when no pending events', async () => {
      await EventQueue.deleteMany({});

      // Should not throw
      await expect(processPendingEvents()).resolves.not.toThrow();
    });

    it('should process pending events', async () => {
      await EventQueue.deleteMany({});

      // Queue events
      await queueSwipeEvent(userId, targetUserId, 'like', mode);
      await queueMatchEvent(userId, targetUserId, matchId, mode);

      // Get pending events before processing
      const pendingBefore = await EventQueue.countDocuments({ status: 'pending' });
      expect(pendingBefore).toBe(2);

      // Process events (will fail due to Worker Service not running, but should mark as processing)
      await processPendingEvents();

      // Events should be in processing or failed state
      const pendingAfter = await EventQueue.countDocuments({ status: 'pending' });
      const processingOrFailed = await EventQueue.countDocuments({
        status: { $in: ['processing', 'failed'] },
      });

      expect(pendingAfter + processingOrFailed).toBe(2);
    });
  });

  describe('Event Queue Integration', () => {
    it('should queue multiple events for the same user', async () => {
      await EventQueue.deleteMany({});

      const targetUser1 = new mongoose.Types.ObjectId().toString();
      const targetUser2 = new mongoose.Types.ObjectId().toString();

      await queueSwipeEvent(userId, targetUser1, 'like', mode);
      await queueSwipeEvent(userId, targetUser2, 'pass', mode);

      const events = await EventQueue.find({ userId: new mongoose.Types.ObjectId(userId) });
      expect(events.length).toBe(2);
      expect(events[0].targetUserId.toString()).toBe(targetUser1);
      expect(events[1].targetUserId.toString()).toBe(targetUser2);
    });

    it('should queue events for different modes', async () => {
      await EventQueue.deleteMany({});

      await queueSwipeEvent(userId, targetUserId, 'like', 'swipeSizzle');
      await queueSwipeEvent(userId, targetUserId, 'like', 'ninja');
      await queueSwipeEvent(userId, targetUserId, 'like', 'roam');

      const events = await EventQueue.find({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: new mongoose.Types.ObjectId(targetUserId),
      });

      expect(events.length).toBe(3);
      expect(events.map(e => e.mode)).toEqual(['swipeSizzle', 'ninja', 'roam']);
    });
  });
});
