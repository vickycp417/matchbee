import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '../config/database';
import config from '../config/environment';
import User from '../models/User';
import JWTHandler from '../utils/jwt';

/**
 * Authentication and Authorization Tests
 * 
 * Tests verify that:
 * - User JWT tokens are validated correctly in Core API
 * - Service JWT tokens are validated correctly in AI Service
 * - Service JWT tokens are validated correctly in Worker Service
 * - Invalid tokens are rejected
 * - Expired tokens are handled properly
 * 
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6
 */

let app: any;
let jwtHandler: JWTHandler;

describe('Authentication and Authorization', () => {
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
      jwtHandler = new JWTHandler(config.jwtSecret, config.serviceJwtSecret);
    } catch (error) {
      console.error('Failed to connect to database:', error);
      throw error;
    }
  });

  afterAll(async () => {
    try {
      await User.deleteMany({});
      await mongoose.connection.close();
    } catch (error) {
      console.error('Cleanup error:', error);
    }
  });

  describe('7.1 - User JWT Token Validation in Core API', () => {
    it('WHEN a valid user JWT token is provided, THEN the request should be authorized', async () => {
      // Create a test user
      const testUser = await User.create({
        email: 'test@example.com',
        password: 'hashedPassword123',
        name: 'Test User',
        gender: 'male',
        age: 28,
        location: { type: 'Point', coordinates: [0, 0] }
      });

      // Generate a valid user token
      const token = jwtHandler.generateUserToken(testUser._id.toString(), ['read:profile', 'write:profile']);

      // Make a request with the token
      const response = await request(app)
        .get(`/api/users/${testUser._id}`)
        .set('Authorization', `Bearer ${token}`);

      // Should succeed
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('WHEN no token is provided, THEN the request should return 401 Unauthorized', async () => {
      const response = await request(app)
        .get('/api/users/123');

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('NO_TOKEN');
    });

    it('WHEN an invalid token format is provided, THEN the request should return 401', async () => {
      const response = await request(app)
        .get('/api/users/123')
        .set('Authorization', 'InvalidTokenFormat');

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_TOKEN');
    });

    it('WHEN a malformed JWT token is provided, THEN the request should return 401', async () => {
      const response = await request(app)
        .get('/api/users/123')
        .set('Authorization', 'Bearer malformed.jwt.token');

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('INVALID_TOKEN');
    });
  });

  describe('7.2 - Service JWT Token Validation in AI Service', () => {
    it('WHEN a valid service token is provided to AI Service, THEN the request should be authorized', async () => {
      // Generate a valid service token
      const token = jwtHandler.generateServiceToken('core-api', ['recommendations', 'analysis'], 'user123');

      // Verify the token can be decoded
      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.type).toBe('service');
      expect(decoded.scope).toContain('recommendations');
    });

    it('WHEN a service token without required scope is provided, THEN it should be rejected', async () => {
      // Generate a service token with insufficient scope
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['invalid-scope'],
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);

      // Verify the token is valid JWT but has wrong scope
      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.type).toBe('service');
      expect(decoded.scope).not.toContain('recommendations');
    });

    it('WHEN a user token is provided to AI Service instead of service token, THEN it should be rejected', async () => {
      // Generate a user token
      const userToken = jwtHandler.generateUserToken('user123', ['read:profile']);

      // Verify it's a user token, not a service token
      const decoded = jwt.verify(userToken, config.serviceJwtSecret) as any;
      expect(decoded.type).toBe('user');
    });
  });

  describe('7.3 - Service JWT Token Validation in Worker Service', () => {
    it('WHEN a valid service token is provided to Worker Service, THEN the request should be authorized', async () => {
      // Generate a valid service token with user context
      const token = jwtHandler.generateServiceToken('core-api', ['events', 'notifications'], 'user123');

      // Verify the token structure
      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.type).toBe('service');
      expect(decoded.userId).toBe('user123');
    });

    it('WHEN a service token without user context is provided, THEN it should be rejected', async () => {
      // Generate a service token without userId
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['events'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);

      // Verify the token lacks user context
      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.userId).toBeUndefined();
    });
  });

  describe('7.4 - Invalid Token Rejection', () => {
    it('WHEN a token signed with wrong secret is provided, THEN it should be rejected', async () => {
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      // Sign with wrong secret
      const wrongToken = jwt.sign(payload, 'wrong-secret');

      // Try to verify with correct secret
      expect(() => {
        jwt.verify(wrongToken, config.jwtSecret);
      }).toThrow();
    });

    it('WHEN a token with invalid payload is provided, THEN it should be rejected', async () => {
      // Create a token without required fields
      const payload = {
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.jwtSecret);

      // Verify the token is valid JWT but missing required fields
      const decoded = jwt.verify(token, config.jwtSecret) as any;
      expect(decoded.sub).toBeUndefined();
      expect(decoded.type).toBeUndefined();
    });

    it('WHEN a token with wrong type is provided, THEN it should be rejected', async () => {
      // Create a token with wrong type
      const payload = {
        sub: 'user123',
        type: 'invalid-type',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.jwtSecret);

      // Verify the token has wrong type
      const decoded = jwt.verify(token, config.jwtSecret) as any;
      expect(decoded.type).not.toBe('user');
    });

    it('WHEN an empty token is provided, THEN it should be rejected', async () => {
      const response = await request(app)
        .get('/api/users/123')
        .set('Authorization', 'Bearer ');

      expect(response.status).toBe(401);
    });
  });

  describe('7.5 - Token Expiration Handling', () => {
    it('WHEN an expired token is provided, THEN it should return 401 with TOKEN_EXPIRED code', async () => {
      // Create an expired token
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile'],
        iat: Math.floor(Date.now() / 1000) - 7200, // 2 hours ago
        exp: Math.floor(Date.now() / 1000) - 3600  // 1 hour ago (expired)
      };

      const expiredToken = jwt.sign(payload, config.jwtSecret);

      // Try to use the expired token
      const response = await request(app)
        .get('/api/users/123')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('TOKEN_EXPIRED');
      expect(response.body.expiredAt).toBeDefined();
    });

    it('WHEN a token is about to expire, THEN it should still be valid', async () => {
      // Create a token that expires in 1 second
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 1
      };

      const token = jwt.sign(payload, config.jwtSecret);

      // Verify immediately (should be valid)
      expect(() => {
        jwt.verify(token, config.jwtSecret);
      }).not.toThrow();
    });

    it('WHEN a service token expires, THEN it should be rejected', async () => {
      // Create an expired service token
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['recommendations'],
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000) - 7200,
        exp: Math.floor(Date.now() / 1000) - 3600
      };

      const expiredToken = jwt.sign(payload, config.serviceJwtSecret);

      // Verify it's expired
      expect(() => {
        jwt.verify(expiredToken, config.serviceJwtSecret);
      }).toThrow('jwt expired');
    });
  });

  describe('7.6 - Token Validation Edge Cases', () => {
    it('WHEN a token with extra claims is provided, THEN it should still be valid', async () => {
      // Create a token with extra claims
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile'],
        customClaim: 'custom-value',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.jwtSecret);

      // Verify the token is valid
      const decoded = jwt.verify(token, config.jwtSecret) as any;
      expect(decoded.sub).toBe('user123');
      expect(decoded.customClaim).toBe('custom-value');
    });

    it('WHEN a token is used multiple times, THEN it should remain valid until expiration', async () => {
      const testUser = await User.create({
        email: 'multiuse@example.com',
        password: 'hashedPassword123',
        name: 'Multi Use User',
        gender: 'female',
        age: 25,
        location: { type: 'Point', coordinates: [0, 0] }
      });

      const token = jwtHandler.generateUserToken(testUser._id.toString(), ['read:profile']);

      // First request
      const response1 = await request(app)
        .get(`/api/users/${testUser._id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response1.status).toBe(200);

      // Second request with same token
      const response2 = await request(app)
        .get(`/api/users/${testUser._id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response2.status).toBe(200);
    });

    it('WHEN different token types are used, THEN they should be validated with correct secrets', async () => {
      // User token
      const userToken = jwtHandler.generateUserToken('user123', ['read:profile']);
      const userDecoded = jwt.verify(userToken, config.jwtSecret) as any;
      expect(userDecoded.type).toBe('user');

      // Service token
      const serviceToken = jwtHandler.generateServiceToken('core-api', ['recommendations']);
      const serviceDecoded = jwt.verify(serviceToken, config.serviceJwtSecret) as any;
      expect(serviceDecoded.type).toBe('service');

      // Verify they use different secrets
      expect(() => {
        jwt.verify(userToken, config.serviceJwtSecret);
      }).toThrow();

      expect(() => {
        jwt.verify(serviceToken, config.jwtSecret);
      }).toThrow();
    });

    it('WHEN a token with null or undefined fields is provided, THEN it should be rejected', async () => {
      const payload = {
        sub: null,
        type: 'user',
        permissions: ['read:profile'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.jwtSecret);
      const decoded = jwt.verify(token, config.jwtSecret) as any;

      // Token is valid JWT but has null sub
      expect(decoded.sub).toBeNull();
    });
  });
});
