/**
 * Security Configuration
 * Centralized security configuration for encryption, rate limiting, and security headers
 */

import { SecurityHeaders, RateLimitConfig, EncryptionConfig, SecurityMiddlewareOptions } from '../types/security';

export const SECURITY_CONFIG = {
  // Encryption Configuration
  encryption: {
    algorithm: 'aes-256-gcm',
    keyLength: 32,
    ivLength: 16,
    tagLength: 16,
    keyRotationInterval: 24 * 60 * 60 * 1000, // 24 hours in milliseconds
    enableFieldLevelEncryption: true,
    sensitiveFields: [
      'email',
      'phone',
      'firstName',
      'lastName',
      'dateOfBirth',
      'location',
      'bio',
      'preferences',
      'messages',
      'mediaUrls'
    ]
  } as EncryptionConfig,

  // Rate Limiting Configuration
  rateLimit: {
    // Default rate limits
    default: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 100,
      skipSuccessfulRequests: false,
      skipFailedRequests: false
    },
    
    // Endpoint-specific rate limits
    endpoints: {
      '/api/auth/login': {
        windowMs: 15 * 60 * 1000, // 15 minutes
        maxRequests: 5,
        skipSuccessfulRequests: false,
        skipFailedRequests: false
      },
      '/api/auth/register': {
        windowMs: 60 * 60 * 1000, // 1 hour
        maxRequests: 3,
        skipSuccessfulRequests: false,
        skipFailedRequests: false
      },
      '/api/matches': {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 20,
        skipSuccessfulRequests: false,
        skipFailedRequests: true
      },
      '/api/chat/messages': {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 30,
        skipSuccessfulRequests: false,
        skipFailedRequests: true
      },
      '/api/upload': {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 5,
        skipSuccessfulRequests: false,
        skipFailedRequests: false
      }
    },

    // User type specific limits
    userTypes: {
      free: {
        multiplier: 1.0
      },
      premium: {
        multiplier: 2.0
      },
      admin: {
        multiplier: 10.0
      }
    }
  },

  // Security Headers Configuration
  headers: {
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' https:; connect-src 'self' https:; media-src 'self' https:; object-src 'none'; frame-ancestors 'none';",
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(self), microphone=(), camera=()'
  } as SecurityHeaders,

  // DDoS Protection Configuration
  ddos: {
    burst: 10,
    limit: 15,
    maxcount: 30,
    maxexpiry: 120,
    checkinterval: 1,
    trustProxy: true,
    includeUserAgent: true,
    includeRoute: true,
    whitelist: [
      '127.0.0.1',
      '::1'
    ],
    errormessage: 'Too many requests, please try again later.',
    testmode: process.env.NODE_ENV === 'test'
  },

  // IP Blocking Configuration
  ipBlocking: {
    maxFailedAttempts: 5,
    blockDuration: 15 * 60 * 1000, // 15 minutes
    progressiveBlocking: true,
    blockDurations: [
      5 * 60 * 1000,    // 5 minutes
      15 * 60 * 1000,   // 15 minutes
      60 * 60 * 1000,   // 1 hour
      24 * 60 * 60 * 1000 // 24 hours
    ]
  },

  // Audit Logging Configuration
  audit: {
    enableLogging: true,
    logLevel: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    sensitiveDataMasking: true,
    retentionPeriod: 90 * 24 * 60 * 60 * 1000, // 90 days
    logRotation: {
      maxFiles: 10,
      maxSize: '100MB'
    }
  },

  // File Upload Security
  fileUpload: {
    maxFileSize: 10 * 1024 * 1024, // 10MB
    allowedMimeTypes: [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'video/mp4',
      'video/webm',
      'audio/mpeg',
      'audio/wav'
    ],
    scanForMalware: true,
    quarantineDirectory: './quarantine',
    enableContentModeration: true
  },

  // Session Security
  session: {
    secret: process.env.SESSION_SECRET || 'default-secret-change-in-production',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'strict' as const
  },

  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'default-jwt-secret-change-in-production',
    expiresIn: '24h',
    algorithm: 'HS256' as const,
    issuer: 'dating-app',
    audience: 'dating-app-users'
  },

  // Password Security
  password: {
    minLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
    maxAttempts: 5,
    lockoutDuration: 15 * 60 * 1000, // 15 minutes
    saltRounds: 12
  }
};

// Environment-specific overrides
if (process.env.NODE_ENV === 'development') {
  SECURITY_CONFIG.headers['Content-Security-Policy'] = "default-src 'self' 'unsafe-inline' 'unsafe-eval'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';";
  SECURITY_CONFIG.session.secure = false;
}

if (process.env.NODE_ENV === 'test') {
  SECURITY_CONFIG.rateLimit.default.maxRequests = 1000;
  SECURITY_CONFIG.encryption.keyRotationInterval = 60 * 1000; // 1 minute for testing
  SECURITY_CONFIG.audit.enableLogging = false;
}

// Default middleware options
export const DEFAULT_SECURITY_MIDDLEWARE_OPTIONS: SecurityMiddlewareOptions = {
  enableEncryption: true,
  enableRateLimit: true,
  enableSecurityHeaders: true,
  enableAuditLogging: true,
  rateLimitConfig: SECURITY_CONFIG.rateLimit.default,
  encryptionConfig: SECURITY_CONFIG.encryption
};

// Helper functions for configuration
export const getEndpointRateLimit = (endpoint: string): RateLimitConfig => {
  return (SECURITY_CONFIG.rateLimit.endpoints as Record<string, RateLimitConfig>)[endpoint] || SECURITY_CONFIG.rateLimit.default;
};

export const getUserTypeMultiplier = (userType: string): number => {
  return (SECURITY_CONFIG.rateLimit.userTypes as Record<string, { multiplier: number }>)[userType]?.multiplier || 1.0;
};

export const isAllowedMimeType = (mimeType: string): boolean => {
  return SECURITY_CONFIG.fileUpload.allowedMimeTypes.includes(mimeType);
};

export const isWhitelistedIP = (ip: string): boolean => {
  return SECURITY_CONFIG.ddos.whitelist.includes(ip);
};

// Validation functions
export const validateSecurityConfig = (): boolean => {
  const requiredEnvVars = ['JWT_SECRET', 'SESSION_SECRET'];
  
  if (process.env.NODE_ENV === 'production') {
    for (const envVar of requiredEnvVars) {
      if (!process.env[envVar] || process.env[envVar] === `default-${envVar.toLowerCase().replace('_', '-')}-change-in-production`) {
        console.error(`Security Error: ${envVar} must be set in production environment`);
        return false;
      }
    }
  }
  
  return true;
};

export default SECURITY_CONFIG;