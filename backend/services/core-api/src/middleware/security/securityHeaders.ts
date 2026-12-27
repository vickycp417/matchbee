import helmet from 'helmet';
import { Express } from 'express';

/**
 * Security Headers Configuration
 * Implements defense-in-depth with HTTP security headers
 */

/**
 * Configure Helmet.js for security headers
 * Protects against common vulnerabilities:
 * - XSS (Cross-Site Scripting)
 * - CSRF (Cross-Site Request Forgery)
 * - Clickjacking
 * - MIME type sniffing
 */
export function configureSecurityHeaders(app: Express) {
  // Helmet.js middleware with comprehensive security headers
  app.use(helmet({
    // Content Security Policy
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: [
          "'self'",
          'http://localhost:5000',
          'http://10.0.2.2:5000',
          ...(process.env.API_CONNECT_ORIGINS || '')
            .split(',')
            .map((origin) => origin.trim())
            .filter(Boolean),
        ],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
      },
    },

    // HSTS (HTTP Strict Transport Security)
    // Forces HTTPS connection for 1 year
    hsts: {
      maxAge: 31536000, // 1 year in seconds
      includeSubDomains: true,
      preload: true,
    },

    // Prevent MIME type sniffing
    noSniff: true,

    // XSS Protection header
    xssFilter: true,

    // X-Frame-Options: Prevent clickjacking
    frameguard: {
      action: 'deny',
    },

    // Remove X-Powered-By header
    hidePoweredBy: true,

    // Referrer Policy: Control referrer information
    referrerPolicy: {
      policy: 'no-referrer',
    },

    // Additional middleware to set Permissions-Policy header
    // Will be added after Helmet initialization

    // Cross-Origin-Embedder-Policy
    crossOriginEmbedderPolicy: true,

    // Cross-Origin-Opener-Policy
    crossOriginOpenerPolicy: {
      policy: 'same-origin',
    },

    // Cross-Origin-Resource-Policy
    crossOriginResourcePolicy: {
      policy: 'same-origin',
    },
  }));

  console.log('[SecurityHeaders] Helmet.js configured with comprehensive security headers');
}

/**
 * Additional security headers middleware
 */
export function additionalSecurityHeaders(req: any, res: any, next: any) {
  // Prevent form hijacking
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Prevent page from being embedded in an iframe
  res.setHeader('X-Frame-Options', 'DENY');

  // Enable XSS protection
  res.setHeader('X-XSS-Protection', '1; mode=block');

  // Disable client-side caching of sensitive data
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');

  // Add Permissions-Policy (Permissions Policy for browser features)
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=()');

  // Add CSP header as additional layer
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:"
  );

  // Disable prefetch to prevent information leakage
  res.setHeader('X-DNS-Prefetch-Control', 'off');

  // Public key pinning (optional, careful with production)
  // res.setHeader('Public-Key-Pins', 'pin-sha256="..."; max-age=5184000; includeSubDomains');

  next();
}

/**
 * Secure cookie options for session management
 */
export const secureCookieOptions = {
  httpOnly: true,      // Not accessible via JavaScript
  secure: process.env.NODE_ENV === 'production', // HTTPS only in production
  sameSite: 'strict' as const,  // CSRF protection
  maxAge: 24 * 60 * 60 * 1000,  // 24 hours
  path: '/',
};

/**
 * Security logging middleware
 */
export function securityLogging(req: any, res: any, next: any) {
  // Log security-relevant events
  const method = req.method;
  const path = req.path;
  const statusCode = res.statusCode;

  // Log suspicious activity
  if (req.body && JSON.stringify(req.body).includes('$')) {
    console.warn(`[SecurityAlert] Potential MongoDB injection attempt: ${method} ${path}`);
  }

  if (req.headers['x-forwarded-for'] && req.ip !== req.headers['x-forwarded-for']) {
    console.warn(`[SecurityAlert] Possible proxy attack: IP mismatch on ${method} ${path}`);
  }

  // Log failed authentication attempts
  if (statusCode === 401 || statusCode === 403) {
    console.warn(`[SecurityAlert] Authentication failure (${statusCode}): ${method} ${path}`);
  }

  next();
}

/**
 * Export all security configurations
 */
export default {
  configureSecurityHeaders,
  additionalSecurityHeaders,
  secureCookieOptions,
  securityLogging,
};
