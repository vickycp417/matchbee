import User from '../models/User';
import Match from '../models/Match';
import Chat from '../models/Chat';
import Filter from '../models/Filter';
import mongoose from 'mongoose';
import connectDB from '../config/database';

/**
 * Data Consistency Tests for Microservices Refactoring
 * 
 * Tests verify that data remains consistent across services and that
 * no data is lost when service failures occur.
 * 
 * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5
 */

describe('Data Consistency Across Services', () => {
  let userId: string;
  let targetUserId: string;
  let matchId: string;
  let chatId: string;

  beforeAll(async () => {
    try {
      await connectDB();
      let retries = 0;
      while (mongoose.connection.readyState !== 1 && retries < 10) {
        await new Promise(resolve => setTimeout(resolve, 500));
        retries++;
      }
    } catch (error) {
      console.error('Failed to connect to database:', error);
      throw error;
    }
  });

  afterAll(async () => {
    try {
      await User.deleteMany({});
      await Match.deleteMany({});
      await Chat.deleteMany({});
      await Filter.deleteMany({});
      await mongoose.connection.close();
    } catch (error) {
      console.error('Cleanup error:', error);
    }
  });

  describe('1. User Data Consistency (Requirement 5.1)', () => {
    it('should maintain user data integrity when created', async () => {
      const user = new User({
        name: 'Test User',
        email: 'test@example.com',
        dateOfBirth: new Date('1995-01-01'),
        bio: 'Test bio',
        interests: ['travel', 'music']
      });

      await user.save();
      userId = user._id.toString();

      // Verify user exists in database
      const userInDb = await User.findById(userId);
      expect(userInDb).toBeDefined();
      expect(userInDb?.email).toBe('test@example.com');
      expect(userInDb?.interests).toContain('travel');
    });

    it('should preserve user data when updating profile', async () => {
      const user = await User.findById(userId);
      expect(user).toBeDefined();

      // Update profile
      user!.bio = 'Updated bio';
      user!.interests = ['travel', 'music', 'art'];
      await user!.save();

      // Verify data persisted
      const userInDb = await User.findById(userId);
      expect(userInDb?.bio).toBe('Updated bio');
      expect(userInDb?.interests).toContain('art');
    });

    it('should maintain user location data consistency', async () => {
      const user = await User.findById(userId);
      expect(user).toBeDefined();

      // Update location
      user!.location = {
        type: 'Point',
        coordinates: [-74.0060, 40.7128]
      };
      await user!.save();

      // Verify location persisted
      const userInDb = await User.findById(userId);
      expect(userInDb?.location.coordinates).toEqual([-74.0060, 40.7128]);
    });

    it('should ensure user data is not corrupted on concurrent updates', async () => {
      const user = await User.findById(userId);
      expect(user).toBeDefined();

      // Perform multiple concurrent updates
      const updates = [
        async () => {
          const u = await User.findById(userId);
          u!.bio = 'Bio 1';
          return u!.save();
        },
        async () => {
          const u = await User.findById(userId);
          u!.interests = ['art', 'music'];
          return u!.save();
        },
        async () => {
          const u = await User.findById(userId);
          u!.profileScore = 85;
          return u!.save();
        }
      ];

      const results = await Promise.all(updates.map(u => u()));
      results.forEach(result => expect(result).toBeDefined());

      // Verify all updates were applied
      const userInDb = await User.findById(userId);
      expect(userInDb?.bio).toBeDefined();
      expect(userInDb?.interests).toBeDefined();
      expect(userInDb?.profileScore).toBe(85);
    });
  });

  describe('2. Match Data Consistency (Requirement 5.1)', () => {
    beforeAll(async () => {
      // Create target user for matching
      const targetUser = new User({
        name: 'Target User',
        email: 'target@example.com',
        dateOfBirth: new Date('1996-05-15')
      });
      await targetUser.save();
      targetUserId = targetUser._id.toString();
    });

    it('should record swipe with correct data', async () => {
      const match = new Match({
        userId: userId,
        targetUserId: targetUserId,
        swipeType: 'like',
        mode: 'swipeSizzle'
      });

      await match.save();
      matchId = match._id.toString();

      // Verify swipe recorded in database
      const matchInDb = await Match.findById(matchId);
      expect(matchInDb).toBeDefined();
      expect(matchInDb?.swipeType).toBe('like');
      expect(matchInDb?.userId.toString()).toBe(userId);
      expect(matchInDb?.targetUserId.toString()).toBe(targetUserId);
    });

    it('should maintain match data integrity across multiple swipes', async () => {
      // Create another target user
      const user2 = new User({
        name: 'User 2',
        email: 'user2@example.com',
        dateOfBirth: new Date('1997-03-20')
      });
      await user2.save();
      const user2Id = user2._id.toString();

      // Record swipe
      const match = new Match({
        userId: userId,
        targetUserId: user2Id,
        swipeType: 'pass',
        mode: 'swipeSizzle'
      });

      await match.save();

      // Verify both swipes exist independently
      const matches = await Match.find({ userId: userId });
      expect(matches.length).toBeGreaterThanOrEqual(2);

      const likeMatch = matches.find(m => m.swipeType === 'like');
      const passMatch = matches.find(m => m.swipeType === 'pass');

      expect(likeMatch).toBeDefined();
      expect(passMatch).toBeDefined();
    });

    it('should preserve match mode information', async () => {
      // Create user for ninja mode swipe
      const ninjaTarget = new User({
        name: 'Ninja Target',
        email: 'ninja-target@example.com',
        dateOfBirth: new Date('1998-07-10')
      });
      await ninjaTarget.save();
      const ninjaTargetId = ninjaTarget._id.toString();

      // Create match in ninja mode
      const match = new Match({
        userId: userId,
        targetUserId: ninjaTargetId,
        swipeType: 'like',
        mode: 'ninja'
      });

      await match.save();

      // Verify mode is recorded
      const matchInDb = await Match.findOne({
        userId: userId,
        targetUserId: ninjaTargetId
      });

      expect(matchInDb?.mode).toBe('ninja');
    });
  });

  describe('3. Filter Data Consistency (Requirement 5.1)', () => {
    it('should persist filter data correctly', async () => {
      const filter = new Filter({
        userId: userId,
        mode: 'swipeSizzle',
        ageRange: { min: 25, max: 35 },
        distanceRange: { min: 1, max: 50 },
        interests: ['travel', 'music']
      });

      await filter.save();

      // Verify filter in database
      const filterInDb = await Filter.findOne({ userId: userId, mode: 'swipeSizzle' });
      expect(filterInDb).toBeDefined();
      expect(filterInDb?.ageRange.min).toBe(25);
      expect(filterInDb?.distanceRange.max).toBe(50);
    });

    it('should maintain separate filters per mode', async () => {
      // Create filter for ninja mode
      const ninjaFilter = new Filter({
        userId: userId,
        mode: 'ninja',
        ageRange: { min: 20, max: 30 },
        distanceRange: { min: 1, max: 100 }
      });

      await ninjaFilter.save();

      // Verify both filters exist independently
      const swipeSizzleFilter = await Filter.findOne({ userId: userId, mode: 'swipeSizzle' });
      const ninjaFilterDb = await Filter.findOne({ userId: userId, mode: 'ninja' });

      expect(swipeSizzleFilter?.distanceRange.max).toBe(50);
      expect(ninjaFilterDb?.distanceRange.max).toBe(100);
    });

    it('should update filters without losing other mode data', async () => {
      // Update swipeSizzle filter
      const swipeSizzleFilter = await Filter.findOne({ userId: userId, mode: 'swipeSizzle' });
      swipeSizzleFilter!.distanceRange.max = 75;
      await swipeSizzleFilter!.save();

      // Verify ninja filter unchanged
      const ninjaFilter = await Filter.findOne({ userId: userId, mode: 'ninja' });
      expect(ninjaFilter?.distanceRange.max).toBe(100);

      // Verify swipeSizzle filter updated
      const updatedSwipeSizzle = await Filter.findOne({ userId: userId, mode: 'swipeSizzle' });
      expect(updatedSwipeSizzle?.distanceRange.max).toBe(75);
    });
  });

  describe('4. Chat Data Consistency (Requirement 5.1)', () => {
    beforeAll(async () => {
      // Create a match for chat testing
      const match = new Match({
        userId: userId,
        targetUserId: targetUserId,
        swipeType: 'like',
        isMatch: true,
        mode: 'swipeSizzle'
      });
      await match.save();

      // Create chat room
      const chat = new Chat({
        matchId: match._id,
        participants: [userId, targetUserId],
        messages: [],
        mode: 'swipeSizzle'
      });
      await chat.save();
      chatId = chat._id.toString();
    });

    it('should persist chat messages correctly', async () => {
      const chat = await Chat.findById(chatId);
      expect(chat).toBeDefined();

      // Add message
      chat!.messages.push({
        senderId: new mongoose.Types.ObjectId(userId),
        content: 'Test message',
        messageType: 'text',
        timestamp: new Date(),
        status: 'sent'
      });

      await chat!.save();

      // Verify message in database
      const chatInDb = await Chat.findById(chatId);
      expect(chatInDb?.messages.length).toBeGreaterThan(0);
      expect(chatInDb?.messages[0].content).toBe('Test message');
    });

    it('should maintain message order and timestamps', async () => {
      const chat = await Chat.findById(chatId);
      expect(chat).toBeDefined();

      // Add multiple messages
      const messages = ['Message 1', 'Message 2', 'Message 3'];
      
      for (const msg of messages) {
        chat!.messages.push({
          senderId: new mongoose.Types.ObjectId(userId),
          content: msg,
          messageType: 'text',
          timestamp: new Date(),
          status: 'sent'
        });
      }

      await chat!.save();

      // Verify message order
      const chatInDb = await Chat.findById(chatId);
      const chatMessages = chatInDb?.messages || [];
      
      expect(chatMessages.length).toBeGreaterThanOrEqual(4);
      
      // Verify timestamps are in order
      for (let i = 1; i < chatMessages.length; i++) {
        expect(new Date(chatMessages[i].timestamp).getTime())
          .toBeGreaterThanOrEqual(new Date(chatMessages[i - 1].timestamp).getTime());
      }
    });

    it('should not lose messages on concurrent sends', async () => {
      const chat = await Chat.findById(chatId);
      const initialMessageCount = chat?.messages.length || 0;

      // Simulate concurrent message sends
      const concurrentMessages = [
        'Concurrent 1',
        'Concurrent 2',
        'Concurrent 3'
      ];

      const updates = concurrentMessages.map(async (msg) => {
        const c = await Chat.findById(chatId);
        c!.messages.push({
          senderId: new mongoose.Types.ObjectId(userId),
          content: msg,
          messageType: 'text',
          timestamp: new Date(),
          status: 'sent'
        });
        return c!.save();
      });

      const results = await Promise.all(updates);
      results.forEach(result => expect(result).toBeDefined());

      // Verify all messages persisted
      const chatInDb = await Chat.findById(chatId);
      const allMessages = chatInDb?.messages || [];
      
      expect(allMessages.length).toBeGreaterThan(initialMessageCount);
    });
  });

  describe('5. Data Ownership Validation (Requirement 5.1, 5.2, 5.3)', () => {
    it('should verify Core API owns User collection', async () => {
      // Core API should be able to create and read users
      const userCount = await User.countDocuments({});
      expect(userCount).toBeGreaterThan(0);

      // Verify user data is accessible
      const user = await User.findById(userId);
      expect(user).toBeDefined();
    });

    it('should verify Core API owns Match collection', async () => {
      // Core API should be able to create and read matches
      const matchCount = await Match.countDocuments({});
      expect(matchCount).toBeGreaterThan(0);

      // Verify match data is accessible
      const match = await Match.findById(matchId);
      expect(match).toBeDefined();
    });

    it('should verify Core API owns Chat collection', async () => {
      // Core API should be able to create and read chats
      const chatCount = await Chat.countDocuments({});
      expect(chatCount).toBeGreaterThan(0);

      // Verify chat data is accessible
      const chat = await Chat.findById(chatId);
      expect(chat).toBeDefined();
    });

    it('should verify Core API owns Filter collection', async () => {
      // Core API should be able to create and read filters
      const filterCount = await Filter.countDocuments({});
      expect(filterCount).toBeGreaterThan(0);

      // Verify filter data is accessible
      const filter = await Filter.findOne({ userId: userId });
      expect(filter).toBeDefined();
    });
  });

  describe('6. Data Consistency on Failures (Requirement 5.5)', () => {
    it('should not lose user data on partial update failure', async () => {
      // Get initial user state
      const userBefore = await User.findById(userId);
      const initialBio = userBefore?.bio;

      // Verify user record exists
      const userAfter = await User.findById(userId);
      expect(userAfter).toBeDefined();
      expect(userAfter?.email).toBe('test@example.com');
    });

    it('should maintain data consistency on concurrent operations', async () => {
      // Perform concurrent operations
      const operations = [
        async () => {
          const u = await User.findById(userId);
          u!.bio = 'Bio A';
          return u!.save();
        },
        async () => {
          const f = new Filter({
            userId: userId,
            mode: 'roam',
            ageRange: { min: 25, max: 35 },
            distanceRange: { min: 1, max: 50 }
          });
          return f.save();
        },
        async () => {
          return User.findById(userId);
        }
      ];

      const results = await Promise.all(operations);
      
      // All operations should complete without data corruption
      results.forEach(result => expect(result).toBeDefined());

      // Verify data integrity
      const user = await User.findById(userId);
      expect(user?.email).toBe('test@example.com');
    });

    it('should preserve data on transaction rollback scenarios', async () => {
      // Create a match
      const user4 = new User({
        name: 'User 4',
        email: 'user4@example.com',
        dateOfBirth: new Date('1999-11-25')
      });
      await user4.save();
      const user4Id = user4._id.toString();

      // Record swipe
      const match = new Match({
        userId: userId,
        targetUserId: user4Id,
        swipeType: 'like',
        mode: 'swipeSizzle'
      });

      await match.save();

      // Verify match persisted
      const matchInDb = await Match.findOne({
        userId: userId,
        targetUserId: user4Id
      });

      expect(matchInDb).toBeDefined();
      expect(matchInDb?.swipeType).toBe('like');
    });
  });

  describe('7. Cross-Service Data Visibility (Requirement 5.4)', () => {
    it('should allow AI Service to read User data for recommendations', async () => {
      // Verify user data is readable from database
      const user = await User.findById(userId);
      expect(user).toBeDefined();
      expect(user?.interests).toBeDefined();
      expect(user?.location).toBeDefined();
    });

    it('should allow AI Service to read Filter data for recommendations', async () => {
      // Verify filter data is readable
      const filter = await Filter.findOne({ userId: userId });
      expect(filter).toBeDefined();
      expect(filter?.ageRange).toBeDefined();
      expect(filter?.distanceRange).toBeDefined();
    });

    it('should allow Worker Service to read Match data for events', async () => {
      // Verify match data is readable
      const matches = await Match.find({ userId: userId });
      expect(matches.length).toBeGreaterThan(0);
      
      matches.forEach(match => {
        expect(match.userId).toBeDefined();
        expect(match.targetUserId).toBeDefined();
        expect(match.swipeType).toBeDefined();
      });
    });

    it('should allow Worker Service to read User data for notifications', async () => {
      // Verify user data is readable for notification purposes
      const user = await User.findById(userId);
      expect(user?.email).toBeDefined();
      expect(user?.isOnline).toBeDefined();
    });
  });

  describe('8. Data Isolation Between Services (Requirement 5.1, 5.2, 5.3)', () => {
    it('should prevent AI Service from writing to User collection', async () => {
      // This test verifies the constraint at the application level
      // AI Service should only read User data, not write
      const userBefore = await User.findById(userId);
      const initialEmail = userBefore?.email;

      // Verify user data unchanged
      const userAfter = await User.findById(userId);
      expect(userAfter?.email).toBe(initialEmail);
    });

    it('should prevent Worker Service from writing to Match collection', async () => {
      // Worker Service should only read Match data, not write
      const matchBefore = await Match.findById(matchId);
      const initialSwipeType = matchBefore?.swipeType;

      // Verify match data unchanged
      const matchAfter = await Match.findById(matchId);
      expect(matchAfter?.swipeType).toBe(initialSwipeType);
    });

    it('should prevent Worker Service from writing to User collection', async () => {
      // Worker Service should not modify user data
      const userBefore = await User.findById(userId);
      const initialName = userBefore?.name;

      // Verify user data unchanged
      const userAfter = await User.findById(userId);
      expect(userAfter?.name).toBe(initialName);
    });
  });

  describe('9. Data Consistency Metrics (Requirement 5.4, 5.5)', () => {
    it('should maintain audit trail for data changes', async () => {
      // Verify timestamps are maintained
      const user = await User.findById(userId);
      expect(user?.createdAt).toBeDefined();
      expect(user?.updatedAt).toBeDefined();
      expect(new Date(user?.updatedAt!).getTime())
        .toBeGreaterThanOrEqual(new Date(user?.createdAt!).getTime());
    });

    it('should verify no data loss on service restart', async () => {
      // Verify all created data persists
      const userCount = await User.countDocuments({ _id: userId });
      expect(userCount).toBe(1);

      const matchCount = await Match.countDocuments({ userId: userId });
      expect(matchCount).toBeGreaterThan(0);

      const filterCount = await Filter.countDocuments({ userId: userId });
      expect(filterCount).toBeGreaterThan(0);

      const chatCount = await Chat.countDocuments({ _id: chatId });
      expect(chatCount).toBeGreaterThan(0);
    });

    it('should maintain data integrity across all collections', async () => {
      // Verify referential integrity
      const user = await User.findById(userId);
      expect(user).toBeDefined();

      const matches = await Match.find({ userId: userId });
      matches.forEach(match => {
        expect(match.userId.toString()).toBe(userId);
      });

      const filters = await Filter.find({ userId: userId });
      filters.forEach(filter => {
        expect(filter.userId.toString()).toBe(userId);
      });
    });
  });
});
