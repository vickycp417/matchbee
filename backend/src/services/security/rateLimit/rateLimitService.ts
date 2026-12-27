import mongoose, { Schema, Document } from 'mongoose';
import NodeCache from 'node-cache';
import { IRateLimitEntry, RateLimitConfig, RateLimitResult } from './models';

// MongoDB schema for rate limiting
const rateLimitSchema = new Schema({
  identifier: { type: String, required: true, index: true },
  endpoint: { type: String, required: true, index: true },
  count: { type: Number, default: 0 },
  windowStart: { type: Date, required: true },
  windowEnd: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  blocked: { type: Boolean, default: false },
  blockUntil: { type: Date, index: { expireAfterSeconds: 0 } },
  userType: { type: String, enum: ['free', 'premium', 'admin'], default: 'free' }
}, { timestamps: true });

// Compound index for efficient queries
rateLimitSchema.index({ identifier: 1, endpoint: 1 }, { unique: true });

const RateLimitEntry = mongoose.model<IRateLimitEntry>('RateLimitEntry', rateLimitSchema);

export class RateLimitService {
  private cache: NodeCache;
  private defaultConfigs: Map<string, RateLimitConfig> = new Map();

  constructor() {
    // In-memory cache with 5-minute TTL for performance
    this.cache = new NodeCache({ stdTTL: 300, checkperiod: 60 });
    this.initializeDefaultConfigs();
  }

  private initializeDefaultConfigs(): void {
    this.defaultConfigs = new Map([
      // Authentication endpoints - stricter limits
      ['POST:/api/auth/login', {
        windowMs: 15 * 60 * 1000, // 15 minutes
        maxRequests: 5,
        blockDurationMs: 30 * 60 * 1000, // 30 minutes
        progressiveThresholds: { warning: 3, throttle: 4, block: 5 }
      }],
      ['POST:/api/auth/register', {
        windowMs: 60 * 60 * 1000, // 1 hour
        maxRequests: 3,
        blockDurationMs: 60 * 60 * 1000, // 1 hour
        progressiveThresholds: { warning: 2, throttle: 3, block: 3 }
      }],
      
      // API endpoints - moderate limits
      ['GET:/api/matches', {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 30,
        blockDurationMs: 5 * 60 * 1000, // 5 minutes
        progressiveThresholds: { warning: 20, throttle: 25, block: 30 }
      }],
      ['POST:/api/matches/swipe', {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 50,
        blockDurationMs: 2 * 60 * 1000, // 2 minutes
        progressiveThresholds: { warning: 35, throttle: 45, block: 50 }
      }],
      
      // Chat endpoints
      ['POST:/api/chats/send', {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 20,
        blockDurationMs: 5 * 60 * 1000, // 5 minutes
        progressiveThresholds: { warning: 15, throttle: 18, block: 20 }
      }],
      
      // File upload endpoints - very strict
      ['POST:/api/users/upload', {
        windowMs: 5 * 60 * 1000, // 5 minutes
        maxRequests: 10,
        blockDurationMs: 15 * 60 * 1000, // 15 minutes
        progressiveThresholds: { warning: 7, throttle: 9, block: 10 }
      }],
      
      // Default for unspecified endpoints
      ['default', {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 100,
        blockDurationMs: 5 * 60 * 1000, // 5 minutes
        progressiveThresholds: { warning: 70, throttle: 85, block: 100 }
      }]
    ]);
  }

  private getConfig(endpoint: string, userType: string = 'free'): RateLimitConfig {
    const baseConfig = this.defaultConfigs.get(endpoint) || this.defaultConfigs.get('default')!;
    
    // Adjust limits based on user type
    const multiplier = userType === 'admin' ? 10 : userType === 'premium' ? 3 : 1;
    
    return {
      ...baseConfig,
      maxRequests: baseConfig.maxRequests * multiplier,
      progressiveThresholds: {
        warning: baseConfig.progressiveThresholds.warning * multiplier,
        throttle: baseConfig.progressiveThresholds.throttle * multiplier,
        block: baseConfig.progressiveThresholds.block * multiplier
      }
    };
  }

  private getCacheKey(identifier: string, endpoint: string): string {
    return `ratelimit:${identifier}:${endpoint}`;
  }

  async checkLimit(identifier: string, endpoint: string, userType: string = 'free'): Promise<RateLimitResult> {
    const config = this.getConfig(endpoint, userType);
    const cacheKey = this.getCacheKey(identifier, endpoint);
    
    // Check cache first for performance
    const cached = this.cache.get<RateLimitResult>(cacheKey);
    if (cached && cached.resetTime > Date.now()) {
      return cached;
    }

    const now = new Date();
    const windowStart = new Date(now.getTime() - config.windowMs);

    try {
      // Find or create rate limit entry
      let entry = await RateLimitEntry.findOne({
        identifier,
        endpoint,
        windowEnd: { $gt: now }
      });

      if (!entry) {
        // Create new window
        entry = new RateLimitEntry({
          identifier,
          endpoint,
          count: 0,
          windowStart: now,
          windowEnd: new Date(now.getTime() + config.windowMs),
          blocked: false,
          userType
        });
      }

      // Check if currently blocked
      if (entry.blocked && entry.blockUntil && entry.blockUntil > now) {
        const result: RateLimitResult = {
          allowed: false,
          remaining: 0,
          resetTime: entry.blockUntil.getTime(),
          retryAfter: Math.ceil((entry.blockUntil.getTime() - now.getTime()) / 1000)
        };
        
        this.cache.set(cacheKey, result, Math.ceil((entry.blockUntil.getTime() - now.getTime()) / 1000));
        return result;
      }

      // Calculate remaining requests
      const remaining = Math.max(0, config.maxRequests - entry.count);
      const allowed = entry.count < config.maxRequests;

      const result: RateLimitResult = {
        allowed,
        remaining,
        resetTime: entry.windowEnd.getTime(),
        warning: entry.count >= config.progressiveThresholds.warning,
        throttled: entry.count >= config.progressiveThresholds.throttle
      };

      // Cache the result
      const ttl = Math.ceil((entry.windowEnd.getTime() - now.getTime()) / 1000);
      this.cache.set(cacheKey, result, ttl);

      return result;
    } catch (error) {
      console.error('Rate limit check error:', error);
      // Fail open - allow request if database is unavailable
      return {
        allowed: true,
        remaining: config.maxRequests,
        resetTime: now.getTime() + config.windowMs
      };
    }
  }

  async incrementCounter(identifier: string, endpoint: string, userType: string = 'free'): Promise<void> {
    const config = this.getConfig(endpoint, userType);
    const now = new Date();

    try {
      const entry = await RateLimitEntry.findOneAndUpdate(
        {
          identifier,
          endpoint,
          windowEnd: { $gt: now }
        },
        {
          $inc: { count: 1 },
          $setOnInsert: {
            windowStart: now,
            windowEnd: new Date(now.getTime() + config.windowMs),
            blocked: false,
            userType
          }
        },
        { upsert: true, new: true }
      );

      // Check if we need to block after increment
      if (entry && entry.count >= config.progressiveThresholds.block && !entry.blocked) {
        await this.blockIdentifier(identifier, endpoint, config.blockDurationMs);
      }

      // Invalidate cache
      const cacheKey = this.getCacheKey(identifier, endpoint);
      this.cache.del(cacheKey);
    } catch (error) {
      console.error('Rate limit increment error:', error);
      // Continue silently - don't block the request due to rate limit errors
    }
  }

  async blockIdentifier(identifier: string, endpoint: string, durationMs: number): Promise<void> {
    const blockUntil = new Date(Date.now() + durationMs);

    try {
      await RateLimitEntry.findOneAndUpdate(
        { identifier, endpoint },
        {
          blocked: true,
          blockUntil
        },
        { upsert: true }
      );

      // Invalidate cache
      const cacheKey = this.getCacheKey(identifier, endpoint);
      this.cache.del(cacheKey);

      console.log(`Blocked identifier ${identifier} for endpoint ${endpoint} until ${blockUntil}`);
    } catch (error) {
      console.error('Block identifier error:', error);
    }
  }

  async unblockIdentifier(identifier: string, endpoint?: string): Promise<void> {
    try {
      const query: any = { identifier, blocked: true };
      if (endpoint) {
        query.endpoint = endpoint;
      }

      await RateLimitEntry.updateMany(query, {
        blocked: false,
        $unset: { blockUntil: 1 }
      });

      // Clear cache for this identifier
      if (endpoint) {
        const cacheKey = this.getCacheKey(identifier, endpoint);
        this.cache.del(cacheKey);
      } else {
        // Clear all cache entries for this identifier
        const keys = this.cache.keys().filter(key => key.startsWith(`ratelimit:${identifier}:`));
        keys.forEach(key => this.cache.del(key));
      }

      console.log(`Unblocked identifier ${identifier}${endpoint ? ` for endpoint ${endpoint}` : ''}`);
    } catch (error) {
      console.error('Unblock identifier error:', error);
    }
  }

  async getBlockedIdentifiers(): Promise<string[]> {
    try {
      const entries = await RateLimitEntry.find({
        blocked: true,
        blockUntil: { $gt: new Date() }
      }).distinct('identifier');

      return entries;
    } catch (error) {
      console.error('Get blocked identifiers error:', error);
      return [];
    }
  }

  async getRateLimitStats(identifier: string): Promise<any> {
    try {
      const entries = await RateLimitEntry.find({
        identifier,
        windowEnd: { $gt: new Date() }
      });

      return entries.map(entry => ({
        endpoint: entry.endpoint,
        count: entry.count,
        blocked: entry.blocked,
        windowEnd: entry.windowEnd,
        blockUntil: entry.blockUntil
      }));
    } catch (error) {
      console.error('Get rate limit stats error:', error);
      return [];
    }
  }

  async cleanupExpiredEntries(): Promise<void> {
    try {
      const result = await RateLimitEntry.deleteMany({
        $or: [
          { windowEnd: { $lt: new Date() } },
          { blockUntil: { $lt: new Date() } }
        ]
      });

      console.log(`Cleaned up ${result.deletedCount} expired rate limit entries`);
    } catch (error) {
      console.error('Cleanup expired entries error:', error);
    }
  }

  // Update rate limit configuration
  updateConfig(endpoint: string, config: RateLimitConfig): void {
    this.defaultConfigs.set(endpoint, config);
    
    // Clear related cache entries
    const keys = this.cache.keys().filter(key => key.includes(endpoint));
    keys.forEach(key => this.cache.del(key));
  }

  // Get current configuration
  getConfigForEndpoint(endpoint: string, userType: string = 'free'): RateLimitConfig {
    return this.getConfig(endpoint, userType);
  }
}

export default RateLimitService;