/**
 * Audit Logging Middleware
 * Logs security-relevant events and user actions
 */

import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { SECURITY_CONFIG } from '../../config/security';
import { AuditLog, SecurityEvent, RequestContext } from '../../types/security';

interface JwtPayload {
  id?: string;
  email: string;
  userType?: string;
  [key: string]: any;
}

interface AuditRequest extends Request {
  user?: JwtPayload;
  requestId?: string;
  startTime?: number;
}

// In-memory audit log storage (will be replaced with MongoDB in later tasks)
class AuditLogStore {
  private logs: AuditLog[] = [];
  private securityEvents: SecurityEvent[] = [];
  private maxLogs = 10000; // Keep last 10k logs in memory

  public async saveAuditLog(log: AuditLog): Promise<void> {
    this.logs.push(log);
    
    // Keep only recent logs in memory
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
  }

  public async saveSecurityEvent(event: SecurityEvent): Promise<void> {
    this.securityEvents.push(event);
    
    // Keep only recent events in memory
    if (this.securityEvents.length > this.maxLogs) {
      this.securityEvents = this.securityEvents.slice(-this.maxLogs);
    }
  }

  public async getAuditLogs(filter?: Partial<AuditLog>): Promise<AuditLog[]> {
    if (!filter) return this.logs;
    
    return this.logs.filter(log => {
      return Object.entries(filter).every(([key, value]) => {
        return log[key as keyof AuditLog] === value;
      });
    });
  }

  public async getSecurityEvents(filter?: Partial<SecurityEvent>): Promise<SecurityEvent[]> {
    if (!filter) return this.securityEvents;
    
    return this.securityEvents.filter(event => {
      return Object.entries(filter).every(([key, value]) => {
        return event[key as keyof SecurityEvent] === value;
      });
    });
  }
}

// Singleton store instance
const auditStore = new AuditLogStore();

class AuditLogger {
  public async logUserAction(context: RequestContext, action: string, resource: string, changes?: any): Promise<void> {
    try {
      const auditLog: AuditLog = {
        logId: this.generateLogId(),
        userId: context.userId,
        action,
        resource,
        timestamp: new Date(),
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        requestId: context.requestId,
        changes,
        metadata: {
          endpoint: context.endpoint,
          method: context.method,
          timestamp: context.timestamp
        }
      };

      await auditStore.saveAuditLog(auditLog);
      
      // Log to console in development
      if (process.env.NODE_ENV === 'development') {
        console.log('Audit Log:', JSON.stringify(auditLog, null, 2));
      }
    } catch (error) {
      console.error('Failed to log user action:', error);
    }
  }

  public async logSecurityEvent(
    type: SecurityEvent['type'],
    severity: SecurityEvent['severity'],
    details: Record<string, any>,
    context: RequestContext
  ): Promise<void> {
    try {
      const securityEvent: SecurityEvent = {
        eventId: this.generateEventId(),
        type,
        severity,
        userId: context.userId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        timestamp: new Date(),
        details,
        resolved: false
      };

      await auditStore.saveSecurityEvent(securityEvent);
      
      // Log critical events immediately
      if (severity === 'critical' || severity === 'error') {
        console.error('Security Event:', JSON.stringify(securityEvent, null, 2));
      }
    } catch (error) {
      console.error('Failed to log security event:', error);
    }
  }

  private generateLogId(): string {
    return `audit_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }

  private generateEventId(): string {
    return `event_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }
}

// Singleton logger instance
const auditLogger = new AuditLogger();

interface AuditLoggingOptions {
  enableAuditLogging?: boolean;
  logSuccessfulRequests?: boolean;
  logFailedRequests?: boolean;
  sensitiveEndpoints?: string[];
  excludeEndpoints?: string[];
  maskSensitiveData?: boolean;
}

const auditLoggingMiddleware = (options: AuditLoggingOptions = {}) => {
  const {
    enableAuditLogging = true,
    logSuccessfulRequests = true,
    logFailedRequests = true,
    sensitiveEndpoints = ['/api/auth/', '/api/admin/', '/api/user/profile'],
    excludeEndpoints = ['/api/health', '/api/status'],
    maskSensitiveData = true
  } = options;

  return async (req: AuditRequest, res: Response, next: NextFunction) => {
    try {
      // Skip if audit logging is disabled
      if (!enableAuditLogging) {
        return next();
      }

      // Skip excluded endpoints
      if (excludeEndpoints.some(endpoint => req.path.startsWith(endpoint))) {
        return next();
      }

      // Generate request ID if not present
      if (!req.requestId) {
        req.requestId = `req_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
      }

      // Record start time
      req.startTime = Date.now();

      // Create request context
      const context: RequestContext = {
        requestId: req.requestId,
        userId: req.user?.id,
        ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
        userAgent: req.get('User-Agent') || 'unknown',
        endpoint: req.path,
        method: req.method,
        timestamp: new Date()
      };

      // Log sensitive endpoint access
      const isSensitiveEndpoint = sensitiveEndpoints.some(endpoint => req.path.startsWith(endpoint));
      if (isSensitiveEndpoint) {
        await auditLogger.logSecurityEvent(
          'data_access',
          'info',
          {
            endpoint: req.path,
            method: req.method,
            query: maskSensitiveData ? maskObject(req.query) : req.query,
            body: maskSensitiveData ? maskObject(req.body) : req.body
          },
          context
        );
      }

      // Override response methods to capture response data
      const originalSend = res.send.bind(res);
      const originalJson = res.json.bind(res);

      res.send = function(data: any) {
        logResponse(data, context, req, res, logSuccessfulRequests, logFailedRequests, maskSensitiveData);
        return originalSend(data);
      };

      res.json = function(data: any) {
        logResponse(data, context, req, res, logSuccessfulRequests, logFailedRequests, maskSensitiveData);
        return originalJson(data);
      };

      next();
    } catch (error) {
      console.error('Audit logging middleware error:', error);
      // Don't fail the request if audit logging fails
      next();
    }
  };
};

// Helper function to log response
async function logResponse(
  data: any,
  context: RequestContext,
  req: AuditRequest,
  res: Response,
  logSuccessfulRequests: boolean,
  logFailedRequests: boolean,
  maskSensitiveData: boolean
): Promise<void> {
  try {
    const statusCode = res.statusCode;
    const isSuccess = statusCode < 400;
    const isFailure = statusCode >= 400;

    // Check if we should log this response
    const shouldLog = (
      (logSuccessfulRequests && isSuccess) ||
      (logFailedRequests && isFailure)
    );

    if (!shouldLog) return;

    const duration = req.startTime ? Date.now() - req.startTime : 0;
    const action = `${req.method} ${req.path}`;
    const resource = req.path;

    // Prepare changes object
    const changes = {
      request: {
        method: req.method,
        path: req.path,
        query: maskSensitiveData ? maskObject(req.query) : req.query,
        body: maskSensitiveData ? maskObject(req.body) : req.body,
        headers: maskSensitiveData ? maskHeaders(req.headers) : req.headers
      },
      response: {
        statusCode,
        duration,
        data: maskSensitiveData ? maskObject(data) : data
      }
    };

    await auditLogger.logUserAction(context, action, resource, changes);

    // Log security events for failed requests
    if (isFailure) {
      let severity: SecurityEvent['severity'] = 'warning';
      let eventType: SecurityEvent['type'] = 'suspicious_activity';

      if (statusCode === 401) {
        eventType = 'authentication';
        severity = 'warning';
      } else if (statusCode === 403) {
        eventType = 'authorization';
        severity = 'warning';
      } else if (statusCode >= 500) {
        severity = 'error';
      }

      await auditLogger.logSecurityEvent(
        eventType,
        severity,
        {
          statusCode,
          endpoint: req.path,
          method: req.method,
          duration,
          error: typeof data === 'object' ? data.error : data
        },
        context
      );
    }
  } catch (error) {
    console.error('Failed to log response:', error);
  }
}

// Helper function to mask sensitive data
function maskObject(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;

  const sensitiveFields = [
    'password', 'token', 'secret', 'key', 'authorization',
    'email', 'phone', 'ssn', 'creditCard', 'bankAccount'
  ];

  const masked = Array.isArray(obj) ? [] : {};

  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase();
    const isSensitive = sensitiveFields.some(field => lowerKey.includes(field));

    if (isSensitive) {
      (masked as any)[key] = '***MASKED***';
    } else if (value && typeof value === 'object') {
      (masked as any)[key] = maskObject(value);
    } else {
      (masked as any)[key] = value;
    }
  }

  return masked;
}

// Helper function to mask sensitive headers
function maskHeaders(headers: any): any {
  const sensitiveHeaders = ['authorization', 'cookie', 'x-api-key'];
  const masked = { ...headers };

  for (const header of sensitiveHeaders) {
    if (masked[header]) {
      masked[header] = '***MASKED***';
    }
  }

  return masked;
}

// Specialized audit loggers for different purposes
export const sensitiveDataAuditLogger = auditLoggingMiddleware({
  logSuccessfulRequests: true,
  logFailedRequests: true,
  sensitiveEndpoints: ['/api/user/', '/api/admin/', '/api/auth/'],
  maskSensitiveData: true
});

export const authAuditLogger = auditLoggingMiddleware({
  logSuccessfulRequests: true,
  logFailedRequests: true,
  sensitiveEndpoints: ['/api/auth/'],
  maskSensitiveData: true
});

export const adminAuditLogger = auditLoggingMiddleware({
  logSuccessfulRequests: true,
  logFailedRequests: true,
  sensitiveEndpoints: ['/api/admin/'],
  maskSensitiveData: false // Admins need full audit trail
});

export default auditLoggingMiddleware;
export { auditLogger, auditStore };