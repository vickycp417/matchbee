/**
 * JWT Handler Utility for Worker Service
 * Handles JWT token verification for service-to-service communication
 */

import jwt from 'jsonwebtoken';

class JWTHandler {
  private serviceJwtSecret: string;

  constructor(serviceJwtSecret: string) {
    this.serviceJwtSecret = serviceJwtSecret;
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

  /**
   * Generate a service token (for testing)
   */
  generateServiceToken(
    serviceName: string,
    scope: string[] = [],
    userId?: string
  ): string {
    const payload: any = {
      sub: serviceName,
      type: 'service',
      scope,
    };

    if (userId) {
      payload.userId = userId;
    }

    return jwt.sign(payload, this.serviceJwtSecret, { expiresIn: '1h' });
  }
}

export default JWTHandler;
