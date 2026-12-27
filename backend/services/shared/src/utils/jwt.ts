import jwt from 'jsonwebtoken';

export interface UserToken {
  sub: string;
  type: 'user';
  permissions: string[];
  iat: number;
  exp: number;
}

export interface ServiceToken {
  sub: string;
  type: 'service';
  scope: string[];
  userId?: string;
  iat: number;
  exp: number;
}

export type Token = UserToken | ServiceToken;

/**
 * Generate a user JWT token
 */
export function generateUserToken(
  userId: string,
  permissions: string[] = [],
  expiryHours: number = 24
): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not set');
  }

  const payload: UserToken = {
    sub: userId,
    type: 'user',
    permissions,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + expiryHours * 3600,
  };

  return jwt.sign(payload, secret);
}

/**
 * Generate a service-to-service JWT token
 */
export function generateServiceToken(
  scope: string[],
  userId?: string,
  expiryHours: number = 1
): string {
  const secret = process.env.SERVICE_JWT_SECRET;
  if (!secret) {
    throw new Error('SERVICE_JWT_SECRET environment variable is not set');
  }

  const payload: ServiceToken = {
    sub: 'core-api',
    type: 'service',
    scope,
    userId,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + expiryHours * 3600,
  };

  return jwt.sign(payload, secret);
}

/**
 * Verify and decode a user token
 */
export function verifyUserToken(token: string): UserToken {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not set');
  }

  const decoded = jwt.verify(token, secret) as UserToken;
  if (decoded.type !== 'user') {
    throw new Error('Invalid token type');
  }

  return decoded;
}

/**
 * Verify and decode a service token
 */
export function verifyServiceToken(token: string): ServiceToken {
  const secret = process.env.SERVICE_JWT_SECRET;
  if (!secret) {
    throw new Error('SERVICE_JWT_SECRET environment variable is not set');
  }

  const decoded = jwt.verify(token, secret) as ServiceToken;
  if (decoded.type !== 'service') {
    throw new Error('Invalid token type');
  }

  return decoded;
}

/**
 * Extract token from Authorization header
 */
export function extractTokenFromHeader(authHeader?: string): string | null {
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}
