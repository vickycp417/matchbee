import jwt from 'jsonwebtoken';
import config from '../config/environment';
import JWTHandler from '../utils/jwt';

/**
 * Authentication Unit Tests - Core API
 * 
 * Tests verify JWT token generation and validation logic without requiring database
 * 
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6
 */

describe('Authentication Unit Tests - Core API', () => {
  let jwtHandler: JWTHandler;

  beforeAll(() => {
    jwtHandler = new JWTHandler(config.jwtSecret, config.serviceJwtSecret);
  });

  describe('7.1 - User JWT Token Generation and Validation', () => {
    it('WHEN a user token is generated, THEN it should contain correct payload', () => {
      const userId = 'user123';
      const permissions = ['read:profile', 'write:profile'];
      const token = jwtHandler.generateUserToken(userId, permissions);

      const decoded = jwt.verify(token, config.jwtSecret) as any;
      expect(decoded.sub).toBe(userId);
      expect(decoded.type).toBe('user');
      expect(decoded.permissions).toEqual(permissions);
    });

    it('WHEN a user token is generated without permissions, THEN permissions should be empty array', () => {
      const userId = 'user456';
      const token = jwtHandler.generateUserToken(userId);

      const decoded = jwt.verify(token, config.jwtSecret) as any;
      expect(decoded.permissions).toEqual([]);
    });

    it('WHEN a user token is verified with correct secret, THEN it should be valid', () => {
      const token = jwtHandler.generateUserToken('user789', ['read:profile']);

      expect(() => {
        jwt.verify(token, config.jwtSecret);
      }).not.toThrow();
    });

    it('WHEN a user token is verified with wrong secret, THEN it should throw error', () => {
      const token = jwtHandler.generateUserToken('user789', ['read:profile']);

      expect(() => {
        jwt.verify(token, 'wrong-secret');
      }).toThrow();
    });
  });

  describe('7.2 - Service JWT Token Generation and Validation', () => {
    it('WHEN a service token is generated, THEN it should contain correct payload', () => {
      const serviceName = 'core-api';
      const scope = ['recommendations', 'analysis'];
      const userId = 'user123';
      const token = jwtHandler.generateServiceToken(serviceName, scope, userId);

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.sub).toBe(serviceName);
      expect(decoded.type).toBe('service');
      expect(decoded.scope).toEqual(scope);
      expect(decoded.userId).toBe(userId);
    });

    it('WHEN a service token is generated without userId, THEN userId should not be in payload', () => {
      const token = jwtHandler.generateServiceToken('core-api', ['events']);

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.userId).toBeUndefined();
    });

    it('WHEN a service token is verified with correct secret, THEN it should be valid', () => {
      const token = jwtHandler.generateServiceToken('core-api', ['recommendations'], 'user123');

      expect(() => {
        jwt.verify(token, config.serviceJwtSecret);
      }).not.toThrow();
    });

    it('WHEN a service token is verified with wrong secret, THEN it should throw error', () => {
      const token = jwtHandler.generateServiceToken('core-api', ['recommendations']);

      expect(() => {
        jwt.verify(token, 'wrong-secret');
      }).toThrow();
    });
  });

  describe('7.3 - Service Token with User Context', () => {
    it('WHEN a service token includes userId, THEN it should be accessible in decoded token', () => {
      const userId = 'specific-user-123';
      const token = jwtHandler.generateServiceToken('core-api', ['events'], userId);

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.userId).toBe(userId);
    });

    it('WHEN multiple service tokens are generated with different userIds, THEN each should have correct userId', () => {
      const token1 = jwtHandler.generateServiceToken('core-api', ['events'], 'user1');
      const token2 = jwtHandler.generateServiceToken('core-api', ['events'], 'user2');

      const decoded1 = jwt.verify(token1, config.serviceJwtSecret) as any;
      const decoded2 = jwt.verify(token2, config.serviceJwtSecret) as any;

      expect(decoded1.userId).toBe('user1');
      expect(decoded2.userId).toBe('user2');
    });
  });

  describe('7.4 - Invalid Token Rejection', () => {
    it('WHEN a token is signed with wrong secret, THEN verification should fail', () => {
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile']
      };

      const wrongToken = jwt.sign(payload, 'wrong-secret');

      expect(() => {
        jwt.verify(wrongToken, config.jwtSecret);
      }).toThrow();
    });

    it('WHEN a malformed token is provided, THEN verification should fail', () => {
      expect(() => {
        jwt.verify('malformed.token.here', config.jwtSecret);
      }).toThrow();
    });

    it('WHEN a token with invalid payload is provided, THEN it should still be valid JWT but missing required fields', () => {
      const payload = {
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.jwtSecret);
      const decoded = jwt.verify(token, config.jwtSecret) as any;

      expect(decoded.sub).toBeUndefined();
      expect(decoded.type).toBeUndefined();
    });

    it('WHEN a token with wrong type is provided, THEN it should still be valid JWT but have wrong type', () => {
      const payload = {
        sub: 'user123',
        type: 'invalid-type',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.jwtSecret);
      const decoded = jwt.verify(token, config.jwtSecret) as any;

      expect(decoded.type).not.toBe('user');
    });

    it('WHEN a user token is verified as service token, THEN verification should fail', () => {
      const userToken = jwtHandler.generateUserToken('user123', ['read:profile']);

      expect(() => {
        jwt.verify(userToken, config.serviceJwtSecret);
      }).toThrow();
    });

    it('WHEN a service token is verified as user token, THEN verification should fail', () => {
      const serviceToken = jwtHandler.generateServiceToken('core-api', ['recommendations']);

      expect(() => {
        jwt.verify(serviceToken, config.jwtSecret);
      }).toThrow();
    });
  });

  describe('7.5 - Token Expiration Handling', () => {
    it('WHEN an expired token is provided, THEN verification should throw TokenExpiredError', () => {
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile'],
        iat: Math.floor(Date.now() / 1000) - 7200,
        exp: Math.floor(Date.now() / 1000) - 3600
      };

      const expiredToken = jwt.sign(payload, config.jwtSecret);

      expect(() => {
        jwt.verify(expiredToken, config.jwtSecret);
      }).toThrow('jwt expired');
    });

    it('WHEN a token is about to expire, THEN it should still be valid', () => {
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 1
      };

      const token = jwt.sign(payload, config.jwtSecret);

      expect(() => {
        jwt.verify(token, config.jwtSecret);
      }).not.toThrow();
    });

    it('WHEN a service token expires, THEN verification should throw TokenExpiredError', () => {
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

    it('WHEN a token with future expiration is provided, THEN it should be valid', () => {
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 86400
      };

      const token = jwt.sign(payload, config.jwtSecret);

      expect(() => {
        jwt.verify(token, config.jwtSecret);
      }).not.toThrow();
    });
  });

  describe('7.6 - Token Validation Edge Cases', () => {
    it('WHEN a token with extra claims is provided, THEN it should still be valid', () => {
      const payload = {
        sub: 'user123',
        type: 'user',
        permissions: ['read:profile'],
        customClaim: 'custom-value',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.jwtSecret);
      const decoded = jwt.verify(token, config.jwtSecret) as any;

      expect(decoded.sub).toBe('user123');
      expect(decoded.customClaim).toBe('custom-value');
    });

    it('WHEN different token types are used, THEN they should be validated with correct secrets', () => {
      const userToken = jwtHandler.generateUserToken('user123', ['read:profile']);
      const serviceToken = jwtHandler.generateServiceToken('core-api', ['recommendations']);

      // User token should verify with user secret
      expect(() => {
        jwt.verify(userToken, config.jwtSecret);
      }).not.toThrow();

      // Service token should verify with service secret
      expect(() => {
        jwt.verify(serviceToken, config.serviceJwtSecret);
      }).not.toThrow();

      // Cross-verification should fail
      expect(() => {
        jwt.verify(userToken, config.serviceJwtSecret);
      }).toThrow();

      expect(() => {
        jwt.verify(serviceToken, config.jwtSecret);
      }).toThrow();
    });

    it('WHEN a token with null sub is provided, THEN it should still be valid JWT', () => {
      const payload = {
        sub: null,
        type: 'user',
        permissions: ['read:profile'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const token = jwt.sign(payload, config.jwtSecret);
      const decoded = jwt.verify(token, config.jwtSecret) as any;

      expect(decoded.sub).toBeNull();
    });

    it('WHEN a service token with multiple scopes is provided, THEN all scopes should be accessible', () => {
      const scopes = ['recommendations', 'analysis', 'discovery'];
      const token = jwtHandler.generateServiceToken('core-api', scopes, 'user123');

      const decoded = jwt.verify(token, config.serviceJwtSecret) as any;
      expect(decoded.scope).toEqual(scopes);
      expect(decoded.scope).toContain('recommendations');
      expect(decoded.scope).toContain('analysis');
      expect(decoded.scope).toContain('discovery');
    });

    it('WHEN a token is generated and immediately verified, THEN it should be valid', () => {
      const token = jwtHandler.generateUserToken('user123', ['read:profile']);

      expect(() => {
        jwt.verify(token, config.jwtSecret);
      }).not.toThrow();
    });

    it('WHEN multiple tokens are generated, THEN each should be independently valid', () => {
      const token1 = jwtHandler.generateUserToken('user1', ['read:profile']);
      const token2 = jwtHandler.generateUserToken('user2', ['write:profile']);
      const token3 = jwtHandler.generateServiceToken('core-api', ['events'], 'user3');

      const decoded1 = jwt.verify(token1, config.jwtSecret) as any;
      const decoded2 = jwt.verify(token2, config.jwtSecret) as any;
      const decoded3 = jwt.verify(token3, config.serviceJwtSecret) as any;

      expect(decoded1.sub).toBe('user1');
      expect(decoded2.sub).toBe('user2');
      expect(decoded3.userId).toBe('user3');
    });
  });
});
