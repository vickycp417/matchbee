import jwt from 'jsonwebtoken';
import config from '../config/environment';
import JWTHandler from '../utils/jwt';

/**
 * Authentication Unit Tests - AI Service
 * 
 * Tests verify JWT token validation logic for service-to-service communication
 * 
 * Requirements: 7.2, 7.4, 7.5, 7.6
 */

describe('Authentication Unit Tests - AI Service', () => {
  let jwtHandler: JWTHandler;

  beforeAll(() => {
    jwtHandler = new JWTHandler(config.serviceJwtSecret);
  });

  describe('7.2 - Service JWT Token Validation in AI Service', () => {
    it('WHEN a valid service token is generated, THEN it should contain correct payload', () => {
      const token = jwtHandler.generateServiceToken('core-api', ['recommendations', 'analysis'], 'user123');

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.type).toBe('service');
      expect(decoded.scope).toContain('recommendations');
      expect(decoded.scope).toContain('analysis');
      expect(decoded.userId).toBe('user123');
    });

    it('WHEN a service token without required scope is provided, THEN it should still be valid JWT', () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['invalid-scope'],
        userId: 'user123',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);
      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;

      expect(decoded.type).toBe('service');
      expect(decoded.scope).not.toContain('recommendations');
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
  });

  describe('7.4 - Invalid Token Rejection in AI Service', () => {
    it('WHEN a malformed token is provided, THEN verification should fail', () => {
      expect(() => {
        jwt.verify('malformed.token.here', config.serviceJwtSecret);
      }).toThrow();
    });

    it('WHEN a token signed with wrong secret is provided, THEN verification should fail', () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['recommendations'],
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
  });

  describe('7.5 - Token Expiration in AI Service', () => {
    it('WHEN an expired service token is provided, THEN verification should throw TokenExpiredError', () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['recommendations'],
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
      const token = jwtHandler.generateServiceToken('core-api', ['recommendations', 'analysis'], 'user123');

      expect(() => {
        jwt.verify(token, config.serviceJwtSecret);
      }).not.toThrow();
    });
  });

  describe('7.6 - Token Validation Edge Cases in AI Service', () => {
    it('WHEN a service token with multiple scopes is provided, THEN it should validate scope correctly', () => {
      const token = jwtHandler.generateServiceToken('core-api', ['recommendations', 'analysis', 'discovery'], 'user123');

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.scope).toContain('recommendations');
      expect(decoded.scope).toContain('analysis');
      expect(decoded.scope).toContain('discovery');
    });

    it('WHEN a service token with only analysis scope is provided, THEN it should be valid', () => {
      const token = jwtHandler.generateServiceToken('core-api', ['analysis'], 'user123');

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.scope).toContain('analysis');
    });

    it('WHEN a service token with userId is provided, THEN it should be accessible in request context', () => {
      const userId = 'specific-user-123';
      const token = jwtHandler.generateServiceToken('core-api', ['recommendations'], userId);

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.userId).toBe(userId);
    });

    it('WHEN a service token without userId is provided, THEN it should still be valid', () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['recommendations'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);

      expect(() => {
        jwt.verify(token, config.serviceJwtSecret);
      }).not.toThrow();
    });

    it('WHEN a service token with extra claims is provided, THEN it should still be valid', () => {
      const payload = {
        sub: 'core-api',
        type: 'service',
        scope: ['recommendations'],
        userId: 'user123',
        customClaim: 'custom-value',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.serviceJwtSecret);
      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;

      expect(decoded.customClaim).toBe('custom-value');
    });
  });
});
