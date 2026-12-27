/**
 * Security Headers Middleware
 * Adds security headers to all responses
 */

import { Request, Response, NextFunction } from 'express';
import { SECURITY_CONFIG } from '../../config/security';
import { SecurityHeaders } from '../../types/security';

interface SecurityHeadersOptions {
  enableSecurityHeaders?: boolean;
  customHeaders?: Partial<SecurityHeaders>;
  skipRoutes?: string[];
}

const securityHeadersMiddleware = (options: SecurityHeadersOptions = {}) => {
  const {
    enableSecurityHeaders = true,
    customHeaders = {},
    skipRoutes = []
  } = options;

  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Skip if disabled or route is in skip list
      if (!enableSecurityHeaders || skipRoutes.includes(req.path)) {
        return next();
      }

      // Merge default headers with custom headers
      const headers = {
        ...SECURITY_CONFIG.headers,
        ...customHeaders
      };

      // Set security headers
      Object.entries(headers).forEach(([header, value]) => {
        if (value !== undefined) {
          res.setHeader(header, value);
        }
      });

      // Additional security headers based on request type
      if (req.path.startsWith('/api/')) {
        // API-specific headers
        res.setHeader('X-API-Version', '1.0');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }

      // File upload specific headers
      if (req.path.includes('/upload')) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Download-Options', 'noopen');
      }

      // Authentication endpoints
      if (req.path.includes('/auth/')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        res.setHeader('Clear-Site-Data', '"cache", "cookies", "storage"');
      }

      // CORS headers for API endpoints
      if (req.path.startsWith('/api/')) {
        const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'];
        const origin = req.headers.origin;
        
        if (origin && allowedOrigins.includes(origin)) {
          res.setHeader('Access-Control-Allow-Origin', origin);
        }
        
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Max-Age', '86400'); // 24 hours
      }

      // Handle preflight requests
      if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
      }

      next();
    } catch (error) {
      console.error('Security headers middleware error:', error);
      // Don't fail the request if headers can't be set
      next();
    }
  };
};

// Predefined header configurations for different environments
export const HEADER_CONFIGS = {
  development: {
    'Content-Security-Policy': "default-src 'self' 'unsafe-inline' 'unsafe-eval'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';",
    'Strict-Transport-Security': 'max-age=0' // Disable HSTS in development
  },
  
  production: {
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' https:; connect-src 'self' https:; media-src 'self' https:; object-src 'none'; frame-ancestors 'none';"
  },
  
  test: {
    'Content-Security-Policy': "default-src 'self' 'unsafe-inline' 'unsafe-eval';"
  }
};

// Helper function to get environment-specific headers
export const getEnvironmentHeaders = (): Partial<SecurityHeaders> => {
  const env = process.env.NODE_ENV || 'development';
  return HEADER_CONFIGS[env as keyof typeof HEADER_CONFIGS] || HEADER_CONFIGS.development;
};

// Specialized middleware for different route types
export const apiSecurityHeaders = securityHeadersMiddleware({
  customHeaders: {
    'X-API-Version': '1.0',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private'
  }
});

export const uploadSecurityHeaders = securityHeadersMiddleware({
  customHeaders: {
    'X-Content-Type-Options': 'nosniff',
    'X-Download-Options': 'noopen'
  }
});

export const authSecurityHeaders = securityHeadersMiddleware({
  customHeaders: {
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    'Clear-Site-Data': '"cache", "cookies", "storage"'
  }
});

export default securityHeadersMiddleware;