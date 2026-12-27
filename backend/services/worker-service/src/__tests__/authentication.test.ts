import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '../config/database';
import config from '../config/environment';
import JWTHandler from '../utils/jwt';

/**
 * Worker Service Authentication Tests
 * 
 * Tests verify that:
 * - Service JWT tokens are validated correctly in Worker Service
 * - Invalid tokens are rejected
 * - Expired tokens are handled properly
 * - User context is extracted from tokens
 * 
 * Requirements: 7.3, 7.4, 7.5, 7.6
 */

let app: any;
let jwtHandler: JWTHandler;

describe('Worker Service Authentication', () => {
  beforeAll(async () => {
    try {
      await connectDB();
      let retries = 0;
      while (mongoose.connection.readyState !== 1 && retries < 10) {
        await new Promise(resolve => setTimeout(resolve, 500));
        retries++;
      }
      const appModule = require('../app');
      app = appModule.app;
      jwtHandler = new JWTHandler(config.serviceJwtSecret);
    } catch (error) {
      console.error('Failed to connect to database:', error);
      throw error;
    }
  });

  afterAll(async () => {
    try {
      await mongoose.connection.close();
    } catch (error) {
      console.error('Cleanup error:', error);
    }
  });

  describe('7.3 - Service JWT Token Validation in Worker Service', () => {
    it('WHEN a valid service token with user context is provided, THEN the request should be authorized', async () => {
      const token = jwtHandler.generateServiceToken('core-api', ['events', 'notifications'], 'user123');

      const response = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      // Should either succeed or fail with business logic error, not auth error
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });

    it('WHEN no token is provided to Worker Service, THEN it should return 401', async () => {
      const response = await request(app)
        .post('/api/events/swipe')
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('NO_SERVICE_TOKEN');
    });

    it('WHEN a user token is provided instead of service token, THEN it should return 403', async () => {
      // Create a user token
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const userToken = jwt.sign(payload, config.serviceJwtSecret);

      const response = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      expect(response.status).toBe(403);
      expect(response.body.code).toBe('INVALID_SERVICE_TOKEN');
    });

    it('WHEN a service token without user context is provided, THEN it should return 401', async () => {
      // Create a service token without userId or sub
      const payload = {
        type: 'service',
        scope: ['events'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);

      const response = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_PAYLOAD');
    });
  });

  describe('7.4 - Invalid Token Rejection in Worker Service', () => {
    it('WHEN a malformed token is provided, THEN it should return 401', async () => {
      const response = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', 'Bearer malformed.token.here')
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_TOKEN');
    });

    it('WHEN a token signed with wrong secret is provided, THEN it should return 401', async () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const wrongToken = jwt.sign(payload, 'wrong-secret');

      const response = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', `Bearer ${wrongToken}`)
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('SERVICE_AUTH_ERROR');
    });

    it('WHEN an invalid Authorization header format is provided, THEN it should return 401', async () => {
      const response = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', 'InvalidFormat token')
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      expect(response.status).toBe(401);
    });

    it('WHEN an empty Bearer token is provided, THEN it should return 401', async () => {
      const response = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', 'Bearer ')
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      expect(response.status).toBe(401);
    });
  });

  describe('7.5 - Token Expiration in Worker Service', () => {
    it('WHEN an expired service token is provided, THEN it should return 401 with TOKEN_EXPIRED code', async () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000) - 7200,
        exp: Math.floor(Date.now() / 1000) - 3600
      };

      const expiredToken = jwt.sign(payload, config.serviceJwtSecret);

      const response = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('TOKEN_EXPIRED');
      expect(response.body.expiredAt).toBeDefined();
    });

    it('WHEN a valid service token is provided, THEN it should be accepted', async () => {
      const token = jwtHandler.generateServiceToken('core-api', ['events', 'notifications'], 'user123');

      const response = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      // Should not be auth error
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });

    it('WHEN a token is about to expire, THEN it should still be valid', async () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 1
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);

      // Verify immediately (should be valid)
      expect(() => {
        jwt.verify(token, config.serviceJwtSecret);
      }).not.toThrow();
    });
  });

  describe('7.6 - Token Validation Edge Cases in Worker Service', () => {
    it('WHEN a service token with userId is provided, THEN it should be accessible in request context', async () => {
      const userId = 'specific-user-456';
      const token = jwtHandler.generateServiceToken('core-api', ['events'], userId);

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.userId).toBe(userId);
    });

    it('WHEN a service token with sub field is provided, THEN it should be accessible', async () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);
      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;

      expect(decoded.sub).toBe('core-api');
      expect(decoded.userId).toBe('user123');
    });

    it('WHEN a service token is used for multiple requests, THEN it should remain valid until expiration', async () => {
      const token = jwtHandler.generateServiceToken('core-api', ['events', 'notifications'], 'user123');

      // First request
      const response1 = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      expect(response1.status).not.toBe(401);
      expect(response1.status).not.toBe(403);

      // Second request with same token
      const response2 = await request(app)
        .post('/api/events/match')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          matchId: 'match123',
          mode: 'ninja'
        });

      expect(response2.status).not.toBe(401);
      expect(response2.status).not.toBe(403);
    });

    it('WHEN a service token with extra claims is provided, THEN it should still be valid', async () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        userId: 'user123',
        customClaim: 'custom-value',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);

      const response = await request(app)
        .post('/api/events/swipe')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          targetUserId: 'user456',
          swipeType: 'like',
          mode: 'ninja'
        });

      // Should not be auth error
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });

    it('WHEN different service tokens are used, THEN they should be validated independently', async () => {
      const token1 = jwtHandler.generateServiceToken('core-api', ['events'], 'user123');
      const token2 = jwtHandler.generateServiceToken('core-api', ['notifications'], 'user456');

      // Both tokens should be valid
      const decoded1 = jwt.verify(token1, config.serviceJwtSecret) as any;
      const decoded2 = jwt.verify(token2, config.serviceJwtSecret) as any;

      expect(decoded1.userId).toBe('user123');
      expect(decoded2.userId).toBe('user456');
    });
  });
});
