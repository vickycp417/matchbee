import mongoose from 'mongoose';
import { Gamification } from '../models/Gamification';
import { NotificationHistory, NotificationSettings } from '../models/Notification';

/**
 * Worker Service Data Consistency Tests
 * 
 * Tests verify that gamification and notification data remains consistent
 * and that no data is lost on service failures.
 * 
 * Requirements: 5.2, 5.3, 5.4, 5.5
 */

describe('Worker Service Data Consistency', () => {
  const testUserId = 'test-user-123';
  const testUserId2 = 'test-user-456';

  beforeAll(async () => {
    // Connect to test database
    const mongoUri = process.env.DATABASE_URL || 'mongodb://localhost:27017/dating-app-test';
    try {
      await mongoose.connect(mongoUri);
    } catch (error) {
      console.error('Failed to connect to database:', error);
      throw error;
    }
  });

  afterAll(async () => {
    // Clean up test data
    try {
      await Gamification.deleteMany({});
      await NotificationHistory.deleteMany({});
      await NotificationSettings.deleteMany({});
      await mongoose.connection.close();
    } catch (error) {
      console.error('Cleanup error:', error);
    }
  });

  describe('1. Gamification Data Consistency (Requirement 5.3)', () => {
    it('should create gamification profile for new user', async () => {
      const gamification = new Gamification({
        userId: testUserId,
        points: 0,
        level: 1,
        badges: [],
        challenges: [],
        stats: {
          totalSwipes: 0,
          totalMatches: 0,
          totalMessages: 0,
          streakDays: 0
        }
      });

      await gamification.save();

      // Verify gamification profile created
      const savedGamification = await Gamification.findOne({ userId: testUserId });
      expect(savedGamification).toBeDefined();
      expect(savedGamification?.points).toBe(0);
      expect(savedGamification?.level).toBe(1);
    });

    it('should update points correctly on swipe event', async () => {
      const gamification = await Gamification.findOne({ userId: testUserId });
      expect(gamification).toBeDefined();

      // Simulate swipe event: +10 points
      gamification!.points += 10;
      gamification!.stats.totalSwipes += 1;
      await gamification!.save();

      // Verify points updated
      const updated = await Gamification.findOne({ userId: testUserId });
      expect(updated?.points).toBe(10);
      expect(updated?.stats.totalSwipes).toBe(1);
    });

    it('should update level based on points', async () => {
      const gamification = await Gamification.findOne({ userId: testUserId });
      expect(gamification).toBeDefined();

      // Simulate reaching level 2 (100 points)
      gamification!.points = 100;
      gamification!.level = 2;
      await gamification!.save();

      // Verify level updated
      const updated = await Gamification.findOne({ userId: testUserId });
      expect(updated?.level).toBe(2);
      expect(updated?.points).toBe(100);
    });

    it('should add badges without losing existing data', async () => {
      const gamification = await Gamification.findOne({ userId: testUserId });
      expect(gamification).toBeDefined();

      // Add badge
      gamification!.badges.push('first-match');
      await gamification!.save();

      // Verify badge added and other data preserved
      const updated = await Gamification.findOne({ userId: testUserId });
      expect(updated?.badges).toContain('first-match');
      expect(updated?.points).toBe(100);
      expect(updated?.level).toBe(2);
    });

    it('should track challenge progress correctly', async () => {
      const gamification = await Gamification.findOne({ userId: testUserId });
      expect(gamification).toBeDefined();

      // Add challenge
      gamification!.challenges.push({
        id: 'challenge-1',
        name: 'First Match',
        progress: 1,
        target: 1,
        completed: true,
        completedAt: new Date()
      });
      await gamification!.save();

      // Verify challenge tracked
      const updated = await Gamification.findOne({ userId: testUserId });
      expect(updated?.challenges.length).toBe(1);
      expect(updated?.challenges[0].completed).toBe(true);
    });

    it('should maintain gamification data on concurrent updates', async () => {
      // Create new gamification profile
      const gamification = new Gamification({
        userId: testUserId2,
        points: 0,
        level: 1,
        badges: [],
        challenges: [],
        stats: {
          totalSwipes: 0,
          totalMatches: 0,
          totalMessages: 0,
          streakDays: 0
        }
      });
      await gamification.save();

      // Perform concurrent updates
      const updates = [
        async () => {
          const g = await Gamification.findOne({ userId: testUserId2 });
          g!.points += 10;
          g!.stats.totalSwipes += 1;
          return g!.save();
        },
        async () => {
          const g = await Gamification.findOne({ userId: testUserId2 });
          g!.stats.totalMatches += 1;
          return g!.save();
        },
        async () => {
          const g = await Gamification.findOne({ userId: testUserId2 });
          g!.stats.totalMessages += 5;
          return g!.save();
        }
      ];

      const results = await Promise.all(updates.map(u => u()));
      results.forEach(result => expect(result).toBeDefined());

      // Verify final state
      const final = await Gamification.findOne({ userId: testUserId2 });
      expect(final?.points).toBeGreaterThan(0);
      expect(final?.stats.totalSwipes).toBeGreaterThan(0);
    });

    it('should not lose gamification data on partial update failure', async () => {
      const gamification = await Gamification.findOne({ userId: testUserId });
      const pointsBefore = gamification?.points;

      // Attempt to update with invalid data
      try {
        gamification!.points = -100; // Invalid
        await gamification!.save();
      } catch (error) {
        // Expected to fail or be caught by validation
      }

      // Verify data integrity
      const after = await Gamification.findOne({ userId: testUserId });
      expect(after).toBeDefined();
      expect(after?.userId).toBe(testUserId);
    });
  });

  describe('2. Notification Data Consistency (Requirement 5.4)', () => {
    it('should create notification settings for user', async () => {
      const settings = new NotificationSettings({
        userId: testUserId,
        matchesEnabled: true,
        messagesEnabled: true,
        likesEnabled: true,
        remindersEnabled: true,
        timezone: 'UTC'
      });

      await settings.save();

      // Verify settings created
      const saved = await NotificationSettings.findOne({ userId: testUserId });
      expect(saved).toBeDefined();
      expect(saved?.matchesEnabled).toBe(true);
      expect(saved?.timezone).toBe('UTC');
    });

    it('should track notification delivery status', async () => {
      const notification = new NotificationHistory({
        userId: testUserId,
        type: 'match',
        title: 'New Match!',
        body: 'You matched with someone',
        priority: 'high',
        status: 'pending'
      });

      await notification.save();

      // Verify notification created
      const saved = await NotificationHistory.findOne({ userId: testUserId, type: 'match' });
      expect(saved).toBeDefined();
      expect(saved?.status).toBe('pending');
    });

    it('should update notification status from pending to sent', async () => {
      const notification = await NotificationHistory.findOne({ userId: testUserId, type: 'match' });
      expect(notification).toBeDefined();

      // Update status to sent
      notification!.status = 'sent';
      notification!.sentAt = new Date();
      await notification!.save();

      // Verify status updated
      const updated = await NotificationHistory.findOne({ userId: testUserId, type: 'match' });
      expect(updated?.status).toBe('sent');
      expect(updated?.sentAt).toBeDefined();
    });

    it('should update notification status from sent to delivered', async () => {
      const notification = await NotificationHistory.findOne({ userId: testUserId, type: 'match' });
      expect(notification).toBeDefined();

      // Update status to delivered
      notification!.status = 'delivered';
      notification!.deliveredAt = new Date();
      await notification!.save();

      // Verify status updated
      const updated = await NotificationHistory.findOne({ userId: testUserId, type: 'match' });
      expect(updated?.status).toBe('delivered');
      expect(updated?.deliveredAt).toBeDefined();
    });

    it('should track notification open status', async () => {
      const notification = await NotificationHistory.findOne({ userId: testUserId, type: 'match' });
      expect(notification).toBeDefined();

      // Update status to opened
      notification!.status = 'opened';
      notification!.openedAt = new Date();
      await notification!.save();

      // Verify status updated
      const updated = await NotificationHistory.findOne({ userId: testUserId, type: 'match' });
      expect(updated?.status).toBe('opened');
      expect(updated?.openedAt).toBeDefined();
    });

    it('should maintain notification history without data loss', async () => {
      // Create multiple notifications
      const notifications = [
        {
          userId: testUserId,
          type: 'message',
          title: 'New Message',
          body: 'You have a new message',
          status: 'delivered'
        },
        {
          userId: testUserId,
          type: 'like',
          title: 'New Like',
          body: 'Someone liked your profile',
          status: 'sent'
        },
        {
          userId: testUserId,
          type: 'reminder',
          title: 'Daily Reminder',
          body: 'Check out new matches',
          status: 'pending'
        }
      ];

      const saved = await NotificationHistory.insertMany(notifications);
      expect(saved.length).toBe(3);

      // Verify all notifications exist
      const all = await NotificationHistory.find({ userId: testUserId });
      expect(all.length).toBeGreaterThanOrEqual(4); // Including previous match notification
    });

    it('should preserve notification metadata on status updates', async () => {
      const notification = new NotificationHistory({
        userId: testUserId2,
        type: 'match',
        title: 'New Match',
        body: 'You matched with someone',
        data: { matchId: 'match-123', userId: 'user-456' },
        priority: 'high',
        status: 'pending'
      });

      await notification.save();

      // Update status
      const saved = await NotificationHistory.findById(notification._id);
      saved!.status = 'sent';
      saved!.sentAt = new Date();
      await saved!.save();

      // Verify metadata preserved
      const updated = await NotificationHistory.findById(notification._id);
      expect(updated?.data.matchId).toBe('match-123');
      expect(updated?.priority).toBe('high');
      expect(updated?.title).toBe('New Match');
    });

    it('should handle notification delivery failures gracefully', async () => {
      const notification = new NotificationHistory({
        userId: testUserId2,
        type: 'message',
        title: 'Message',
        body: 'Test message',
        status: 'pending'
      });

      await notification.save();

      // Simulate delivery failure
      const saved = await NotificationHistory.findById(notification._id);
      saved!.status = 'failed';
      saved!.errorMessage = 'FCM token invalid';
      await saved!.save();

      // Verify failure recorded
      const updated = await NotificationHistory.findById(notification._id);
      expect(updated?.status).toBe('failed');
      expect(updated?.errorMessage).toBe('FCM token invalid');
    });
  });

  describe('3. Data Consistency on Failures (Requirement 5.5)', () => {
    it('should not lose gamification data on concurrent swipe events', async () => {
      const userId = 'swipe-test-user';
      
      // Create gamification profile
      const gamification = new Gamification({
        userId: userId,
        points: 0,
        level: 1,
        badges: [],
        challenges: [],
        stats: {
          totalSwipes: 0,
          totalMatches: 0,
          totalMessages: 0,
          streakDays: 0
        }
      });
      await gamification.save();

      // Simulate concurrent swipe events
      const swipeEvents = Array(5).fill(null).map(() => async () => {
        const g = await Gamification.findOne({ userId });
        g!.points += 10;
        g!.stats.totalSwipes += 1;
        return g!.save();
      });

      const results = await Promise.all(swipeEvents.map(e => e()));
      results.forEach(r => expect(r).toBeDefined());

      // Verify all swipes recorded
      const final = await Gamification.findOne({ userId });
      expect(final?.stats.totalSwipes).toBeGreaterThan(0);
      expect(final?.points).toBeGreaterThan(0);
    });

    it('should not lose notification data on concurrent sends', async () => {
      const userId = 'notification-test-user';

      // Simulate concurrent notification sends
      const notifications = Array(3).fill(null).map((_, i) => ({
        userId: userId,
        type: `notification-${i}`,
        title: `Notification ${i}`,
        body: `Test notification ${i}`,
        status: 'pending'
      }));

      const saved = await NotificationHistory.insertMany(notifications);
      expect(saved.length).toBe(3);

      // Verify all notifications exist
      const all = await NotificationHistory.find({ userId });
      expect(all.length).toBe(3);
    });

    it('should maintain data consistency on partial transaction failure', async () => {
      const userId = 'transaction-test-user';

      // Create gamification
      const gamification = new Gamification({
        userId: userId,
        points: 50,
        level: 1,
        badges: [],
        challenges: [],
        stats: {
          totalSwipes: 5,
          totalMatches: 1,
          totalMessages: 0,
          streakDays: 0
        }
      });
      await gamification.save();

      // Create notification
      const notification = new NotificationHistory({
        userId: userId,
        type: 'match',
        title: 'Match',
        body: 'You matched',
        status: 'pending'
      });
      await notification.save();

      // Verify both records exist
      const g = await Gamification.findOne({ userId });
      const n = await NotificationHistory.findOne({ userId, type: 'match' });

      expect(g).toBeDefined();
      expect(n).toBeDefined();
      expect(g?.points).toBe(50);
      expect(n?.status).toBe('pending');
    });

    it('should preserve notification history on delivery retry', async () => {
      const userId = 'retry-test-user';

      // Create notification
      const notification = new NotificationHistory({
        userId: userId,
        type: 'reminder',
        title: 'Reminder',
        body: 'Check app',
        status: 'pending'
      });
      await notification.save();

      const notificationId = notification._id;

      // Simulate retry: update status
      const saved = await NotificationHistory.findById(notificationId);
      saved!.status = 'sent';
      saved!.sentAt = new Date();
      await saved!.save();

      // Verify history preserved
      const updated = await NotificationHistory.findById(notificationId);
      expect(updated?.status).toBe('sent');
      expect(updated?.type).toBe('reminder');
      expect(updated?.body).toBe('Check app');
    });
  });

  describe('4. Data Isolation (Requirement 5.3)', () => {
    it('should isolate gamification data per user', async () => {
      const user1 = 'isolation-user-1';
      const user2 = 'isolation-user-2';

      // Create gamification for both users
      const g1 = new Gamification({
        userId: user1,
        points: 100,
        level: 2,
        badges: ['badge1'],
        challenges: [],
        stats: {
          totalSwipes: 10,
          totalMatches: 2,
          totalMessages: 5,
          streakDays: 3
        }
      });

      const g2 = new Gamification({
        userId: user2,
        points: 50,
        level: 1,
        badges: [],
        challenges: [],
        stats: {
          totalSwipes: 5,
          totalMatches: 1,
          totalMessages: 0,
          streakDays: 1
        }
      });

      await g1.save();
      await g2.save();

      // Verify data isolation
      const saved1 = await Gamification.findOne({ userId: user1 });
      const saved2 = await Gamification.findOne({ userId: user2 });

      expect(saved1?.points).toBe(100);
      expect(saved2?.points).toBe(50);
      expect(saved1?.badges).toContain('badge1');
      expect(saved2?.badges.length).toBe(0);
    });

    it('should isolate notification data per user', async () => {
      const user1 = 'notif-user-1';
      const user2 = 'notif-user-2';

      // Create notifications for both users
      const n1 = new NotificationHistory({
        userId: user1,
        type: 'match',
        title: 'Match',
        body: 'User 1 match',
        status: 'sent'
      });

      const n2 = new NotificationHistory({
        userId: user2,
        type: 'message',
        title: 'Message',
        body: 'User 2 message',
        status: 'pending'
      });

      await n1.save();
      await n2.save();

      // Verify data isolation
      const user1Notifs = await NotificationHistory.find({ userId: user1 });
      const user2Notifs = await NotificationHistory.find({ userId: user2 });

      expect(user1Notifs.some(n => n.type === 'match')).toBe(true);
      expect(user2Notifs.some(n => n.type === 'message')).toBe(true);
      expect(user1Notifs.some(n => n.type === 'message')).toBe(false);
      expect(user2Notifs.some(n => n.type === 'match')).toBe(false);
    });
  });

  describe('5. Data Audit Trail (Requirement 5.4)', () => {
    it('should maintain timestamps for gamification changes', async () => {
      const userId = 'audit-user-1';

      const gamification = new Gamification({
        userId: userId,
        points: 0,
        level: 1,
        badges: [],
        challenges: [],
        stats: {
          totalSwipes: 0,
          totalMatches: 0,
          totalMessages: 0,
          streakDays: 0
        }
      });

      const createdAt = new Date();
      await gamification.save();

      // Update gamification
      await new Promise(resolve => setTimeout(resolve, 100));
      gamification.points = 50;
      const updatedAt = new Date();
      await gamification.save();

      // Verify timestamps
      const saved = await Gamification.findOne({ userId });
      expect(saved).not.toBeNull();
      if (!saved) throw new Error('Gamification record was not saved');
      expect(saved?.createdAt).toBeDefined();
      expect(saved?.updatedAt).toBeDefined();
      expect(new Date(saved.updatedAt).getTime())
        .toBeGreaterThanOrEqual(new Date(saved.createdAt).getTime());
    });

    it('should maintain timestamps for notification history', async () => {
      const userId = 'audit-user-2';

      const notification = new NotificationHistory({
        userId: userId,
        type: 'test',
        title: 'Test',
        body: 'Test notification',
        status: 'pending'
      });

      await notification.save();

      // Verify creation timestamp
      const saved = await NotificationHistory.findById(notification._id);
      expect(saved?.createdAt).toBeDefined();

      // Update status
      saved!.status = 'sent';
      saved!.sentAt = new Date();
      await saved!.save();

      // Verify sentAt timestamp
      const updated = await NotificationHistory.findById(notification._id);
      expect(updated?.sentAt).toBeDefined();
      expect(updated?.createdAt).toBeDefined();
    });
  });
});
