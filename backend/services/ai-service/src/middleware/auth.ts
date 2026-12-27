import { Request, Response, NextFunction, RequestHandler } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import config from '../config/environment';

type ServiceScope = 'recommendations' | 'analysis' | 'discovery';

interface ServiceJwtPayload extends JwtPayload {
  type?: string;
  scope?: string | string[];
  userId?: string;
}

declare global {
  namespace Express {
    interface Request {
      service?: ServiceJwtPayload;
    }
  }
}

export function serviceAuthMiddleware(requiredScope: ServiceScope): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authorization = req.header('Authorization');
    const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
    if (!match) {
      res.status(401).json({
        success: false,
        message: authorization ? 'Invalid authorization header format' : 'Service authentication required',
        code: authorization ? 'INVALID_AUTHORIZATION' : 'NO_SERVICE_TOKEN',
      });
      return;
    }

    let decoded: ServiceJwtPayload;
    try {
      const verified = jwt.verify(match[1], config.serviceJwtSecret);
      if (typeof verified === 'string') {
        res.status(401).json({ success: false, message: 'Invalid service token', code: 'INVALID_TOKEN' });
        return;
      }
      decoded = verified as ServiceJwtPayload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        res.status(401).json({
          success: false,
          message: 'Service token expired',
          code: 'TOKEN_EXPIRED',
          expiredAt: error.expiredAt,
        });
        return;
      }
      res.status(401).json({ success: false, message: 'Invalid service token', code: 'INVALID_TOKEN' });
      return;
    }

    if (decoded.type !== 'service') {
      res.status(403).json({ success: false, message: 'Invalid service token type', code: 'INVALID_SERVICE_TOKEN' });
      return;
    }

    const tokenScopes = Array.isArray(decoded.scope)
      ? decoded.scope
      : (decoded.scope || '').split(',').map((scope) => scope.trim()).filter(Boolean);
    if (!tokenScopes.includes(requiredScope)) {
      res.status(403).json({
        success: false,
        message: `Service token requires the ${requiredScope} scope`,
        code: 'INSUFFICIENT_SCOPE',
      });
      return;
    }

    req.service = decoded;
    next();
  };
}

export default serviceAuthMiddleware;
