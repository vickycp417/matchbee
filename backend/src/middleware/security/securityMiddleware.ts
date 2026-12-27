/**
 * Combined Security Middleware
 * Orchestrates all security middleware components
 */

import { Request, Response, NextFunction } from 'express';
import { SecurityMiddlewareOptions } from '../../types/security';
import { DEFAULT_SECURITY_MIDDLEWARE_OPTIONS } from '../../config/security';

import encryptionMiddleware from './encryptionMiddleware';
import securityHeadersMiddleware from './securityHeadersMiddleware';
import { createRateLimit } from './rateLimitMiddleware';
import auditLoggingMiddleware from './auditLoggingMiddleware';
import ipBlockingMiddleware from './ipBlockingMiddleware';
import inputValidationMiddleware from './inputValidationMiddleware';

interface JwtPayload {
  id?: string;
  email: string;
  userType?: string;
  [key: string]: any;
}

interface SecurityRequest extends Request {
  user?: JwtPayload;
  securityContext?: {
    encrypted: boolean;
    rateLimited: boolean;
    ipBlocked: boolean;
    validated: boolean;
    audited: boolean;
  };
}

/**
 * Combined security middleware that applies all security measures
 */
const securityMiddleware = (options: Partial<SecurityMiddlewareOptions> = {}) => {
  const config = {
    ...DEFAULT_SECURITY_MIDDLEWARE_OPTIONS,
    ...options
  };

  // Create middleware instances
  const encryption = encryptionMiddleware({ 
    enableEncryption: config.enableEncryption 
  });
  
  const securityHeaders = securityHeadersMiddleware({ 
    enableSecurityHeaders: config.enableSecurityHeaders 
  });
  
  const rateLimit = createRateLimit({ 
    ...config.rateLimitConfig
  });
  
  const auditLogging = auditLoggingMiddleware({ 
    enableAuditLogging: config.enableAuditLogging 
  });
  
  const ipBlocking = ipBlockingMiddleware({ 
    enableIPBlocking: true 
  });

  return async (req: SecurityRequest, res: Response, next: NextFunction) => {
    try {
      // Initialize security context
      req.securityContext = {
        encrypted: false,
        rateLimited: false,
        ipBlocked: false,
        validated: false,
        audited: false
      };

      // Apply security middleware in order
      await new Promise<void>((resolve, reject) => {
        // 1. IP Blocking (first line of defense)
        ipBlocking(req, res, (err) => {
          if (err) return reject(err);
          req.securityContext!.ipBlocked = true;
          
          // 2. Security Headers
          securityHeaders(req, res, (err) => {
            if (err) return reject(err);
            
            // 3. Rate Limiting
            rateLimit(req, res, (err?: any) => {
              if (err) return reject(err);
              req.securityContext!.rateLimited = true;
              
              // 4. Audit Logging
              auditLogging(req, res, (err) => {
                if (err) return reject(err);
                req.securityContext!.audited = true;
                
                // 5. Encryption (last, to encrypt final response)
                encryption(req, res, (err) => {
                  if (err) return reject(err);
                  req.securityContext!.encrypted = true;
                  
                  resolve();
                });
              });
            });
          });
        });
      });

      next();
    } catch (error) {
      console.error('Security middleware error:', error);
      
      // Log security middleware failure
      res.status(500).json({
        success: false,
        error: {
          code: 'SEC_MIDDLEWARE_ERROR',
          message: 'Security middleware error',
          timestamp: Date.now()
        }
      });
    }
  };
};

/**
 * Lightweight security middleware for non-critical endpoints
 */
export const lightSecurityMiddleware = (options: Partial<SecurityMiddlewareOptions> = {}) => {
  const config = {
    enableEncryption: false,
    enableRateLimit: true,
    enableSecurityHeaders: true,
    enableAuditLogging: false,
    ...options
  };

  return securityMiddleware(config);
};

/**
 * Strict security middleware for sensitive endpoints
 */
export const strictSecurityMiddleware = (options: Partial<SecurityMiddlewareOptions> = {}) => {
  const config = {
    enableEncryption: true,
    enableRateLimit: true,
    enableSecurityHeaders: true,
    enableAuditLogging: true,
    rateLimitConfig: {
      windowMs: 5 * 60 * 1000, // 5 minutes
      maxRequests: 10,
      skipSuccessfulRequests: false,
      skipFailedRequests: false
    },
    ...options
  };

  return securityMiddleware(config);
};

/**
 * Authentication endpoint security middleware
 */
export const authSecurityMiddleware = (options: Partial<SecurityMiddlewareOptions> = {}) => {
  const config = {
    enableEncryption: true,
    enableRateLimit: true,
    enableSecurityHeaders: true,
    enableAuditLogging: true,
    rateLimitConfig: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 5,
      skipSuccessfulRequests: false,
      skipFailedRequests: false
    },
    ...options
  };

  return securityMiddleware(config);
};

/**
 * API endpoint security middleware
 */
export const apiSecurityMiddleware = (options: Partial<SecurityMiddlewareOptions> = {}) => {
  const config = {
    enableEncryption: false,
    enableRateLimit: true,
    enableSecurityHeaders: true,
    enableAuditLogging: true,
    rateLimitConfig: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 60,
      skipSuccessfulRequests: false,
      skipFailedRequests: true
    },
    ...options
  };

  return securityMiddleware(config);
};

/**
 * File upload security middleware
 */
export const uploadSecurityMiddleware = (options: Partial<SecurityMiddlewareOptions> = {}) => {
  const config = {
    enableEncryption: false,
    enableRateLimit: true,
    enableSecurityHeaders: true,
    enableAuditLogging: true,
    rateLimitConfig: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 5,
      skipSuccessfulRequests: false,
      skipFailedRequests: false
    },
    ...options
  };

  return securityMiddleware(config);
};

/**
 * Admin endpoint security middleware
 */
export const adminSecurityMiddleware = (options: Partial<SecurityMiddlewareOptions> = {}) => {
  const config = {
    enableEncryption: true,
    enableRateLimit: true,
    enableSecurityHeaders: true,
    enableAuditLogging: true,
    rateLimitConfig: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 30,
      skipSuccessfulRequests: false,
      skipFailedRequests: false
    },
    ...options
  };

  return securityMiddleware(config);
};

/**
 * Security middleware factory for custom configurations
 */
export const createSecurityMiddleware = (customConfig: Partial<SecurityMiddlewareOptions>) => {
  return securityMiddleware(customConfig);
};

/**
 * Security health check middleware
 */
export const securityHealthCheck = (req: Request, res: Response, next: NextFunction) => {
  const securityReq = req as SecurityRequest;
  
  if (securityReq.securityContext) {
    res.setHeader('X-Security-Status', JSON.stringify(securityReq.securityContext));
  }
  
  next();
};

export default securityMiddleware;