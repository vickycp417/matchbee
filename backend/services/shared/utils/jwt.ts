/**
 * JWT token generation and validation utility
 * Handles both user tokens and service-to-service tokens
 */

import jwt from 'jsonwebtoken';

export interface UserTokenPayload {
  sub: string; // user ID
  type: 'user';
  permissions?: string[];
  iat?: number;
  exp?: number;
}

export interface ServiceTokenPayload {
  sub: string; // service name (e.g., 'core-api')
  type: 'service';
  scope?: string[];
  userId?: string;
  iat?: number;
  exp?: number;
}

export type TokenPayload = UserTokenPayload | ServiceTokenPayload;

export class JWTHandler {
  private userSecret: string;
  private serviceSecret: string;
  private userTokenExpiry: number = 24 * 60 * 60; // 24 hours
  private serviceTokenExpiry: number = 60 * 60; // 1 hour

  constructor(userSecret?: string, serviceSecret?: string) {
    this.userSecret = userSecret || process.env.JWT_SECRET || 'user-secret-key';
    this.serviceSecret = serviceSecret || process.env.SERVICE_JWT_SECRET || 'service-secret-key';

    if (!this.userSecret || this.userSecret === 'user-secret-key') {
      throw new Error('JWT_SECRET environment variable is not set');
    }
    if (!this.serviceSecret || this.serviceSecret === 'service-secret-key') {
      throw new Error('SERVICE_JWT_SECRET environment variable is not set');
    }
  }

  /**
   * Generate a user token
   */
  generateUserToken(userId: string, permissions: string[] = []): string {
    if (!userId.trim()) throw new Error('User ID is required');
    if (!Array.isArray(permissions) || permissions.some((permission) => typeof permission !== 'string')) {
      throw new Error('Permissions must be an array of strings');
    }
    const payload: UserTokenPayload = {
      sub: userId,
      type: 'user',
      permissions,
    };

    return jwt.sign(payload, this.userSecret, {
      expiresIn: this.userTokenExpiry,
      algorithm: 'HS256',
    });
  }

  /**
   * Generate a service-to-service token
   */
  generateServiceToken(serviceName: string, scope: string[] = [], userId?: string): string {
    if (!serviceName.trim()) throw new Error('Service name is required');
    if (!Array.isArray(scope) || scope.some((permission) => typeof permission !== 'string')) {
      throw new Error('Scope must be an array of strings');
    }
    const payload: ServiceTokenPayload = {
      sub: serviceName,
      type: 'service',
      scope,
      userId,
    };

    return jwt.sign(payload, this.serviceSecret, {
      expiresIn: this.serviceTokenExpiry,
      algorithm: 'HS256',
    });
  }

  /**
   * Verify and decode a user token
   */
  verifyUserToken(token: string): UserTokenPayload {
    try {
      const decoded = jwt.verify(token, this.userSecret, {
        algorithms: ['HS256'],
      }) as UserTokenPayload;

      if (decoded.type !== 'user') {
        throw new Error('Invalid token type');
      }
      if (typeof decoded.sub !== 'string' || !decoded.sub) throw new Error('Invalid user token subject');

      return decoded;
    } catch (error) {
      throw new Error(`Invalid user token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Verify and decode a service token
   */
  verifyServiceToken(token: string): ServiceTokenPayload {
    try {
      const decoded = jwt.verify(token, this.serviceSecret, {
        algorithms: ['HS256'],
      }) as ServiceTokenPayload;

      if (decoded.type !== 'service') {
        throw new Error('Invalid token type');
      }
      if (typeof decoded.sub !== 'string' || !decoded.sub) throw new Error('Invalid service token subject');

      return decoded;
    } catch (error) {
      throw new Error(`Invalid service token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Verify a token without knowing its type
   */
  verifyToken(token: string): TokenPayload {
    try {
      // First try to decode without verification to check type
      const decoded = jwt.decode(token) as TokenPayload;

      if (!decoded) {
        throw new Error('Invalid token format');
      }

      if (decoded.type === 'user') {
        return this.verifyUserToken(token);
      } else if (decoded.type === 'service') {
        return this.verifyServiceToken(token);
      } else {
        throw new Error('Unknown token type');
      }
    } catch (error) {
      throw new Error(`Token verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Extract token from Authorization header
   */
  extractTokenFromHeader(authHeader?: string): string | null {
    if (!authHeader) {
      return null;
    }

    return authHeader.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;
  }
}

export default JWTHandler;
