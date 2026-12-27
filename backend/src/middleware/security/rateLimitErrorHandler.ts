import { Request, Response, NextFunction } from 'express';

// Rate limit error types
export enum RateLimitErrorType {
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  DDOS_PROTECTION_TRIGGERED = 'DDOS_PROTECTION_TRIGGERED',
  EMERGENCY_MODE_ACTIVE = 'EMERGENCY_MODE_ACTIVE',
  IP_BLOCKED = 'IP_BLOCKED',
  SUSPICIOUS_ACTIVITY = 'SUSPICIOUS_ACTIVITY'
}

// Rate limit error class
export class RateLimitError extends Error {
  public readonly type: RateLimitErrorType;
  public readonly statusCode: number;
  public readonly retryAfter?: number;
  public readonly metadata?: Record<string, any>;

  constructor(
    type: RateLimitErrorType,
    message: string,
    statusCode: number = 429,
    retryAfter?: number,
    metadata?: Record<string, any>
  ) {
    super(message);
    this.name = 'RateLimitError';
    this.type = type;
    this.statusCode = statusCode;
    this.retryAfter = retryAfter;
    this.metadata = metadata;
  }
}

// Custom error response interface
export interface RateLimitErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    type: 'rate_limit' | 'security' | 'ddos';
    timestamp: string;
    retryAfter?: number;
    resetTime?: string;
    requestId?: string;
  };
  metadata?: Record<string, any>;
}

// Rate limit error handler middleware
export class RateLimitErrorHandler {
  // Main error handler for rate limiting errors
  static handle() {
    return (error: any, req: Request, res: Response, next: NextFunction) => {
      // Only handle rate limit related errors
      if (!(error instanceof RateLimitError)) {
        return next(error);
      }

      const requestId = req.headers['x-request-id'] as string || 
                       req.headers['x-correlation-id'] as string ||
                       this.generateRequestId();

      const errorResponse: RateLimitErrorResponse = {
        success: false,
        error: {
          code: error.type,
          message: error.message,
          type: this.getErrorCategory(error.type),
          timestamp: new Date().toISOString(),
          requestId
        }
      };

      // Add retry information if available
      if (error.retryAfter) {
        errorResponse.error.retryAfter = error.retryAfter;
        res.set('Retry-After', error.retryAfter.toString());
      }

      // Add reset time if available
      if (error.metadata?.resetTime) {
        errorResponse.error.resetTime = new Date(error.metadata.resetTime).toISOString();
      }

      // Add metadata for debugging (in development)
      if (process.env.NODE_ENV === 'development' && error.metadata) {
        errorResponse.metadata = error.metadata;
      }

      // Set appropriate headers
      this.setSecurityHeaders(res, error);

      // Log the error
      this.logRateLimitError(req, error, requestId);

      // Send response
      res.status(error.statusCode).json(errorResponse);
    };
  }

  // Specific error handlers for different scenarios
  static createRateLimitExceededHandler(customMessage?: string) {
    return (req: Request, res: Response, rateLimitResult: any) => {
      const error = new RateLimitError(
        RateLimitErrorType.RATE_LIMIT_EXCEEDED,
        customMessage || 'Rate limit exceeded. Please slow down your requests.',
        429,
        rateLimitResult.retryAfter,
        {
          remaining: rateLimitResult.remaining,
          resetTime: rateLimitResult.resetTime,
          endpoint: req.rateLimitInfo?.endpoint,
          identifier: req.rateLimitInfo?.identifier
        }
      );

      throw error;
    };
  }

  static createDDoSProtectionHandler() {
    return (req: Request, res: Response, ddosResult: any) => {
      const error = new RateLimitError(
        RateLimitErrorType.DDOS_PROTECTION_TRIGGERED,
        'Request blocked by DDoS protection system.',
        429,
        undefined,
        {
          riskScore: ddosResult.riskScore,
          reason: ddosResult.reason,
          clientIP: req.ip
        }
      );

      throw error;
    };
  }

  static createEmergencyModeHandler() {
    return (req: Request, res: Response, emergencyInfo: any) => {
      const error = new RateLimitError(
        RateLimitErrorType.EMERGENCY_MODE_ACTIVE,
        'Service temporarily unavailable due to emergency security measures.',
        503,
        300, // 5 minutes retry
        {
          level: emergencyInfo.level,
          reason: emergencyInfo.reason,
          activatedAt: emergencyInfo.activatedAt
        }
      );

      throw error;
    };
  }

  static createIPBlockedHandler() {
    return (req: Request, res: Response, blockInfo: any) => {
      const error = new RateLimitError(
        RateLimitErrorType.IP_BLOCKED,
        'Your IP address has been temporarily blocked.',
        403,
        blockInfo.retryAfter,
        {
          reason: blockInfo.reason,
          blockedAt: blockInfo.blockedAt,
          expiresAt: blockInfo.expiresAt
        }
      );

      throw error;
    };
  }

  // Helper methods
  private static getErrorCategory(errorType: RateLimitErrorType): 'rate_limit' | 'security' | 'ddos' {
    switch (errorType) {
      case RateLimitErrorType.RATE_LIMIT_EXCEEDED:
        return 'rate_limit';
      case RateLimitErrorType.DDOS_PROTECTION_TRIGGERED:
      case RateLimitErrorType.EMERGENCY_MODE_ACTIVE:
        return 'ddos';
      case RateLimitErrorType.IP_BLOCKED:
      case RateLimitErrorType.SUSPICIOUS_ACTIVITY:
        return 'security';
      default:
        return 'rate_limit';
    }
  }

  private static setSecurityHeaders(res: Response, error: RateLimitError): void {
    // Security headers for rate limited responses
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });

    // Specific headers based on error type
    switch (error.type) {
      case RateLimitErrorType.DDOS_PROTECTION_TRIGGERED:
        res.set('X-Security-Alert', 'DDoS-Protection-Active');
        break;
      case RateLimitErrorType.EMERGENCY_MODE_ACTIVE:
        res.set('X-Security-Alert', 'Emergency-Mode-Active');
        break;
      case RateLimitErrorType.IP_BLOCKED:
        res.set('X-Security-Alert', 'IP-Blocked');
        break;
    }
  }

  private static logRateLimitError(req: Request, error: RateLimitError, requestId: string): void {
    const logData = {
      timestamp: new Date().toISOString(),
      requestId,
      errorType: error.type,
      message: error.message,
      statusCode: error.statusCode,
      clientIP: req.ip,
      userAgent: req.get('User-Agent'),
      endpoint: `${req.method} ${req.path}`,
      userId: req.user?.id || req.user?._id,
      metadata: error.metadata
    };

    // Log based on severity
    switch (error.type) {
      case RateLimitErrorType.EMERGENCY_MODE_ACTIVE:
      case RateLimitErrorType.DDOS_PROTECTION_TRIGGERED:
        console.error('SECURITY ALERT:', JSON.stringify(logData, null, 2));
        break;
      case RateLimitErrorType.IP_BLOCKED:
        console.warn('IP BLOCKED:', JSON.stringify(logData, null, 2));
        break;
      case RateLimitErrorType.RATE_LIMIT_EXCEEDED:
        console.info('RATE LIMIT:', JSON.stringify(logData, null, 2));
        break;
      default:
        console.log('RATE LIMIT EVENT:', JSON.stringify(logData, null, 2));
    }
  }

  private static generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Convenience error creators
export const createRateLimitError = (
  message: string,
  retryAfter?: number,
  metadata?: Record<string, any>
) => new RateLimitError(
  RateLimitErrorType.RATE_LIMIT_EXCEEDED,
  message,
  429,
  retryAfter,
  metadata
);

export const createDDoSError = (
  message: string,
  metadata?: Record<string, any>
) => new RateLimitError(
  RateLimitErrorType.DDOS_PROTECTION_TRIGGERED,
  message,
  429,
  undefined,
  metadata
);

export const createEmergencyModeError = (
  message: string,
  metadata?: Record<string, any>
) => new RateLimitError(
  RateLimitErrorType.EMERGENCY_MODE_ACTIVE,
  message,
  503,
  300,
  metadata
);

export const createIPBlockedError = (
  message: string,
  retryAfter?: number,
  metadata?: Record<string, any>
) => new RateLimitError(
  RateLimitErrorType.IP_BLOCKED,
  message,
  403,
  retryAfter,
  metadata
);

// Export the main error handler
export const rateLimitErrorHandler = RateLimitErrorHandler.handle();

export default RateLimitErrorHandler;