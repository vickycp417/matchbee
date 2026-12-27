import { BlockedIP } from '../../../models/security/BlockedIP';
import NodeCache from 'node-cache';

// IP management interfaces
export interface IPBlockRequest {
  ip: string;
  reason: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  durationMs?: number;
  metadata?: Record<string, any>;
}

export interface IPWhitelistRequest {
  ip: string;
  reason: string;
  permanent?: boolean;
  expiresAt?: Date;
}

export interface IPAnalytics {
  totalBlocked: number;
  activeBlocks: number;
  expiredBlocks: number;
  blocksByReason: Record<string, number>;
  blocksBySeverity: Record<string, number>;
  recentBlocks: any[];
  topBlockedIPs: { ip: string; count: number }[];
}

export interface BulkIPOperation {
  ips: string[];
  action: 'block' | 'unblock' | 'whitelist' | 'remove_whitelist';
  reason: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  durationMs?: number;
}

export class IPManagementService {
  private cache: NodeCache;
  private whitelistedIPs: Set<string>;
  private defaultBlockDuration = 30 * 60 * 1000; // 30 minutes

  constructor() {
    this.cache = new NodeCache({ stdTTL: 300, checkperiod: 60 });
    this.whitelistedIPs = new Set([
      '127.0.0.1',
      '::1',
      'localhost'
    ]);
    this.loadWhitelistedIPs();
  }

  private async loadWhitelistedIPs(): Promise<void> {
    try {
      // Load whitelisted IPs from database or configuration
      // This could be extended to load from a WhitelistedIP model
      const defaultWhitelist = [
        '127.0.0.1',
        '::1',
        'localhost',
        // Add your server IPs, load balancer IPs, etc.
      ];

      defaultWhitelist.forEach(ip => this.whitelistedIPs.add(ip));
    } catch (error) {
      console.error('Error loading whitelisted IPs:', error);
    }
  }

  async blockIP(request: IPBlockRequest): Promise<boolean> {
    try {
      // Check if IP is whitelisted
      if (this.isWhitelisted(request.ip)) {
        console.warn(`Attempted to block whitelisted IP: ${request.ip}`);
        return false;
      }

      const durationMs = request.durationMs || this.getDefaultDurationBySeverity(request.severity);
      const expiresAt = new Date(Date.now() + durationMs);

      const blockedIP = await BlockedIP.findOneAndUpdate(
        { ip: request.ip },
        {
          ip: request.ip,
          reason: request.reason,
          severity: request.severity,
          blockedAt: new Date(),
          expiresAt,
          isActive: true,
          metadata: {
            ...request.metadata,
            blockedBy: 'IPManagementService',
            originalDurationMs: durationMs
          }
        },
        { upsert: true, new: true }
      );

      // Clear cache
      this.cache.del(`ip_status_${request.ip}`);

      console.log(`Blocked IP ${request.ip} (${request.severity}) for ${request.reason} until ${expiresAt}`);
      return true;
    } catch (error) {
      console.error('Error blocking IP:', error);
      return false;
    }
  }

  async unblockIP(ip: string, reason?: string): Promise<boolean> {
    try {
      const result = await BlockedIP.findOneAndUpdate(
        { ip, isActive: true },
        {
          isActive: false,
          unblockedAt: new Date(),
          unblockReason: reason || 'Manual unblock'
        },
        { new: true }
      );

      if (result) {
        // Clear cache
        this.cache.del(`ip_status_${ip}`);
        console.log(`Unblocked IP ${ip}: ${reason || 'Manual unblock'}`);
        return true;
      }

      return false;
    } catch (error) {
      console.error('Error unblocking IP:', error);
      return false;
    }
  }

  async isIPBlocked(ip: string): Promise<boolean> {
    // Check cache first
    const cacheKey = `ip_status_${ip}`;
    const cached = this.cache.get<boolean>(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    try {
      const blocked = await BlockedIP.findOne({
        ip,
        isActive: true,
        expiresAt: { $gt: new Date() }
      });

      const isBlocked = !!blocked;
      this.cache.set(cacheKey, isBlocked, 60); // Cache for 1 minute
      return isBlocked;
    } catch (error) {
      console.error('Error checking IP block status:', error);
      return false;
    }
  }

  async getIPStatus(ip: string): Promise<any> {
    try {
      const blocked = await BlockedIP.findOne({ ip, isActive: true });
      const isWhitelisted = this.isWhitelisted(ip);

      return {
        ip,
        blocked: !!blocked,
        whitelisted: isWhitelisted,
        blockInfo: blocked ? {
          reason: blocked.reason,
          severity: blocked.severity,
          blockedAt: blocked.blockedAt,
          expiresAt: blocked.expiresAt,
          remainingMs: blocked.expiresAt.getTime() - Date.now()
        } : null
      };
    } catch (error) {
      console.error('Error getting IP status:', error);
      return {
        ip,
        blocked: false,
        whitelisted: this.isWhitelisted(ip),
        blockInfo: null,
        error: 'Failed to fetch status'
      };
    }
  }

  async bulkIPOperation(operation: BulkIPOperation): Promise<{ success: number; failed: number; errors: string[] }> {
    const results = { success: 0, failed: 0, errors: [] as string[] };

    for (const ip of operation.ips) {
      try {
        let success = false;

        switch (operation.action) {
          case 'block':
            success = await this.blockIP({
              ip,
              reason: operation.reason,
              severity: operation.severity || 'medium',
              durationMs: operation.durationMs
            });
            break;

          case 'unblock':
            success = await this.unblockIP(ip, operation.reason);
            break;

          case 'whitelist':
            success = await this.whitelistIP({
              ip,
              reason: operation.reason
            });
            break;

          case 'remove_whitelist':
            success = await this.removeFromWhitelist(ip);
            break;

          default:
            results.errors.push(`Unknown action: ${operation.action} for IP ${ip}`);
            results.failed++;
            continue;
        }

        if (success) {
          results.success++;
        } else {
          results.failed++;
          results.errors.push(`Failed to ${operation.action} IP ${ip}`);
        }
      } catch (error) {
        results.failed++;
        results.errors.push(`Error processing IP ${ip}: ${error}`);
      }
    }

    return results;
  }

  async whitelistIP(request: IPWhitelistRequest): Promise<boolean> {
    try {
      this.whitelistedIPs.add(request.ip);
      
      // If IP is currently blocked, unblock it
      await this.unblockIP(request.ip, `Whitelisted: ${request.reason}`);

      console.log(`Whitelisted IP ${request.ip}: ${request.reason}`);
      return true;
    } catch (error) {
      console.error('Error whitelisting IP:', error);
      return false;
    }
  }

  async removeFromWhitelist(ip: string): Promise<boolean> {
    try {
      const removed = this.whitelistedIPs.delete(ip);
      if (removed) {
        console.log(`Removed IP ${ip} from whitelist`);
      }
      return removed;
    } catch (error) {
      console.error('Error removing IP from whitelist:', error);
      return false;
    }
  }

  isWhitelisted(ip: string): boolean {
    return this.whitelistedIPs.has(ip);
  }

  async getBlockedIPs(limit: number = 100, offset: number = 0): Promise<any[]> {
    try {
      return await BlockedIP.find({
        isActive: true,
        expiresAt: { $gt: new Date() }
      })
      .sort({ blockedAt: -1 })
      .limit(limit)
      .skip(offset)
      .lean();
    } catch (error) {
      console.error('Error fetching blocked IPs:', error);
      return [];
    }
  }

  async getIPAnalytics(): Promise<IPAnalytics> {
    try {
      const [totalBlocked, activeBlocks, expiredBlocks] = await Promise.all([
        BlockedIP.countDocuments({}),
        BlockedIP.countDocuments({ isActive: true, expiresAt: { $gt: new Date() } }),
        BlockedIP.countDocuments({ isActive: false })
      ]);

      // Get blocks by reason
      const reasonAggregation = await BlockedIP.aggregate([
        { $group: { _id: '$reason', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);

      const blocksByReason: Record<string, number> = {};
      reasonAggregation.forEach(item => {
        blocksByReason[item._id] = item.count;
      });

      // Get blocks by severity
      const severityAggregation = await BlockedIP.aggregate([
        { $group: { _id: '$severity', count: { $sum: 1 } } }
      ]);

      const blocksBySeverity: Record<string, number> = {};
      severityAggregation.forEach(item => {
        blocksBySeverity[item._id] = item.count;
      });

      // Get recent blocks
      const recentBlocks = await BlockedIP.find({})
        .sort({ blockedAt: -1 })
        .limit(20)
        .lean();

      // Get top blocked IPs
      const topBlockedAggregation = await BlockedIP.aggregate([
        { $group: { _id: '$ip', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);

      const topBlockedIPs = topBlockedAggregation.map(item => ({
        ip: item._id,
        count: item.count
      }));

      return {
        totalBlocked,
        activeBlocks,
        expiredBlocks,
        blocksByReason,
        blocksBySeverity,
        recentBlocks,
        topBlockedIPs
      };
    } catch (error) {
      console.error('Error getting IP analytics:', error);
      return {
        totalBlocked: 0,
        activeBlocks: 0,
        expiredBlocks: 0,
        blocksByReason: {},
        blocksBySeverity: {},
        recentBlocks: [],
        topBlockedIPs: []
      };
    }
  }

  async cleanupExpiredBlocks(): Promise<number> {
    try {
      const result = await BlockedIP.updateMany(
        {
          isActive: true,
          expiresAt: { $lt: new Date() }
        },
        {
          isActive: false,
          unblockedAt: new Date(),
          unblockReason: 'Automatic expiry'
        }
      );

      // Clear cache for expired blocks
      this.cache.flushAll();

      console.log(`Cleaned up ${result.modifiedCount} expired IP blocks`);
      return result.modifiedCount;
    } catch (error) {
      console.error('Error cleaning up expired blocks:', error);
      return 0;
    }
  }

  async extendBlock(ip: string, additionalMs: number): Promise<boolean> {
    try {
      const result = await BlockedIP.findOneAndUpdate(
        { ip, isActive: true },
        {
          $inc: { 'metadata.extensionCount': 1 },
          expiresAt: new Date(Date.now() + additionalMs)
        },
        { new: true }
      );

      if (result) {
        this.cache.del(`ip_status_${ip}`);
        console.log(`Extended block for IP ${ip} by ${additionalMs}ms`);
        return true;
      }

      return false;
    } catch (error) {
      console.error('Error extending IP block:', error);
      return false;
    }
  }

  private getDefaultDurationBySeverity(severity: string): number {
    const durations = {
      low: 15 * 60 * 1000,      // 15 minutes
      medium: 30 * 60 * 1000,   // 30 minutes
      high: 2 * 60 * 60 * 1000, // 2 hours
      critical: 24 * 60 * 60 * 1000 // 24 hours
    };

    return durations[severity as keyof typeof durations] || this.defaultBlockDuration;
  }

  getWhitelistedIPs(): string[] {
    return Array.from(this.whitelistedIPs);
  }

  async searchBlocks(query: {
    ip?: string;
    reason?: string;
    severity?: string;
    isActive?: boolean;
    dateFrom?: Date;
    dateTo?: Date;
  }): Promise<any[]> {
    try {
      const filter: any = {};

      if (query.ip) {
        filter.ip = new RegExp(query.ip, 'i');
      }

      if (query.reason) {
        filter.reason = new RegExp(query.reason, 'i');
      }

      if (query.severity) {
        filter.severity = query.severity;
      }

      if (query.isActive !== undefined) {
        filter.isActive = query.isActive;
      }

      if (query.dateFrom || query.dateTo) {
        filter.blockedAt = {};
        if (query.dateFrom) {
          filter.blockedAt.$gte = query.dateFrom;
        }
        if (query.dateTo) {
          filter.blockedAt.$lte = query.dateTo;
        }
      }

      return await BlockedIP.find(filter)
        .sort({ blockedAt: -1 })
        .limit(100)
        .lean();
    } catch (error) {
      console.error('Error searching blocks:', error);
      return [];
    }
  }
}

export default IPManagementService;