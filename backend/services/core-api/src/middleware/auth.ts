import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config/environment';

interface JwtPayload {
  id?: string;
  sub?: string;
  userId?: string;
  email?: string;
  type?: 'user' | 'service';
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
 * Middleware to validate user JWT tokens
 * Extracts token from Authorization header and verifies it
 */
export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authorization = req.header('Authorization');
    const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];

    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.',
        code: 'NO_TOKEN'
      });
      return;
    }

    const decoded = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as JwtPayload;

    const userId = decoded.id || decoded.userId || decoded.sub;
    if (decoded.type === 'service' || (!userId && !decoded.email)) {
      res.status(401).json({
        success: false,
        message: 'Invalid token payload',
        code: 'INVALID_PAYLOAD'
      });
      return;
    }

    req.user = { ...decoded, id: userId };
    next();
  } catch (error: any) {
    console.error('[Core API] JWT verification error:', error.message);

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
      message: 'Token verification failed',
      code: 'TOKEN_ERROR'
    });
  }
};

/**
 * Middleware to validate service-to-service JWT tokens
 * Used for inter-service communication
 */
export const serviceAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authorization = req.header('Authorization');
    const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];

    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Service authentication required',
        code: 'NO_SERVICE_TOKEN'
      });
      return;
    }

    const decoded = jwt.verify(token, config.serviceJwtSecret, { algorithms: ['HS256'] }) as JwtPayload;

    if (decoded.type !== 'service') {
      res.status(403).json({
        success: false,
        message: 'Invalid service token',
        code: 'INVALID_SERVICE_TOKEN'
      });
      return;
    }

    req.user = { ...decoded, id: decoded.userId || decoded.sub };
    next();
  } catch (error: any) {
    console.error('[Core API] Service token verification error:', error.message);

    res.status(401).json({
      success: false,
      message: 'Service authentication failed',
      code: 'SERVICE_AUTH_ERROR'
    });
  }
};

export default authMiddleware;
