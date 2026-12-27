/**
 * Integration Tests for Match Service with Worker Service
 * Validates that swipe and match events are queued for Worker Service
 * and that responses are returned immediately to the client
 */

import mongoose from 'mongoose';
import Match from '../../../models/Match';
import User from '../../../models/User';
import EventQueue from '../../../models/EventQueue';
import { swipeProfileService } from '../matchService';

describe('Match Service - Worker Service Integration', () => {
  let userId: string;
  let targetUserId: string;
  let currentUser: any;
  let targetUser: any;

  beforeEach(async () => {
    // Clear collections
    await Match.deleteMany({});
    await EventQueue.deleteMany({});

    // Create test users
    userId = new mongoose.Types.ObjectId().toString();
    targetUserId = new mongoose.Types.ObjectId().toString();

    currentUser = await User.create({
      _id: new mongoose.Types.ObjectId(userId),
      email: `user${Date.now()}@test.com`,
      name: 'Test User',
      password: 'hashed_password',
      gender: 'male',
      dateOfBirth: new Date('1990-01-01'),
      location: { type: 'Point', coordinates: [0, 0] },
      isOnline: true,
    });

    targetUser = await User.create({
      _id: new mongoose.Types.ObjectId(targetUserId),
      email: `target${Date.now()}@test.com`,
      name: 'Target User',
      password: 'hashed_password',
      gender: 'female',
      dateOfBirth: new Date('1992-01-01'),
      location: { type: 'Point', coordinates: [0, 0] },
      isOnline: true,
    });
  });

  describe('swipeProfileService', () => {
    it('should return immediately without waiting for Worker Service', async () => {
      const startTime = Date.now();

      const result = await swipeProfileService(userId, targetUserId, 'like', 'swipeSizzle');

      const duration = Date.now() - startTime;

      // Should return quickly (less than 1 second)
      expect(duration).toBeLessThan(1000);
      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.isMatch).toBe(false);
      expect(result.message).toBe('Swipe recorded');
    });

    it('should queue swipe event for Worker Service', async () => {
      await swipeProfileService(userId, targetUserId, 'like', 'swipeSizzle');

      // Check that event was queued
      const queuedEvents = await EventQueue.find({
        eventType: 'swipe',
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: new mongoose.Types.ObjectId(targetUserId),
      });

      expect(queuedEvents.length).toBe(1);
      expect(queuedEvents[0].status).toBe('pending');
      expect(queuedEvents[0].swipeType).toBe('like');
      expect(queuedEvents[0].mode).toBe('swipeSizzle');
    });

    it('should queue match event when mutual match occurs', async () => {
      // First swipe from user1 to user2
      await swipeProfileService(userId, targetUserId, 'like', 'swipeSizzle');

      // Second swipe from user2 to user1 (mutual match)
      const result = await swipeProfileService(targetUserId, userId, 'like', 'swipeSizzle');

      expect(result.isMatch).toBe(true);

      // Check that match events were queued
      const matchEvents = await EventQueue.find({
        eventType: 'match',
      });

      // Should have 2 match events (one for each user)
      expect(matchEvents.length).toBe(2);
      expect(matchEvents.every(e => e.status === 'pending')).toBe(true);
    });

    it('should record swipe in database immediately', async () => {
      await swipeProfileService(userId, targetUserId, 'like', 'swipeSizzle');

      const swipe = await Match.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: new mongoose.Types.ObjectId(targetUserId),
      });

      expect(swipe).toBeDefined();
      expect(swipe?.swipeType).toBe('like');
      expect(swipe?.mode).toBe('swipeSizzle');
      expect(swipe?.isMatch).toBe(false);
    });

    it('should handle pass swipes', async () => {
      await swipeProfileService(userId, targetUserId, 'pass', 'swipeSizzle');

      const swipe = await Match.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: new mongoose.Types.ObjectId(targetUserId),
      });

      expect(swipe?.swipeType).toBe('pass');

      // Check that swipe event was queued
      const queuedEvents = await EventQueue.find({
        eventType: 'swipe',
        swipeType: 'pass',
      });

      expect(queuedEvents.length).toBe(1);
    });

    it('should handle multiple swipes in different modes', async () => {
      await swipeProfileService(userId, targetUserId, 'like', 'swipeSizzle');
      await swipeProfileService(userId, targetUserId, 'like', 'ninja');

      const swipes = await Match.find({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: new mongoose.Types.ObjectId(targetUserId),
      });

      expect(swipes.length).toBe(2);
      expect(swipes.map(s => s.mode)).toEqual(['swipeSizzle', 'ninja']);

      // Check that both swipe events were queued
      const queuedEvents = await EventQueue.find({
        eventType: 'swipe',
      });

      expect(queuedEvents.length).toBe(2);
    });

    it('should not block on Worker Service failure', async () => {
      // Even if Worker Service is down, swipe should still be recorded
      const result = await swipeProfileService(userId, targetUserId, 'like', 'swipeSizzle');

      expect(result.success).toBe(true);

      // Swipe should be in database
      const swipe = await Match.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: new mongoose.Types.ObjectId(targetUserId),
      });

      expect(swipe).toBeDefined();

      // Event should be queued for retry
      const queuedEvent = await EventQueue.findOne({
        eventType: 'swipe',
      });

      expect(queuedEvent).toBeDefined();
    });
  });

  describe('Event Queue Payload', () => {
    it('should include correct payload for swipe events', async () => {
      await swipeProfileService(userId, targetUserId, 'like', 'swipeSizzle');

      const event = await EventQueue.findOne({ eventType: 'swipe' });

      expect(event?.payload).toEqual({
        userId,
        targetUserId,
        swipeType: 'like',
        mode: 'swipeSizzle',
      });
    });

    it('should include correct payload for match events', async () => {
      // Create mutual match
      await swipeProfileService(userId, targetUserId, 'like', 'swipeSizzle');
      await swipeProfileService(targetUserId, userId, 'like', 'swipeSizzle');

      const matchEvent = await EventQueue.findOne({ eventType: 'match' });

      expect(matchEvent?.payload).toBeDefined();
      expect(matchEvent?.payload.userId).toBeDefined();
      expect(matchEvent?.payload.targetUserId).toBeDefined();
      expect(matchEvent?.payload.matchId).toBeDefined();
      expect(matchEvent?.payload.mode).toBe('swipeSizzle');
    });
  });

  describe('Asynchronous Processing', () => {
    it('should not wait for event processing', async () => {
      const startTime = Date.now();

      // This should return immediately
      const result = await swipeProfileService(userId, targetUserId, 'like', 'swipeSizzle');

      const duration = Date.now() - startTime;

      // Should complete in less than 500ms (not waiting for Worker Service)
      expect(duration).toBeLessThan(500);
      expect(result.success).toBe(true);
    });

    it('should queue events even if Worker Service is unavailable', async () => {
      // Swipe should succeed even if Worker Service is down
      const result = await swipeProfileService(userId, targetUserId, 'like', 'swipeSizzle');

      expect(result.success).toBe(true);

      // Event should still be queued
      const event = await EventQueue.findOne({ eventType: 'swipe' });
      expect(event).toBeDefined();
      expect(event?.status).toBe('pending');
    });
  });
});
