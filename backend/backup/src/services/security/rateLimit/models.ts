import mongoose, { Schema, Document } from 'mongoose';

// Rate limit entry interface
export interface IRateLimitEntry extends Document {
  identifier: string;
  endpoint: string;
  count: number;
  windowStart: Date;
  windowEnd: Date;
  blocked: boolean;
  blockUntil?: Date;
  userType: 'free' | 'premium' | 'admin';
  metadata?: {
    userAgent?: string;
    ipAddress?: string;
    userId?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

// Rate limit configuration interface
export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  blockDurationMs: number;
  progressiveThresholds: {
    warning: number;
    throttle: number;
    block: number;
  };
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  keyGenerator?: (req: any) => string;
}

// Rate limit result interface
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
  retryAfter?: number;
  warning?: boolean;
  throttled?: boolean;
  totalHits?: number;
}

// Rate limit statistics interface
export interface RateLimitStats {
  identifier: string;
  endpoint: string;
  currentCount: number;
  maxRequests: number;
  windowStart: Date;
  windowEnd: Date;
  blocked: boolean;
  blockUntil?: Date;
  userType: string;
}

// Progressive rate limiting thresholds
export interface ProgressiveThresholds {
  warning: number;    // Threshold for warning headers
  throttle: number;   // Threshold for throttling (delay responses)
  block: number;      // Threshold for blocking requests
}

// Rate limit event for logging and monitoring
export interface RateLimitEvent {
  type: 'warning' | 'throttle' | 'block' | 'unblock';
  identifier: string;
  endpoint: string;
  count: number;
  limit: number;
  timestamp: Date;
  metadata?: Record<string, any>;
}

// MongoDB schema for rate limiting with TTL indexes
const rateLimitSchema = new Schema({
  identifier: { 
    type: String, 
    required: true, 
    index: true,
    description: 'Unique identifier (IP, user ID, API key, etc.)'
  },
  endpoint: { 
    type: String, 
    required: true, 
    index: true,
    description: 'API endpoint pattern (e.g., POST:/api/auth/login)'
  },
  count: { 
    type: Number, 
    default: 0,
    min: 0,
    description: 'Number of requests in current window'
  },
  windowStart: { 
    type: Date, 
    required: true,
    description: 'Start time of the current rate limit window'
  },
  windowEnd: { 
    type: Date, 
    required: true, 
    index: { expireAfterSeconds: 0 },
    description: 'End time of the current rate limit window (TTL index)'
  },
  blocked: { 
    type: Boolean, 
    default: false,
    index: true,
    description: 'Whether the identifier is currently blocked'
  },
  blockUntil: { 
    type: Date, 
    index: { expireAfterSeconds: 0 },
    description: 'When the block expires (TTL index)'
  },
  userType: { 
    type: String, 
    enum: ['free', 'premium', 'admin'], 
    default: 'free',
    index: true,
    description: 'User type for different rate limit tiers'
  },
  metadata: {
    userAgent: String,
    ipAddress: String,
    userId: String,
    requestPath: String,
    method: String
  }
}, { 
  timestamps: true,
  collection: 'ratelimits'
});

// Compound indexes for efficient queries
rateLimitSchema.index({ identifier: 1, endpoint: 1 }, { unique: true });
rateLimitSchema.index({ blocked: 1, blockUntil: 1 });
rateLimitSchema.index({ windowEnd: 1 }); // For cleanup queries
rateLimitSchema.index({ createdAt: 1 }); // For analytics

// Static methods for the model
rateLimitSchema.statics.findActiveEntries = function(identifier: string, endpoint?: string) {
  const query: any = {
    identifier,
    windowEnd: { $gt: new Date() }
  };
  
  if (endpoint) {
    query.endpoint = endpoint;
  }
  
  return this.find(query);
};

rateLimitSchema.statics.findBlockedEntries = function(identifier?: string) {
  const query: any = {
    blocked: true,
    blockUntil: { $gt: new Date() }
  };
  
  if (identifier) {
    query.identifier = identifier;
  }
  
  return this.find(query);
};

rateLimitSchema.statics.cleanupExpired = function() {
  return this.deleteMany({
    $or: [
      { windowEnd: { $lt: new Date() } },
      { blocked: true, blockUntil: { $lt: new Date() } }
    ]
  });
};

// Instance methods
rateLimitSchema.methods.isBlocked = function(): boolean {
  return this.blocked && this.blockUntil && this.blockUntil > new Date();
};

rateLimitSchema.methods.isExpired = function(): boolean {
  return this.windowEnd < new Date();
};

rateLimitSchema.methods.getRemainingTime = function(): number {
  if (this.blocked && this.blockUntil) {
    return Math.max(0, this.blockUntil.getTime() - Date.now());
  }
  return Math.max(0, this.windowEnd.getTime() - Date.now());
};

// Pre-save middleware
rateLimitSchema.pre('save', function(next) {
  // Ensure windowEnd is after windowStart
  if (this.windowEnd <= this.windowStart) {
    return next(new Error('windowEnd must be after windowStart'));
  }
  
  // Ensure blockUntil is in the future if blocked
  if (this.blocked && this.blockUntil && this.blockUntil <= new Date()) {
    this.blocked = false;
    this.blockUntil = undefined;
  }
  
  next();
});

export const RateLimitEntry = mongoose.model<IRateLimitEntry>('RateLimitEntry', rateLimitSchema);