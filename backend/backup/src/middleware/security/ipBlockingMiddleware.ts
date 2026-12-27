/**
 * IP Blocking Middleware
 * Blocks malicious IPs and implements progressive blocking
 */

import { Request, Response, NextFunction } from 'express';
import { SECURITY_CONFIG } from '../../config/security';
import { SecurityErrorCodes } from '../../types/security';

interface JwtPayload {
  id?: string;
  email: string;
  userType?: string;
  [key: string]: any;
}

interface IPBlockingRequest extends Request {
  user?: JwtPayload;
  ipInfo?: {
    blocked: boolean;
    reason?: string;
    blockedUntil?: Date;
  };
}

// In-memory IP blocking store (will be replaced with MongoDB in later tasks)
class IPBlockingStore {
  private blockedIPs: Map<string, { 
    reason: string; 
    blockedAt: Date; 
    blockedUntil: Date; 
    attempts: number;
    blockLevel: number;
  }> = new Map();
  
  private failedAttempts: Map<string, { 
    count: number; 
    firstAttempt: Date; 
    lastAttempt: Date;
  }> = new Map();

  public async isIPBlocked(ip: string): Promise<{ blocked: boolean; reason?: string; blockedUntil?: Date }> {
    const blockInfo = this.blockedIPs.get(ip);
    
    if (!blockInfo) {
      return { blocked: false };
    }

    // Check if block has expired
    if (new Date() > blockInfo.blockedUntil) {
      this.blockedIPs.delete(ip);
      return { blocked: false };
    }

    return {
      blocked: true,
      reason: blockInfo.reason,
      blockedUntil: blockInfo.blockedUntil
    };
  }

  public async blockIP(ip: string, reason: string, duration?: number): Promise<void> {
    const existingBlock = this.blockedIPs.get(ip);
    const attempts = existingBlock ? existingBlock.attempts + 1 : 1;
    const blockLevel = existingBlock ? Math.min(existingBlock.blockLevel + 1, SECURITY_CONFIG.ipBlocking.blockDurations.length - 1) : 0;
    
    // Use progressive blocking durations or provided duration
    const blockDuration = duration || (
      SECURITY_CONFIG.ipBlocking.progressiveBlocking 
        ? SECURITY_CONFIG.ipBlocking.blockDurations[blockLevel]
        : SECURITY_CONFIG.ipBlocking.blockDuration
    );

    const blockedUntil = new Date(Date.now() + blockDuration);

    this.blockedIPs.set(ip, {
      reason,
      blockedAt: new Date(),
      blockedUntil,
      attempts,
      blockLevel
    });

    console.log(`IP ${ip} blocked for ${Math.ceil(blockDuration / 1000)}s. Reason: ${reason}. Level: ${blockLevel + 1}`);
  }

  public async recordFailedAttempt(ip: string): Promise<number> {
    const now = new Date();
    const existing = this.failedAttempts.get(ip);

    if (!existing) {
      this.failedAttempts.set(ip, {
        count: 1,
        firstAttempt: now,
        lastAttempt: now
      });
      return 1;
    }

    // Reset counter if too much time has passed
    const timeSinceFirst = now.getTime() - existing.firstAttempt.getTime();
    if (timeSinceFirst > SECURITY_CONFIG.ipBlocking.blockDuration) {
      this.failedAttempts.set(ip, {
        count: 1,
        firstAttempt: now,
        lastAttempt: now
      });
      return 1;
    }

    existing.count += 1;
    existing.lastAttempt = now;
    this.failedAttempts.set(ip, existing);

    return existing.count;
  }

  public async getFailedAttempts(ip: string): Promise<number> {
    const attempts = this.failedAttempts.get(ip);
    if (!attempts) return 0;

    // Check if attempts have expired
    const timeSinceFirst = Date.now() - attempts.firstAttempt.getTime();
    if (timeSinceFirst > SECURITY_CONFIG.ipBlocking.blockDuration) {
      this.failedAttempts.delete(ip);
      return 0;
    }

    return attempts.count;
  }

  public async unblockIP(ip: string): Promise<void> {
    this.blockedIPs.delete(ip);
    this.failedAttempts.delete(ip);
  }

  public async getBlockedIPs(): Promise<Array<{ ip: string; reason: string; blockedAt: Date; blockedUntil: Date }>> {
    const now = new Date();
    const blocked: Array<{ ip: string; reason: string; blockedAt: Date; blockedUntil: Date }> = [];

    for (const [ip, info] of this.blockedIPs.entries()) {
      if (now <= info.blockedUntil) {
        blocked.push({
          ip,
          reason: info.reason,
          blockedAt: info.blockedAt,
          blockedUntil: info.blockedUntil
        });
      } else {
        // Clean up expired blocks
        this.blockedIPs.delete(ip);
      }
    }

    return blocked;
  }

  // Cleanup expired entries periodically
  public cleanup(): void {
    const now = new Date();

    // Clean up expired blocks
    for (const [ip, info] of this.blockedIPs.entries()) {
      if (now > info.blockedUntil) {
        this.blockedIPs.delete(ip);
      }
    }

    // Clean up old failed attempts
    for (const [ip, attempts] of this.failedAttempts.entries()) {
      const timeSinceFirst = now.getTime() - attempts.firstAttempt.getTime();
      if (timeSinceFirst > SECURITY_CONFIG.ipBlocking.blockDuration * 2) {
        this.failedAttempts.delete(ip);
      }
    }
  }
}

// Singleton store instance
const ipBlockingStore = new IPBlockingStore();

// Cleanup expired entries every 10 minutes
setInterval(() => {
  ipBlockingStore.cleanup();
}, 10 * 60 * 1000);

class IPBlockingService {
  public async checkIPStatus(ip: string): Promise<{ blocked: boolean; reason?: string; blockedUntil?: Date }> {
    // Check whitelist first
    if (SECURITY_CONFIG.ddos.whitelist.includes(ip)) {
      return { blocked: false };
    }

    return await ipBlockingStore.isIPBlocked(ip);
  }

  public async blockIP(ip: string, reason: string, duration?: number): Promise<void> {
    // Don't block whitelisted IPs
    if (SECURITY_CONFIG.ddos.whitelist.includes(ip)) {
      console.log(`Attempted to block whitelisted IP: ${ip}`);
      return;
    }

    await ipBlockingStore.blockIP(ip, reason, duration);
  }

  public async recordFailedAttempt(ip: string): Promise<void> {
    const failedAttempts = await ipBlockingStore.recordFailedAttempt(ip);
    
    if (failedAttempts >= SECURITY_CONFIG.ipBlocking.maxFailedAttempts) {
      await this.blockIP(ip, `Too many failed attempts (${failedAttempts})`);
    }
  }

  public async unblockIP(ip: string): Promise<void> {
    await ipBlockingStore.unblockIP(ip);
  }

  public async getBlockedIPs(): Promise<Array<{ ip: string; reason: string; blockedAt: Date; blockedUntil: Date }>> {
    return await ipBlockingStore.getBlockedIPs();
  }
}

// Singleton service instance
const ipBlockingService = new IPBlockingService();

interface IPBlockingOptions {
  enableIPBlocking?: boolean;
  autoBlock?: boolean;
  customBlockReasons?: Record<number, string>;
  onIPBlocked?: (ip: string, reason: string) => void;
}

const ipBlockingMiddleware = (options: IPBlockingOptions = {}) => {
  const {
    enableIPBlocking = true,
    autoBlock = true,
    customBlockReasons = {},
    onIPBlocked
  } = options;

  return async (req: IPBlockingRequest, res: Response, next: NextFunction) => {
    try {
      // Skip if IP blocking is disabled
      if (!enableIPBlocking) {
        return next();
      }

      const ip = req.ip || req.connection.remoteAddress || 'unknown';
      
      // Check if IP is blocked
      const ipStatus = await ipBlockingService.checkIPStatus(ip);
      
      if (ipStatus.blocked) {
        // Add IP info to request
        req.ipInfo = {
          blocked: true,
          reason: ipStatus.reason,
          blockedUntil: ipStatus.blockedUntil
        };

        const retryAfter = ipStatus.blockedUntil 
          ? Math.ceil((ipStatus.blockedUntil.getTime() - Date.now()) / 1000)
          : 3600; // Default 1 hour

        res.setHeader('Retry-After', retryAfter);
        
        return res.status(403).json({
          success: false,
          error: {
            code: SecurityErrorCodes.AUTHORIZATION_DENIED,
            message: 'Access denied. IP address is blocked.',
            timestamp: Date.now(),
            retryAfter
          }
        });
      }

      // Add IP info to request
      req.ipInfo = { blocked: false };

      // Monitor response to detect failed attempts
      if (autoBlock) {
        const originalSend = res.send.bind(res);
        res.send = function(data: any) {
          const statusCode = res.statusCode;
          
          // Record failed attempts for certain status codes
          if (shouldRecordFailedAttempt(statusCode, req.path)) {
            ipBlockingService.recordFailedAttempt(ip).catch(error => {
              console.error('Failed to record failed attempt:', error);
            });
          }

          return originalSend(data);
        };
      }

      next();
    } catch (error) {
      console.error('IP blocking middleware error:', error);
      // Don't fail the request if IP blocking fails
      next();
    }
  };
};

// Helper function to determine if a failed attempt should be recorded
function shouldRecordFailedAttempt(statusCode: number, path: string): boolean {
  // Record failed authentication attempts
  if (path.includes('/auth/') && (statusCode === 401 || statusCode === 403)) {
    return true;
  }

  // Record suspicious activity
  if (statusCode === 429) { // Rate limit exceeded
    return true;
  }

  // Record malicious requests
  if (statusCode === 400 && path.includes('/upload')) {
    return true;
  }

  return false;
}

// Specialized IP blocking middleware for different purposes
export const authIPBlocking = ipBlockingMiddleware({
  autoBlock: true,
  customBlockReasons: {
    401: 'Failed authentication attempts',
    403: 'Unauthorized access attempts'
  }
});

export const uploadIPBlocking = ipBlockingMiddleware({
  autoBlock: true,
  customBlockReasons: {
    400: 'Malicious file upload attempts',
    413: 'File size limit exceeded'
  }
});

export const apiIPBlocking = ipBlockingMiddleware({
  autoBlock: true,
  customBlockReasons: {
    429: 'Rate limit exceeded',
    400: 'Malformed requests'
  }
});

export default ipBlockingMiddleware;
export { ipBlockingService };