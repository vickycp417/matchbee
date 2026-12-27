/**
 * Audit Logging Middleware
 * Logs all security-relevant events for monitoring and incident investigation
 */

import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';

interface AuditLogEntry {
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';
  event: string;
  userId?: string;
  email?: string;
  endpoint: string;
  method: string;
  ipAddress: string;
  userAgent: string;
  statusCode?: number;
  duration: number;
  reason?: string;
  details?: any;
}

/**
 * Audit Logger Service
 * Handles logging of security events
 */
export class AuditLoggerService {
  private static readonly LOG_DIR = path.join(__dirname, '..', '..', '..', 'logs');
  private static readonly LOG_FILE = path.join(this.LOG_DIR, 'audit.log');

  /**
   * Initialize log directory
   */
  static initialize() {
    try {
      if (!fs.existsSync(this.LOG_DIR)) {
        fs.mkdirSync(this.LOG_DIR, { recursive: true });
        console.log('[AuditLogger] Log directory created:', this.LOG_DIR);
      }
    } catch (error) {
      console.error('[AuditLogger] Failed to create log directory:', error);
    }
  }

  /**
   * Log audit event
   */
  static log(entry: AuditLogEntry) {
    try {
      const logLine = JSON.stringify(entry) + '\n';
      fs.appendFileSync(this.LOG_FILE, logLine, 'utf-8');
      
      // Also log to console in development
      if (process.env.NODE_ENV === 'development') {
        console.log(`[AUDIT] ${entry.level}: ${entry.event}`, {
          user: entry.userId || 'anonymous',
          endpoint: `${entry.method} ${entry.endpoint}`,
          status: entry.statusCode,
          ip: entry.ipAddress
        });
      }
    } catch (error) {
      console.error('[AuditLogger] Failed to log event:', error);
    }
  }

  /**
   * Log authentication attempt
   */
  static logAuthAttempt(
    req: Request,
    event: 'login' | 'register' | 'logout' | 'password_change' | 'otp_verify',
    success: boolean,
    userId?: string,
    email?: string,
    reason?: string
  ) {
    const entry: AuditLogEntry = {
      timestamp: new Date().toISOString(),
      level: success ? 'INFO' : 'WARN',
      event: `AUTH_${event.toUpperCase()}_${success ? 'SUCCESS' : 'FAILED'}`,
      userId,
      email,
      endpoint: req.path,
      method: req.method,
      ipAddress: this.getClientIP(req),
      userAgent: req.get('user-agent') || 'unknown',
      reason: reason || (success ? undefined : 'Invalid credentials'),
      duration: 0
    };

    this.log(entry);
  }

  /**
   * Log API endpoint access
   */
  static logApiAccess(
    req: Request,
    statusCode: number,
    duration: number,
    userId?: string
  ) {
    // Skip logging for health check endpoints
    if (req.path === '/health' || req.path === '/api/health') {
      return;
    }

    const entry: AuditLogEntry = {
      timestamp: new Date().toISOString(),
      level: statusCode >= 400 ? 'WARN' : 'INFO',
      event: 'API_REQUEST',
      userId,
      endpoint: req.path,
      method: req.method,
      ipAddress: this.getClientIP(req),
      userAgent: req.get('user-agent') || 'unknown',
      statusCode,
      duration
    };

    this.log(entry);
  }

  /**
   * Log rate limit violation
   */
  static logRateLimitViolation(
    req: Request,
    limiter: string,
    userId?: string
  ) {
    const entry: AuditLogEntry = {
      timestamp: new Date().toISOString(),
      level: 'WARN',
      event: 'RATE_LIMIT_EXCEEDED',
      userId,
      endpoint: req.path,
      method: req.method,
      ipAddress: this.getClientIP(req),
      userAgent: req.get('user-agent') || 'unknown',
      reason: `Rate limit exceeded for: ${limiter}`,
      duration: 0
    };

    this.log(entry);
  }

  /**
   * Log security error
   */
  static logSecurityError(
    req: Request,
    errorType: string,
    message: string,
    userId?: string
  ) {
    const entry: AuditLogEntry = {
      timestamp: new Date().toISOString(),
      level: 'CRITICAL',
      event: `SECURITY_ERROR_${errorType.toUpperCase()}`,
      userId,
      endpoint: req.path,
      method: req.method,
      ipAddress: this.getClientIP(req),
      userAgent: req.get('user-agent') || 'unknown',
      reason: message,
      duration: 0
    };

    this.log(entry);
  }

  /**
   * Log injection attempt
   */
  static logInjectionAttempt(
    req: Request,
    type: 'SQL' | 'NoSQL' | 'XSS' | 'Command',
    payload: string,
    userId?: string
  ) {
    const entry: AuditLogEntry = {
      timestamp: new Date().toISOString(),
      level: 'CRITICAL',
      event: `INJECTION_ATTEMPT_${type}`,
      userId,
      endpoint: req.path,
      method: req.method,
      ipAddress: this.getClientIP(req),
      userAgent: req.get('user-agent') || 'unknown',
      reason: `Potential ${type} injection detected`,
      details: {
        payload: payload.substring(0, 200), // Log first 200 chars
        fullPayload: payload.length > 200 ? `truncated (${payload.length} chars)` : undefined
      },
      duration: 0
    };

    this.log(entry);
  }

  /**
   * Get client IP address from request
   */
  private static getClientIP(req: Request): string {
    return (
      (req.headers['x-forwarded-for'] as string)?.split(',')[0].trim() ||
      (req.headers['x-real-ip'] as string) ||
      req.socket.remoteAddress ||
      'unknown'
    );
  }

  /**
   * Read recent logs
   */
  static getRecentLogs(lines: number = 100): AuditLogEntry[] {
    try {
      if (!fs.existsSync(this.LOG_FILE)) {
        return [];
      }

      const content = fs.readFileSync(this.LOG_FILE, 'utf-8');
      const logLines = content.trim().split('\n').slice(-lines);
      
      return logLines
        .filter(line => line.trim())
        .map(line => {
          try {
            return JSON.parse(line) as AuditLogEntry;
          } catch {
            return null;
          }
        })
        .filter(entry => entry !== null) as AuditLogEntry[];
    } catch (error) {
      console.error('[AuditLogger] Failed to read logs:', error);
      return [];
    }
  }

  /**
   * Clear old logs (keep only last N lines)
   */
  static rotateLogsIfNeeded(maxLines: number = 10000) {
    try {
      if (!fs.existsSync(this.LOG_FILE)) {
        return;
      }

      const content = fs.readFileSync(this.LOG_FILE, 'utf-8');
      const lines = content.trim().split('\n');

      if (lines.length > maxLines) {
        const newContent = lines.slice(-maxLines).join('\n') + '\n';
        fs.writeFileSync(this.LOG_FILE, newContent, 'utf-8');
        console.log(`[AuditLogger] Rotated logs, kept ${maxLines} most recent lines`);
      }
    } catch (error) {
      console.error('[AuditLogger] Failed to rotate logs:', error);
    }
  }
}

/**
 * Audit logging middleware
 */
export function auditLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();

  // Extract user ID from JWT token if available
  let userId: string | undefined;
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (token) {
      const decoded = require('jsonwebtoken').decode(token) as any;
      userId = decoded?.id || decoded?.sub;
    }
  } catch (error) {
    // Token parsing failed, continue without user ID
  }

  // Override response.json to log after response is sent
  const originalJson = res.json.bind(res);
  res.json = function (data: any) {
    const duration = Date.now() - start;
    AuditLoggerService.logApiAccess(req, res.statusCode, duration, userId);
    return originalJson(data);
  };

  next();
}

/**
 * Audit logger initialization
 */
export function initializeAuditLogger() {
  AuditLoggerService.initialize();
  
  // Rotate logs every hour
  setInterval(() => {
    AuditLoggerService.rotateLogsIfNeeded();
  }, 60 * 60 * 1000); // 1 hour
}
