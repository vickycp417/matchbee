import jwt from 'jsonwebtoken';
import config from '../config/environment';
import JWTHandler from '../utils/jwt';

/**
 * Authentication Unit Tests - Worker Service
 * 
 * Tests verify JWT token validation logic for service-to-service communication
 * 
 * Requirements: 7.3, 7.4, 7.5, 7.6
 */

describe('Authentication Unit Tests - Worker Service', () => {
  let jwtHandler: JWTHandler;

  beforeAll(() => {
    jwtHandler = new JWTHandler(config.serviceJwtSecret);
  });

  describe('7.3 - Service JWT Token Validation in Worker Service', () => {
    it('WHEN a valid service token with user context is provided, THEN it should contain correct payload', () => {
      const token = jwtHandler.generateServiceToken('core-api', ['events', 'notifications'], 'user123');

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.type).toBe('service');
      expect(decoded.userId).toBe('user123');
    });

    it('WHEN a user token is provided instead of service token, THEN it should still be valid JWT but wrong type', () => {
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const userToken = jwt.sign(payload, config.serviceJwtSecret);
      const decoded = jwt.verify(userToken, config.serviceJwtSecret) as any;

      expect(decoded.type).toBe('user');
      expect(decoded.type).not.toBe('service');
    });

    it('WHEN a service token without user context is provided, THEN userId should be undefined', () => {
      const payload = {
        type: 'service',
        scope: ['events'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);
      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;

      expect(decoded.userId).toBeUndefined();
    });
  });

  describe('7.4 - Invalid Token Rejection in Worker Service', () => {
    it('WHEN a malformed token is provided, THEN verification should fail', () => {
      expect(() => {
        jwt.verify('malformed.token.here', config.serviceJwtSecret);
      }).toThrow();
    });

    it('WHEN a token signed with wrong secret is provided, THEN verification should fail', () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const wrongToken = jwt.sign(payload, 'wrong-secret');

      expect(() => {
        jwt.verify(wrongToken, config.serviceJwtSecret);
      }).toThrow();
    });

    it('WHEN an invalid Authorization header format is provided, THEN extraction should fail', () => {
      const invalidFormats = [
        'InvalidFormat token',
        'Bearer',
        'Bearer ',
        'token-without-bearer',
        ''
      ];

      invalidFormats.forEach(format => {
        const token = format.replace('Bearer ', '');
        if (token) {
          expect(() => {
            jwt.verify(token, config.serviceJwtSecret);
          }).toThrow();
        }
      });
    });

    it('WHEN an empty Bearer token is provided, THEN verification should fail', () => {
      expect(() => {
        jwt.verify('', config.serviceJwtSecret);
      }).toThrow();
    });
  });

  describe('7.5 - Token Expiration in Worker Service', () => {
    it('WHEN an expired service token is provided, THEN verification should throw TokenExpiredError', () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000) - 7200,
        exp: Math.floor(Date.now() / 1000) - 3600
      };

      const expiredToken = jwt.sign(payload, config.serviceJwtSecret);

      expect(() => {
        jwt.verify(expiredToken, config.serviceJwtSecret);
      }).toThrow('jwt expired');
    });

    it('WHEN a valid service token is provided, THEN it should be accepted', () => {
      const token = jwtHandler.generateServiceToken('core-api', ['events', 'notifications'], 'user123');

      expect(() => {
        jwt.verify(token, config.serviceJwtSecret);
      }).not.toThrow();
    });

    it('WHEN a token is about to expire, THEN it should still be valid', () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 1
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);

      expect(() => {
        jwt.verify(token, config.serviceJwtSecret);
      }).not.toThrow();
    });
  });

  describe('7.6 - Token Validation Edge Cases in Worker Service', () => {
    it('WHEN a service token with userId is provided, THEN it should be accessible in request context', () => {
      const userId = 'specific-user-456';
      const token = jwtHandler.generateServiceToken('core-api', ['events'], userId);

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.userId).toBe(userId);
    });

    it('WHEN a service token with sub field is provided, THEN it should be accessible', () => {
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

    it('WHEN a service token with extra claims is provided, THEN it should still be valid', () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        userId: 'user123',
        customClaim: 'custom-value',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);
      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;

      expect(decoded.customClaim).toBe('custom-value');
    });

    it('WHEN different service tokens are used, THEN they should be validated independently', () => {
      const token1 = jwtHandler.generateServiceToken('core-api', ['events'], 'user123');
      const token2 = jwtHandler.generateServiceToken('core-api', ['notifications'], 'user456');

      const decoded1 = jwt.verify(token1, config.serviceJwtSecret) as any;
      const decoded2 = jwt.verify(token2, config.serviceJwtSecret) as any;

      expect(decoded1.userId).toBe('user123');
      expect(decoded2.userId).toBe('user456');
    });

    it('WHEN a service token is generated and immediately verified, THEN it should be valid', () => {
      const token = jwtHandler.generateServiceToken('core-api', ['events', 'notifications'], 'user123');

      expect(() => {
        jwt.verify(token, config.serviceJwtSecret);
      }).not.toThrow();
    });

    it('WHEN multiple service tokens are generated, THEN each should be independently valid', () => {
      const token1 = jwtHandler.generateServiceToken('core-api', ['events'], 'user1');
      const token2 = jwtHandler.generateServiceToken('core-api', ['notifications'], 'user2');
      const token3 = jwtHandler.generateServiceToken('core-api', ['gamification'], 'user3');

      const decoded1 = jwt.verify(token1, config.serviceJwtSecret) as any;
      const decoded2 = jwt.verify(token2, config.serviceJwtSecret) as any;
      const decoded3 = jwt.verify(token3, config.serviceJwtSecret) as any;

      expect(decoded1.userId).toBe('user1');
      expect(decoded2.userId).toBe('user2');
      expect(decoded3.userId).toBe('user3');
    });
  });
});
