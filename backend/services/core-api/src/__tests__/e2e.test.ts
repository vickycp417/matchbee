import request from 'supertest';
import User from '../models/User';
import Match from '../models/Match';
import Chat from '../models/Chat';
import Filter from '../models/Filter';
import mongoose from 'mongoose';
import connectDB from '../config/database';

/**
 * End-to-End Tests for Microservices Refactoring
 * 
 * Tests verify backward compatibility and that all existing API endpoints
 * work correctly after refactoring into microservices.
 * 
 * Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6
 */

let app: any;

describe('End-to-End User Flows', () => {
  let authToken: string;
  let userId: string;
  let targetUserId: string;
  let matchId: string;
  let chatId: string;

  beforeAll(async () => {
    // Connect to test database
    try {
      await connectDB();
      // Wait for connection to be ready
      let retries = 0;
      while (mongoose.connection.readyState !== 1 && retries < 10) {
        await new Promise(resolve => setTimeout(resolve, 500));
        retries++;
      }
      
      // Import app after database is connected
      const appModule = require('../app');
      app = appModule.app;
    } catch (error) {
      console.error('Failed to connect to database:', error);
      throw error;
    }
  });

  afterAll(async () => {
    // Clean up test data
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

  describe('1. Health Check Endpoint (Requirement 11.1)', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.service).toBe('core-api');
    });
  });

  describe('2. Authentication Flow (Requirement 11.2)', () => {
    it('should register a new user', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Test User',
          email: 'test@example.com',
          password: 'TestPassword123!'
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('user');
      expect(response.body.data.user).toHaveProperty('id');
      expect(response.body.data.user.email).toBe('test@example.com');

      userId = response.body.data.user.id;
    });

    it('should verify OTP and return JWT token', async () => {
      const response = await request(app)
        .post('/api/auth/otp/verify')
        .send({
          email: 'test@example.com',
          otp: '000000'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('token');

      authToken = response.body.data.token;
    });

    it('should validate JWT token on authenticated requests', async () => {
      const response = await request(app)
        .get(`/api/users/${userId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('user');
    });

    it('should reject requests without valid token', async () => {
      const response = await request(app)
        .get(`/api/users/${userId}`)
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('3. User Profile Management (Requirement 11.1)', () => {
    it('should get user profile', async () => {
      const response = await request(app)
        .get(`/api/users/${userId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user).toHaveProperty('id');
      expect(response.body.data.user).toHaveProperty('email');
    });

    it('should update user profile', async () => {
      const response = await request(app)
        .put(`/api/users/${userId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Updated Name',
          bio: 'Updated bio',
          age: 28
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should update user location', async () => {
      const response = await request(app)
        .put(`/api/users/location`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          latitude: 40.7128,
          longitude: -74.0060
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('4. Filter Management (Requirement 11.6)', () => {
    it('should create or update user filters', async () => {
      const response = await request(app)
        .post('/api/filters')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          mode: 'swipeSizzle',
          ageRange: { min: 25, max: 35 },
          distance: 50,
          interests: ['travel', 'music']
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should get user filters', async () => {
      const response = await request(app)
        .get('/api/filters')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should get all user filters across modes', async () => {
      const response = await request(app)
        .get('/api/filters/all-modes')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('5. Mode Switching (Requirement 11.6)', () => {
    it('should get user modes', async () => {
      const response = await request(app)
        .get('/api/modes')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should toggle a mode on/off', async () => {
      const response = await request(app)
        .patch('/api/modes/toggle')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          mode: 'ninja',
          enabled: true
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should switch active mode', async () => {
      const response = await request(app)
        .patch('/api/modes/switch')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          mode: 'swipeSizzle'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('6. Swipe and Match Flow (Requirement 11.1, 11.3)', () => {
    beforeAll(async () => {
      // Create a target user for swiping
      const targetUser = new User({
        name: 'Target User',
        email: 'target@example.com',
        password: 'TestPassword123!'
      });
      await targetUser.save();
      targetUserId = targetUser._id.toString();
    });

    it('should get recommended profiles', async () => {
      const response = await request(app)
        .get('/api/matches/recommendations')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should record a swipe', async () => {
      const response = await request(app)
        .post(`/api/matches/swipe/${targetUserId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          swipeType: 'like'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should get user matches', async () => {
      const response = await request(app)
        .get('/api/matches')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should get match statistics', async () => {
      const response = await request(app)
        .get('/api/matches/stats')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should get swipe history', async () => {
      const response = await request(app)
        .get('/api/matches/history')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('7. Chat Flow (Requirement 11.7)', () => {
    beforeAll(async () => {
      // Create a match for chat testing
      const match = new Match({
        user1: userId,
        user2: targetUserId,
        status: 'matched'
      });
      await match.save();
      matchId = match._id.toString();

      // Create a chat room
      const chat = new Chat({
        matchId: matchId,
        participants: [userId, targetUserId],
        messages: []
      });
      await chat.save();
      chatId = chat._id.toString();
    });

    it('should get all user chats', async () => {
      const response = await request(app)
        .get('/api/chats')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should create or get chat room for a match', async () => {
      const response = await request(app)
        .get(`/api/chats/match/${matchId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should send a message', async () => {
      const response = await request(app)
        .post(`/api/chats/${chatId}/messages`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          content: 'Hello!',
          messageType: 'text'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should get chat history', async () => {
      const response = await request(app)
        .get(`/api/chats/${chatId}/messages`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should mark messages as seen', async () => {
      const response = await request(app)
        .put(`/api/chats/${chatId}/seen`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should get user chats by mode', async () => {
      const response = await request(app)
        .get('/api/chats/mode/swipeSizzle')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('8. API Response Format Consistency (Requirement 11.1)', () => {
    it('should return consistent response format for all endpoints', async () => {
      const endpoints = [
        { method: 'get', path: `/api/users/${userId}` },
        { method: 'get', path: '/api/filters' },
        { method: 'get', path: '/api/modes' },
        { method: 'get', path: '/api/matches' },
        { method: 'get', path: '/api/chats' }
      ];

      for (const endpoint of endpoints) {
        const response = await request(app)[endpoint.method as any](endpoint.path)
          .set('Authorization', `Bearer ${authToken}`);

        // All responses should have consistent structure
        expect(response.body).toHaveProperty('success');
        expect(typeof response.body.success).toBe('boolean');
        expect(response.status).toBeGreaterThanOrEqual(200);
        expect(response.status).toBeLessThan(500);
      }
    });

    it('should return error responses with consistent format', async () => {
      const response = await request(app)
        .get('/api/users/invalid-id')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.body).toHaveProperty('success');
      expect(response.body.success).toBe(false);
    });
  });

  describe('9. Complete User Journey', () => {
    it('should complete full user journey: register → authenticate → profile → filters → mode → swipe → chat', async () => {
      // Step 1: Register
      const registerRes = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Journey User',
          email: 'journey@example.com',
          password: 'JourneyPass123!'
        });
      expect(registerRes.status).toBe(201);
      const journeyUserId = registerRes.body.data.user.id;

      // Step 2: Verify OTP and get token
      const otpRes = await request(app)
        .post('/api/auth/otp/verify')
        .send({
          email: 'journey@example.com',
          otp: '000000'
        });
      expect(otpRes.status).toBe(200);
      const journeyAuthToken = otpRes.body.data.token;

      // Step 3: Update profile
      const profileRes = await request(app)
        .put(`/api/users/${journeyUserId}`)
        .set('Authorization', `Bearer ${journeyAuthToken}`)
        .send({
          name: 'Journey User Updated',
          bio: 'Test bio',
          age: 30
        });
      expect(profileRes.status).toBe(200);

      // Step 4: Set filters
      const filterRes = await request(app)
        .post('/api/filters')
        .set('Authorization', `Bearer ${journeyAuthToken}`)
        .send({
          mode: 'swipeSizzle',
          ageRange: { min: 25, max: 40 },
          distance: 100
        });
      expect(filterRes.status).toBe(200);

      // Step 5: Switch mode
      const modeRes = await request(app)
        .patch('/api/modes/switch')
        .set('Authorization', `Bearer ${journeyAuthToken}`)
        .send({ mode: 'swipeSizzle' });
      expect(modeRes.status).toBe(200);

      // Step 6: Get recommendations
      const recRes = await request(app)
        .get('/api/matches/recommendations')
        .set('Authorization', `Bearer ${journeyAuthToken}`);
      expect(recRes.status).toBe(200);

      // Step 7: Create target user and swipe
      const targetUser = new User({
        name: 'Journey Target',
        email: 'journey-target@example.com',
        password: 'TargetPass123!'
      });
      await targetUser.save();
      const journeyTargetUserId = targetUser._id.toString();

      const swipeRes = await request(app)
        .post(`/api/matches/swipe/${journeyTargetUserId}`)
        .set('Authorization', `Bearer ${journeyAuthToken}`)
        .send({ swipeType: 'like' });
      expect(swipeRes.status).toBe(200);

      // Step 8: Create match and chat
      const match = new Match({
        user1: journeyUserId,
        user2: journeyTargetUserId,
        status: 'matched'
      });
      await match.save();
      const journeyMatchId = match._id.toString();

      const chat = new Chat({
        matchId: journeyMatchId,
        participants: [journeyUserId, journeyTargetUserId],
        messages: []
      });
      await chat.save();
      const journeyChatId = chat._id.toString();

      // Step 9: Send message
      const msgRes = await request(app)
        .post(`/api/chats/${journeyChatId}/messages`)
        .set('Authorization', `Bearer ${journeyAuthToken}`)
        .send({
          content: 'Hi there!',
          messageType: 'text'
        });
      expect(msgRes.status).toBe(200);

      // Step 10: Get chat history
      const historyRes = await request(app)
        .get(`/api/chats/${journeyChatId}/messages`)
        .set('Authorization', `Bearer ${journeyAuthToken}`);
      expect(historyRes.status).toBe(200);
    });
  });
});
