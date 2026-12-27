import { Request, Response, NextFunction } from 'express';
import RateLimitService from '../../services/security/rateLimit/rateLimitService';
import DDoSProtectionService from '../../services/security/ddos/ddosProtectionService';

// Extend Request interface to include rate limit info
declare global {
  namespace Express {
    interface Request {
      rateLimitInfo?: {
        identifier: string;
        endpoint: string;
        userType: string;
        remaining: number;
        resetTime: number;
        warning?: boolean;
        throttled?: boolean;
      };
      ddosInfo?: {
        riskScore: number;
        isAttack: boolean;
        emergencyMode: boolean;
      };
    }
  }
}

// Rate limit middleware options
export interface RateLimitMiddlewareOptions {
  keyGenerator?: (req: Request) => string;
  userTypeExtractor?: (req: Request) => string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  enableDDoSProtection?: boolean;
  customErrorHandler?: (req: Request, res: Response, rateLimitResult: any) => void;
  onLimitReached?: (req: Request, rateLimitResult: any) => void;
  headers?: boolean;
}

export class RateLimitMiddleware {
  private rateLimitService: RateLimitService;
  private ddosService: DDoSProtectionService;

  constructor() {
    this.rateLimitService = new RateLimitService();
    this.ddosService = new DDoSProtectionService();
  }

  // Main rate limiting middleware
  createRateLimitMiddleware(options: RateLimitMiddlewareOptions = {}) {
    const {
      keyGenerator = this.defaultKeyGenerator,
      userTypeExtractor = this.defaultUserTypeExtractor,
      skipSuccessfulRequests = false,
      skipFailedRequests = false,
      enableDDoSProtection = true,
      customErrorHandler,
      onLimitReached,
      headers = true
    } = options;

    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        const identifier = keyGenerator(req);
        const endpoint = `${req.method}:${req.route?.path || req.path}`;
        const userType = userTypeExtractor(req);
        const clientIP = this.getClientIP(req);
        const userAgent = req.get('User-Agent') || 'Unknown';

        // DDoS protection check
        if (enableDDoSProtection) {
          const ddosResult = await this.ddosService.analyzeRequest(
            clientIP,
            userAgent,
            req.path,
            req.method
          );

          req.ddosInfo = {
            riskScore: ddosResult.riskScore,
            isAttack: ddosResult.isAttack,
            emergencyMode: !!this.ddosService.getEmergencyMode()?.active
          };

          // Handle DDoS detection
          if (ddosResult.recommendedAction === 'block') {
            return this.handleDDoSBlock(req, res, ddosResult);
          }

          if (ddosResult.recommendedAction === 'emergency') {
            return this.handleEmergencyMode(req, res, ddosResult);
          }

          if (ddosResult.recommendedAction === 'throttle') {
            // Add artificial delay for throttled requests
            await this.addThrottleDelay(ddosResult.riskScore);
          }
        }

        // Rate limit check
        const rateLimitResult = await this.rateLimitService.checkLimit(
          identifier,
          endpoint,
          userType
        );

        // Store rate limit info in request
        req.rateLimitInfo = {
          identifier,
          endpoint,
          userType,
          remaining: rateLimitResult.remaining,
          resetTime: rateLimitResult.resetTime,
          warning: rateLimitResult.warning,
          throttled: rateLimitResult.throttled
        };

        // Add rate limit headers
        if (headers) {
          this.addRateLimitHeaders(res, rateLimitResult, endpoint);
        }

        // Check if request is allowed
        if (!rateLimitResult.allowed) {
          if (onLimitReached) {
            onLimitReached(req, rateLimitResult);
          }

          if (customErrorHandler) {
            return customErrorHandler(req, res, rateLimitResult);
          }

          return this.handleRateLimitExceeded(req, res, rateLimitResult);
        }

        // Add warning headers for approaching limits
        if (rateLimitResult.warning) {
          res.set('X-RateLimit-Warning', 'Approaching rate limit');
        }

        if (rateLimitResult.throttled) {
          res.set('X-RateLimit-Throttled', 'true');
          // Add small delay for throttled requests
          await new Promise(resolve => setTimeout(resolve, 100));
        }

        // Increment counter after successful check
        // We'll increment in the response handler to account for skip options
        res.on('finish', () => {
          const shouldSkip = (skipSuccessfulRequests && res.statusCode < 400) ||
                           (skipFailedRequests && res.statusCode >= 400);

          if (!shouldSkip) {
            this.rateLimitService.incrementCounter(identifier, endpoint, userType)
              .catch(error => console.error('Error incrementing rate limit counter:', error));
          }
        });

        next();
      } catch (error) {
        console.error('Rate limit middleware error:', error);
        // Fail open - allow request if middleware fails
        next();
      }
    };
  }

  // Specific middleware for different endpoint types
  createAuthRateLimitMiddleware() {
    return this.createRateLimitMiddleware({
      keyGenerator: (req) => this.getClientIP(req),
      userTypeExtractor: () => 'free', // Auth endpoints don't have user context yet
      enableDDoSProtection: true,
      onLimitReached: (req, result) => {
        console.warn(`Auth rate limit exceeded for IP: ${this.getClientIP(req)}`);
      }
    });
  }

  createAPIRateLimitMiddleware() {
    return this.createRateLimitMiddleware({
      keyGenerator: (req) => {
        // Use user ID if authenticated, otherwise IP
        const userId = req.user?.id || req.user?._id;
        return userId ? `user:${userId}` : `ip:${this.getClientIP(req)}`;
      },
      userTypeExtractor: (req) => {
        return req.user?.isAdmin ? 'admin' : 
               req.user?.isPremium ? 'premium' : 'free';
      },
      enableDDoSProtection: true
    });
  }

  createUploadRateLimitMiddleware() {
    return this.createRateLimitMiddleware({
      keyGenerator: (req) => {
        const userId = req.user?.id || req.user?._id;
        return userId ? `user:${userId}` : `ip:${this.getClientIP(req)}`;
      },
      userTypeExtractor: (req) => {
        return req.user?.isAdmin ? 'admin' : 
               req.user?.isPremium ? 'premium' : 'free';
      },
      enableDDoSProtection: true,
      skipFailedRequests: true, // Don't count failed uploads against limit
      onLimitReached: (req, result) => {
        console.warn(`Upload rate limit exceeded for user: ${req.user?.id || this.getClientIP(req)}`);
      }
    });
  }

  // Helper methods
  private defaultKeyGenerator(req: Request): string {
    const userId = req.user?.id || req.user?._id;
    return userId ? `user:${userId}` : `ip:${this.getClientIP(req)}`;
  }

  private defaultUserTypeExtractor(req: Request): string {
    if (req.user?.isAdmin) return 'admin';
    if (req.user?.isPremium) return 'premium';
    return 'free';
  }

  private getClientIP(req: Request): string {
    return (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
           req.headers['x-real-ip'] as string ||
           req.connection.remoteAddress ||
           req.socket.remoteAddress ||
           '127.0.0.1';
  }

  private addRateLimitHeaders(res: Response, result: any, endpoint: string): void {
    res.set({
      'X-RateLimit-Limit': result.totalHits?.toString() || '100',
      'X-RateLimit-Remaining': result.remaining.toString(),
      'X-RateLimit-Reset': new Date(result.resetTime).toISOString(),
      'X-RateLimit-Endpoint': endpoint
    });

    if (result.retryAfter) {
      res.set('Retry-After', Math.ceil(result.retryAfter).toString());
    }
  }

  private handleRateLimitExceeded(req: Request, res: Response, result: any): void {
    const retryAfter = result.retryAfter || 60;
    
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please try again later.',
        retryAfter,
        resetTime: new Date(result.resetTime).toISOString()
      },
      metadata: {
        remaining: result.remaining,
        endpoint: req.rateLimitInfo?.endpoint
      }
    });
  }

  private handleDDoSBlock(req: Request, res: Response, ddosResult: any): void {
    console.warn(`DDoS attack detected from IP: ${this.getClientIP(req)} - ${ddosResult.reason}`);
    
    res.status(429).json({
      success: false,
      error: {
        code: 'DDOS_PROTECTION_TRIGGERED',
        message: 'Request blocked by security system.',
        timestamp: new Date().toISOString()
      }
    });
  }

  private handleEmergencyMode(req: Request, res: Response, ddosResult: any): void {
    console.error(`Emergency mode triggered by IP: ${this.getClientIP(req)} - ${ddosResult.reason}`);
    
    res.status(503).json({
      success: false,
      error: {
        code: 'EMERGENCY_MODE_ACTIVE',
        message: 'Service temporarily unavailable due to security measures.',
        timestamp: new Date().toISOString()
      }
    });
  }

  private async addThrottleDelay(riskScore: number): Promise<void> {
    // Add delay based on risk score (0-1000ms)
    const delay = Math.min(1000, riskScore * 10);
    if (delay > 0) {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  // Admin methods for managing rate limits
  async getStats(identifier: string): Promise<any> {
    return await this.rateLimitService.getRateLimitStats(identifier);
  }

  async unblockIdentifier(identifier: string, endpoint?: string): Promise<void> {
    await this.rateLimitService.unblockIdentifier(identifier, endpoint);
  }

  async getBlockedIdentifiers(): Promise<string[]> {
    return await this.rateLimitService.getBlockedIdentifiers();
  }

  // DDoS protection methods
  async blockIP(ip: string, reason: string, durationMs?: number): Promise<void> {
    await this.ddosService.blockIP(ip, reason, durationMs);
  }

  async unblockIP(ip: string): Promise<void> {
    await this.ddosService.unblockIP(ip);
  }

  getEmergencyMode(): any {
    return this.ddosService.getEmergencyMode();
  }

  async activateEmergencyMode(level: 'low' | 'medium' | 'high' | 'critical', reason: string): Promise<void> {
    await this.ddosService.activateEmergencyMode(level, reason);
  }

  deactivateEmergencyMode(): void {
    this.ddosService.deactivateEmergencyMode();
  }
}

// Create singleton instance
export const rateLimitMiddleware = new RateLimitMiddleware();

// Export convenience methods
export const createRateLimit = (options?: RateLimitMiddlewareOptions) => 
  rateLimitMiddleware.createRateLimitMiddleware(options);

export const authRateLimit = rateLimitMiddleware.createAuthRateLimitMiddleware();
export const apiRateLimit = rateLimitMiddleware.createAPIRateLimitMiddleware();
export const uploadRateLimit = rateLimitMiddleware.createUploadRateLimitMiddleware();

export default rateLimitMiddleware;