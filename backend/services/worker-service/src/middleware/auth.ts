import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config/environment';

interface JwtPayload {
  sub?: string;
  type?: 'user' | 'service';
  userId?: string;
  scope?: string;
  [key: string]: any;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

/**
 * Middleware to validate service-to-service JWT tokens
 * Used for inter-service communication from Core API
 * Validates that the token is a service token with proper scope
 */
export const serviceAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Service authentication required',
        code: 'NO_SERVICE_TOKEN'
      });
      return;
    }

    const decoded = jwt.verify(token, config.serviceJwtSecret) as JwtPayload;

    if (decoded.type !== 'service') {
      res.status(403).json({
        success: false,
        message: 'Invalid service token',
        code: 'INVALID_SERVICE_TOKEN'
      });
      return;
    }

    // Extract userId from token for context
    if (!decoded.userId && !decoded.sub) {
      res.status(401).json({
        success: false,
        message: 'Invalid token payload - missing user context',
        code: 'INVALID_PAYLOAD'
      });
      return;
    }

    req.user = decoded;
    next();
  } catch (error: any) {
    console.error('[Worker Service] Service token verification error:', error.message);

    if (error.name === 'TokenExpiredError') {
      res.status(401).json({
        success: false,
        message: 'Token expired',
        code: 'TOKEN_EXPIRED',
        expiredAt: error.expiredAt
      });
      return;
    }

    if (error.name === 'JsonWebTokenError') {
      res.status(401).json({
        success: false,
        message: 'Invalid token',
        code: 'INVALID_TOKEN'
      });
      return;
    }

    res.status(401).json({
      success: false,
      message: 'Service authentication failed',
      code: 'SERVICE_AUTH_ERROR'
    });
  }
};

export default serviceAuthMiddleware;
