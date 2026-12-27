/**
 * JWT Handler Utility
 * Handles JWT token generation and validation
 */

import jwt from 'jsonwebtoken';

class JWTHandler {
  private jwtSecret: string;
  private serviceJwtSecret: string;

  constructor(jwtSecret: string, serviceJwtSecret: string) {
    this.jwtSecret = jwtSecret;
    this.serviceJwtSecret = serviceJwtSecret;
  }

  /**
   * Generate a user JWT token
   */
  generateUserToken(userId: string, permissions: string[] = []): string {
    return jwt.sign(
      {
        sub: userId,
        type: 'user',
        permissions,
      },
      this.jwtSecret,
      { expiresIn: '24h' }
    );
  }

  /**
   * Generate a service-to-service JWT token
   */
  generateServiceToken(
    serviceName: string,
    scope: string[] = [],
    userId?: string
  ): string {
    const payload: any = {
      sub: serviceName,
      type: 'service',
      scope: scope.join(','), // Convert array to comma-separated string
    };

    if (userId) {
      payload.userId = userId;
    }

    return jwt.sign(payload, this.serviceJwtSecret, { expiresIn: '1h' });
  }

  /**
   * Verify a user JWT token
   */
  verifyUserToken(token: string): any {
    try {
      return jwt.verify(token, this.jwtSecret);
    } catch (error) {
      throw new Error('Invalid user token');
    }
  }

  /**
   * Verify a service JWT token
   */
  verifyServiceToken(token: string): any {
    try {
      return jwt.verify(token, this.serviceJwtSecret);
    } catch (error) {
      throw new Error('Invalid service token');
    }
  }
}

export default JWTHandler;
