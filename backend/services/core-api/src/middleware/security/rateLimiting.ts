import rateLimit, { MemoryStore } from 'express-rate-limit';

/**
 * Rate Limiting Configuration
 * Prevents brute force attacks, DDoS, and API abuse
 */

// Use memory store for rate limiting (can be extended with Redis for distributed deployments)
const memoryStore = new MemoryStore();

/**
 * Global API rate limiter
 * Limits requests per IP address
 */
export const globalLimiter = rateLimit({
  store: memoryStore,

  windowMs: 15 * 60 * 1000, // 15 minute window
  max: 1000, // Limit each IP to 1000 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  statusCode: 429, // HTTP status code to return
  requestWasSuccessful: (req, res) => res.statusCode < 400, // Only count as successful if status < 400
  skip: (req, res) => {
    // Don't rate limit health checks and test requests
    return req.path.includes('/health') || process.env.NODE_ENV === 'test';
  }
});

/**
 * Authentication rate limiter
 * Stricter limits for login/register endpoints to prevent brute force
 */
export const authLimiter = rateLimit({
  store: memoryStore,

  windowMs: 15 * 60 * 1000, // 15 minute window
  max: 5, // Only 5 requests per 15 minutes
  message: 'Too many login attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  requestWasSuccessful: (req, res) => res.statusCode < 400,
  keyGenerator: (req, res) => {
    // Use IP + email combination to prevent targeting a single email
    const email = (req.body?.email || '').toLowerCase();
    return `${req.ip}:${email}`;
  }
});

/**
 * API endpoint rate limiter
 * Moderate limits for general API endpoints
 */
export const apiLimiter = rateLimit({
  store: memoryStore,

  windowMs: 60 * 1000, // 1 minute window
  max: 60, // 60 requests per minute
  message: 'Too many API requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429
});

/**
 * Message sending rate limiter
 * Prevent spam messages
 */
export const messageLimiter = rateLimit({
  store: memoryStore,

  windowMs: 60 * 1000, // 1 minute window
  max: 30, // 30 messages per minute per user
  message: 'Too many messages, please slow down.',
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  keyGenerator: (req, res) => {
    // Use user ID instead of IP
    const userId = (req as any).user?.id || req.ip;
    return `message:${userId}`;
  }
});

/**
 * Upload rate limiter
 * Prevent large file upload abuse
 */
export const uploadLimiter = rateLimit({
  store: memoryStore,

  windowMs: 60 * 60 * 1000, // 1 hour window
  max: 50, // 50 uploads per hour per user
  message: 'Too many uploads, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  keyGenerator: (req, res) => {
    const userId = (req as any).user?.id || req.ip;
    return `upload:${userId}`;
  }
});

/**
 * Password reset rate limiter
 * Prevent password reset abuse
 */
export const passwordResetLimiter = rateLimit({
  store: memoryStore,

  windowMs: 60 * 60 * 1000, // 1 hour window
  max: 3, // Only 3 password reset attempts per hour
  message: 'Too many password reset attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  keyGenerator: (req, res) => {
    const email = (req.body?.email || '').toLowerCase();
    return `password:${email}`;
  }
});

/**
 * OTP verification rate limiter
 * Prevent OTP brute force attacks
 */
export const otpLimiter = rateLimit({
  store: memoryStore,

  windowMs: 15 * 60 * 1000, // 15 minute window
  max: 5, // Only 5 OTP verification attempts per 15 minutes
  message: 'Too many OTP verification attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  keyGenerator: (req, res) => {
    const target = (req.body?.email || req.body?.phone || '').toLowerCase();
    return `otp:${target}`;
  }
});

/**
 * Create custom rate limiter with specific window and max
 */
export function createCustomLimiter(
  windowMs: number,
  max: number,
  message: string = 'Too many requests, please try again later.'
) {
  return rateLimit({
    store: memoryStore,

    windowMs,
    max,
    message,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429
  });
}

/**
 * Skip rate limiting for specific conditions
 */
export function skipRateLimiting(req: any, res: any): boolean {
  // Skip for health checks
  if (req.path.includes('/health')) return true;

  // Skip in test environment
  if (process.env.NODE_ENV === 'test') return true;

  // Skip for admin users (if you have them)
  if (req.user?.role === 'admin') return true;

  return false;
}

export default {
  globalLimiter,
  authLimiter,
  apiLimiter,
  messageLimiter,
  uploadLimiter,
  passwordResetLimiter,
  otpLimiter,
  createCustomLimiter,
  skipRateLimiting
};
