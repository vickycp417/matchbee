import { Request, Response } from 'express';
import { apiEncryptionService } from '../services/security/encryption/apiEncryptionService';
import { EncryptedRequest } from '../middleware/security/apiEncryptionMiddleware';

export interface SecureCredentials {
  email?: string;
  password?: string;
  phone?: string;
  otp?: string;
  token?: string;
  refreshToken?: string;
  googleToken?: string;
  [key: string]: any;
}

export interface SecureAuthResponse {
  success: boolean;
  user?: any;
  token?: string;
  refreshToken?: string;
  message?: string;
  error?: {
    code: string;
    message: string;
    timestamp: number;
  };
}

/**
 * Secure authentication flow utilities for handling encrypted credentials
 */
export class SecureAuthFlow {
  
  /**
   * Extract and validate encrypted credentials from request
   */
  static extractSecureCredentials(req: EncryptedRequest): SecureCredentials {
    try {
      // If request was encrypted, use decrypted body
      if (req.encryptionEnabled && req.body) {
        return req.body as SecureCredentials;
      }
      
      // Fallback to regular body for non-encrypted requests
      return req.body as SecureCredentials;
    } catch (error) {
      throw new Error('Failed to extract credentials from encrypted request');
    }
  }

  /**
   * Validate required fields in credentials
   */
  static validateCredentials(credentials: SecureCredentials, requiredFields: string[]): void {
    const missingFields = requiredFields.filter(field => !credentials[field]);
    
    if (missingFields.length > 0) {
      throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
    }
  }

  /**
   * Sanitize credentials by removing sensitive data from logs
   */
  static sanitizeCredentials(credentials: SecureCredentials): Partial<SecureCredentials> {
    const sanitized = { ...credentials };
    
    // Remove sensitive fields
    delete sanitized.password;
    delete sanitized.otp;
    delete sanitized.token;
    delete sanitized.refreshToken;
    delete sanitized.googleToken;
    
    return sanitized;
  }

  /**
   * Create secure authentication response
   */
  static createSecureResponse(
    success: boolean,
    data?: any,
    error?: { code: string; message: string }
  ): SecureAuthResponse {
    const response: SecureAuthResponse = {
      success
    };

    if (success && data) {
      // Include user data and tokens
      response.user = data.user;
      response.token = data.token;
      response.refreshToken = data.refreshToken;
      response.message = data.message;
    } else if (!success && error) {
      response.error = {
        code: error.code,
        message: error.message,
        timestamp: Date.now()
      };
    }

    return response;
  }

  /**
   * Log authentication attempt for security monitoring
   */
  static logAuthAttempt(
    req: EncryptedRequest,
    type: 'login' | 'register' | 'otp' | 'refresh' | 'google',
    success: boolean,
    userId?: string,
    error?: string
  ): void {
    const logEntry = {
      timestamp: new Date().toISOString(),
      type: `auth_${type}`,
      success,
      userId,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('User-Agent'),
      encrypted: req.encryptionEnabled || false,
      error: error || undefined,
      requestId: (req as any).requestId || 'unknown'
    };

    // In production, this should be sent to a proper security logging service
    console.log('Auth Attempt:', JSON.stringify(logEntry));
  }

  /**
   * Handle authentication errors securely
   */
  static handleAuthError(
    req: EncryptedRequest,
    res: Response,
    error: Error,
    authType: string
  ): void {
    // Log the error for monitoring
    this.logAuthAttempt(req, authType as any, false, undefined, error.message);

    if (/OTP rate limit exceeded/.test(error.message)) {
      res.status(429).json(this.createSecureResponse(false, null, {
        code: 'OTP_004',
        message: 'Please wait before requesting another verification code.'
      }));
      return;
    }

    if (/Email delivery is not configured|Email delivery failed|Email provider rejected request|SMS delivery is not configured|Twilio credentials not set/i.test(error.message)) {
      res.status(503).json(this.createSecureResponse(false, null, {
        code: 'OTP_003',
        message: 'Unable to send the verification code. Please try again later.'
      }));
      return;
    }

    // Determine error code and user-safe message
    let errorCode = 'AUTH_001';
    let userMessage = 'Authentication failed';

    if (error.message.includes('credentials')) {
      errorCode = 'AUTH_002';
      userMessage = 'Invalid credentials';
    } else if (error.message.includes('expired')) {
      errorCode = 'AUTH_003';
      userMessage = 'Token expired';
    } else if (error.message.includes('encryption')) {
      errorCode = 'ENC_001';
      userMessage = 'Request processing failed';
    } else if (error.message.includes('rate limit')) {
      errorCode = 'RATE_001';
      userMessage = 'Too many attempts. Please try again later';
    }

    // Send secure error response
    res.status(401).json(this.createSecureResponse(false, null, {
      code: errorCode,
      message: userMessage
    }));
  }

  /**
   * Validate token format and structure
   */
  static validateTokenFormat(token: string): boolean {
    if (!token || typeof token !== 'string') {
      return false;
    }

    // Basic JWT format validation (header.payload.signature)
    const parts = token.split('.');
    if (parts.length !== 3) {
      return false;
    }

    try {
      // Validate base64 encoding of header and payload
      JSON.parse(Buffer.from(parts[0], 'base64').toString());
      JSON.parse(Buffer.from(parts[1], 'base64').toString());
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Generate secure session metadata
   */
  static generateSessionMetadata(req: EncryptedRequest): {
    ip: string;
    userAgent: string;
    encrypted: boolean;
    timestamp: number;
    sessionId: string;
  } {
    return {
      ip: req.ip || req.connection.remoteAddress || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      encrypted: req.encryptionEnabled || false,
      timestamp: Date.now(),
      sessionId: req.encryptionKeyId || 'unencrypted'
    };
  }

  /**
   * Check if request requires additional security measures
   */
  static requiresHighSecurity(req: EncryptedRequest): boolean {
    // Check for suspicious patterns
    const suspiciousPatterns = [
      'tor-browser',
      'proxy',
      'vpn',
      'bot',
      'crawler'
    ];

    const userAgent = req.get('User-Agent')?.toLowerCase() || '';
    const hasSuspiciousUA = suspiciousPatterns.some(pattern => 
      userAgent.includes(pattern)
    );

    // Require high security for:
    // 1. Non-encrypted requests
    // 2. Suspicious user agents
    // 3. Multiple failed attempts from same IP (would need rate limiting data)
    return !req.encryptionEnabled || hasSuspiciousUA;
  }

  /**
   * Apply additional security headers for auth responses
   */
  static applySecurityHeaders(res: Response): void {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
  }
}

/**
 * Middleware to apply secure auth flow to authentication routes
 */
export function secureAuthMiddleware() {
  return (req: EncryptedRequest, res: Response, next: any) => {
    // Apply security headers
    SecureAuthFlow.applySecurityHeaders(res);
    
    // Add secure auth utilities to request
    (req as any).secureAuth = SecureAuthFlow;
    
    next();
  };
}

/**
 * Decorator for secure authentication endpoints
 */
export function withSecureAuth(
  handler: (req: EncryptedRequest, res: Response) => Promise<void>
) {
  return async (req: EncryptedRequest, res: Response) => {
    try {
      // Apply security headers
      SecureAuthFlow.applySecurityHeaders(res);
      
      // Check if high security is required
      if (SecureAuthFlow.requiresHighSecurity(req)) {
        // Could implement additional checks here
        console.log('High security authentication required for request');
      }
      
      // Execute the handler
      await handler(req, res);
    } catch (error) {
      SecureAuthFlow.handleAuthError(req, res, error as Error, 'unknown');
    }
  };
}
