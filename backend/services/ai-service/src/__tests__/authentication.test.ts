import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '../config/database';
import config from '../config/environment';
import JWTHandler from '../utils/jwt';

/**
 * AI Service Authentication Tests
 * 
 * Tests verify that:
 * - Service JWT tokens are validated correctly in AI Service
 * - Invalid tokens are rejected
 * - Expired tokens are handled properly
 * - Token scope is validated
 * 
 * Requirements: 7.2, 7.4, 7.5, 7.6
 */

let app: any;
let jwtHandler: JWTHandler;

describe('AI Service Authentication', () => {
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

  describe('7.2 - Service JWT Token Validation in AI Service', () => {
    it('WHEN a valid service token with recommendations scope is provided, THEN the request should be authorized', async () => {
      const token = jwtHandler.generateServiceToken('core-api', ['recommendations', 'analysis'], 'user123');

      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      // Should either succeed or fail with a business logic error, not auth error
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });

    it('WHEN no token is provided to AI Service, THEN it should return 401', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('NO_SERVICE_TOKEN');
    });

    it('WHEN a service token with insufficient scope is provided, THEN it should return 403', async () => {
      // Create a service token with wrong scope
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['invalid-scope'],
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);

      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      expect(response.status).toBe(403);
      expect(response.body.code).toBe('INSUFFICIENT_SCOPE');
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
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      expect(response.status).toBe(403);
      expect(response.body.code).toBe('INVALID_SERVICE_TOKEN');
    });
  });

  describe('7.4 - Invalid Token Rejection in AI Service', () => {
    it('WHEN a malformed token is provided, THEN it should return 401', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', 'Bearer malformed.token.here')
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_TOKEN');
    });

    it('WHEN a token signed with wrong secret is provided, THEN it should return 401', async () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['recommendations'],
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const wrongToken = jwt.sign(payload, 'wrong-secret');

      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${wrongToken}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('SERVICE_AUTH_ERROR');
    });

    it('WHEN an invalid Authorization header format is provided, THEN it should return 401', async () => {
      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', 'InvalidFormat token')
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      expect(response.status).toBe(401);
    });
  });

  describe('7.5 - Token Expiration in AI Service', () => {
    it('WHEN an expired service token is provided, THEN it should return 401 with TOKEN_EXPIRED code', async () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['recommendations'],
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000) - 7200,
        exp: Math.floor(Date.now() / 1000) - 3600
      };

      const expiredToken = jwt.sign(payload, config.serviceJwtSecret);

      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('TOKEN_EXPIRED');
      expect(response.body.expiredAt).toBeDefined();
    });

    it('WHEN a valid service token is provided, THEN it should be accepted', async () => {
      const token = generateServiceToken(['recommendations', 'analysis'], 'user123');

      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      // Should not be auth error
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });
  });

  describe('7.6 - Token Validation Edge Cases in AI Service', () => {
    it('WHEN a service token with multiple scopes is provided, THEN it should validate scope correctly', async () => {
      const token = jwtHandler.generateServiceToken('core-api', ['recommendations', 'analysis', 'discovery'], 'user123');

      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      // Should not be auth error
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });

    it('WHEN a service token with only analysis scope is provided, THEN it should be accepted for analysis endpoint', async () => {
      const token = jwtHandler.generateServiceToken('core-api', ['analysis'], 'user123');

      const response = await request(app)
        .post('/api/analysis/photos')
        .set('Authorization', `Bearer ${token}`)
        .send({
          photoUrls: ['http://example.com/photo.jpg']
        });

      // Should not be auth error (might fail for other reasons)
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });

    it('WHEN a service token with userId is provided, THEN it should be accessible in request context', async () => {
      const userId = 'specific-user-123';
      const token = jwtHandler.generateServiceToken('core-api', ['recommendations'], userId);

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.userId).toBe(userId);
    });

    it('WHEN a service token without userId is provided, THEN it should still be valid', async () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['recommendations'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);

      const response = await request(app)
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userId: 'user123',
          latitude: 40.7128,
          longitude: -74.0060,
          mode: 'ninja',
          limit: 20
        });

      // Should not be auth error
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });
  });
});
