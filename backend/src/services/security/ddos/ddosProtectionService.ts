import mongoose from 'mongoose';
import NodeCache from 'node-cache';
import { BlockedIP } from '../../../models/security/BlockedIP';

// DDoS detection configuration
export interface DDoSConfig {
  requestThreshold: number;        // Requests per minute to trigger detection
  timeWindowMs: number;           // Time window for request counting
  blockDurationMs: number;        // How long to block suspicious IPs
  emergencyThreshold: number;     // Threshold to activate emergency mode
  emergencyDurationMs: number;    // How long emergency mode lasts
  whitelistedIPs: string[];      // IPs that are never blocked
  suspiciousPatterns: RegExp[];   // Patterns that indicate attacks
}

// DDoS detection result
export interface DDoSDetectionResult {
  isAttack: boolean;
  riskScore: number;
  reason: string;
  recommendedAction: 'allow' | 'throttle' | 'block' | 'emergency';
  metadata?: Record<string, any>;
}

// IP reputation data
export interface IPReputation {
  ip: string;
  riskScore: number;
  requestCount: number;
  lastSeen: Date;
  blocked: boolean;
  blockReason?: string;
  blockUntil?: Date;
  country?: string;
  asn?: string;
  userAgent?: string;
  patterns: string[];
}

// Emergency protection mode
export interface EmergencyMode {
  active: boolean;
  activatedAt: Date;
  reason: string;
  level: 'low' | 'medium' | 'high' | 'critical';
  restrictions: {
    maxRequestsPerMinute: number;
    blockNewIPs: boolean;
    requireCaptcha: boolean;
    blockFileUploads: boolean;
  };
}

export class DDoSProtectionService {
  private cache: NodeCache;
  private config: DDoSConfig;
  private emergencyMode: EmergencyMode | null = null;
  private ipReputationCache: Map<string, IPReputation>;

  constructor(config?: Partial<DDoSConfig>) {
    this.cache = new NodeCache({ stdTTL: 300, checkperiod: 60 });
    this.ipReputationCache = new Map();
    
    this.config = {
      requestThreshold: 100,           // 100 requests per minute
      timeWindowMs: 60 * 1000,        // 1 minute
      blockDurationMs: 30 * 60 * 1000, // 30 minutes
      emergencyThreshold: 1000,        // 1000 requests per minute
      emergencyDurationMs: 60 * 60 * 1000, // 1 hour
      whitelistedIPs: [
        '127.0.0.1',
        '::1',
        '10.0.0.0/8',
        '172.16.0.0/12',
        '192.168.0.0/16'
      ],
      suspiciousPatterns: [
        /bot|crawler|spider/i,
        /curl|wget|python|java/i,
        /sqlmap|nikto|nmap/i,
        /\.\./,  // Directory traversal
        /<script/i,  // XSS attempts
        /union.*select/i  // SQL injection
      ],
      ...config
    };
  }

  async analyzeRequest(
    ip: string, 
    userAgent: string, 
    path: string, 
    method: string
  ): Promise<DDoSDetectionResult> {
    try {
      // Check if IP is whitelisted
      if (this.isWhitelisted(ip)) {
        return {
          isAttack: false,
          riskScore: 0,
          reason: 'Whitelisted IP',
          recommendedAction: 'allow'
        };
      }

      // Check if IP is already blocked
      const blocked = await this.isIPBlocked(ip);
      if (blocked) {
        return {
          isAttack: true,
          riskScore: 100,
          reason: 'IP is blocked',
          recommendedAction: 'block'
        };
      }

      // Get or create IP reputation
      let reputation = await this.getIPReputation(ip);
      if (!reputation) {
        reputation = await this.createIPReputation(ip, userAgent);
      }

      // Update request count
      reputation.requestCount++;
      reputation.lastSeen = new Date();
      reputation.userAgent = userAgent;

      // Analyze patterns
      const patternRisk = this.analyzePatterns(userAgent, path);
      const frequencyRisk = this.analyzeFrequency(reputation);
      const behaviorRisk = this.analyzeBehavior(reputation, method, path);

      // Calculate overall risk score
      const riskScore = Math.min(100, patternRisk + frequencyRisk + behaviorRisk);
      reputation.riskScore = riskScore;

      // Update cache
      this.ipReputationCache.set(ip, reputation);

      // Determine action based on risk score and emergency mode
      let recommendedAction: 'allow' | 'throttle' | 'block' | 'emergency' = 'allow';
      let reason = 'Normal traffic';

      if (this.emergencyMode?.active) {
        if (riskScore > 30) {
          recommendedAction = 'block';
          reason = 'Emergency mode: High risk IP';
        } else if (reputation.requestCount > this.emergencyMode.restrictions.maxRequestsPerMinute) {
          recommendedAction = 'throttle';
          reason = 'Emergency mode: Rate limit exceeded';
        }
      } else {
        if (riskScore >= 80) {
          recommendedAction = 'block';
          reason = 'High risk score detected';
        } else if (riskScore >= 60) {
          recommendedAction = 'throttle';
          reason = 'Moderate risk score detected';
        } else if (reputation.requestCount > this.config.requestThreshold) {
          recommendedAction = 'throttle';
          reason = 'Request threshold exceeded';
        }
      }

      // Check for emergency mode activation
      if (reputation.requestCount > this.config.emergencyThreshold) {
        await this.activateEmergencyMode('critical', `High request volume from ${ip}`);
        recommendedAction = 'emergency';
        reason = 'Emergency mode activated';
      }

      return {
        isAttack: recommendedAction !== 'allow',
        riskScore,
        reason,
        recommendedAction,
        metadata: {
          requestCount: reputation.requestCount,
          patternRisk,
          frequencyRisk,
          behaviorRisk,
          emergencyMode: this.emergencyMode?.active || false
        }
      };
    } catch (error) {
      console.error('DDoS analysis error:', error);
      // Fail safe - allow request but log error
      return {
        isAttack: false,
        riskScore: 0,
        reason: 'Analysis error - failing safe',
        recommendedAction: 'allow'
      };
    }
  }

  private isWhitelisted(ip: string): boolean {
    return this.config.whitelistedIPs.some(whitelistedIP => {
      if (whitelistedIP.includes('/')) {
        // CIDR notation - simplified check
        const [network, prefix] = whitelistedIP.split('/');
        return ip.startsWith(network.split('.').slice(0, parseInt(prefix) / 8).join('.'));
      }
      return ip === whitelistedIP;
    });
  }

  private analyzePatterns(userAgent: string, path: string): number {
    let risk = 0;
    
    this.config.suspiciousPatterns.forEach(pattern => {
      if (pattern.test(userAgent) || pattern.test(path)) {
        risk += 25;
      }
    });

    // Additional pattern checks
    if (!userAgent || userAgent.length < 10) risk += 20;
    if (path.includes('..') || path.includes('<script>')) risk += 30;
    if (userAgent.toLowerCase().includes('bot') && !userAgent.includes('Googlebot')) risk += 15;

    return Math.min(50, risk);
  }

  private analyzeFrequency(reputation: IPReputation): number {
    const now = Date.now();
    const timeSinceLastSeen = now - reputation.lastSeen.getTime();
    
    // If requests are coming too frequently
    if (timeSinceLastSeen < 100) { // Less than 100ms between requests
      return 30;
    }
    
    // If request count is very high
    if (reputation.requestCount > this.config.requestThreshold * 2) {
      return 40;
    }
    
    if (reputation.requestCount > this.config.requestThreshold) {
      return 20;
    }

    return 0;
  }

  private analyzeBehavior(reputation: IPReputation, method: string, path: string): number {
    let risk = 0;

    // Check for suspicious behavior patterns
    reputation.patterns.push(`${method}:${path}`);
    
    // Keep only recent patterns (last 100)
    if (reputation.patterns.length > 100) {
      reputation.patterns = reputation.patterns.slice(-100);
    }

    // Analyze patterns for suspicious behavior
    const uniquePaths = new Set(reputation.patterns.map(p => p.split(':')[1]));
    const uniqueMethods = new Set(reputation.patterns.map(p => p.split(':')[0]));

    // Too many different paths might indicate scanning
    if (uniquePaths.size > 50) risk += 20;
    
    // Unusual method distribution
    if (uniqueMethods.has('OPTIONS') && uniqueMethods.size > 3) risk += 15;
    
    // Repeated failed attempts (would need to track response codes)
    const recentPatterns = reputation.patterns.slice(-20);
    if (recentPatterns.length === 20 && new Set(recentPatterns).size < 5) {
      risk += 25; // Repetitive behavior
    }

    return Math.min(30, risk);
  }

  async getIPReputation(ip: string): Promise<IPReputation | null> {
    // Check cache first
    const cached = this.ipReputationCache.get(ip);
    if (cached) return cached;

    // Check database
    try {
      const blocked = await BlockedIP.findOne({ ip, isActive: true });
      if (blocked) {
        const reputation: IPReputation = {
          ip,
          riskScore: 100,
          requestCount: 0,
          lastSeen: new Date(),
          blocked: true,
          blockReason: blocked.reason,
          blockUntil: blocked.expiresAt,
          patterns: []
        };
        this.ipReputationCache.set(ip, reputation);
        return reputation;
      }
    } catch (error) {
      console.error('Error fetching IP reputation:', error);
    }

    return null;
  }

  async createIPReputation(ip: string, userAgent: string): Promise<IPReputation> {
    const reputation: IPReputation = {
      ip,
      riskScore: 0,
      requestCount: 0,
      lastSeen: new Date(),
      blocked: false,
      userAgent,
      patterns: []
    };

    this.ipReputationCache.set(ip, reputation);
    return reputation;
  }

  async blockIP(
    ip: string, 
    reason: string, 
    durationMs: number = this.config.blockDurationMs,
    severity: 'low' | 'medium' | 'high' | 'critical' = 'medium'
  ): Promise<void> {
    try {
      const expiresAt = new Date(Date.now() + durationMs);
      
      await BlockedIP.findOneAndUpdate(
        { ip },
        {
          ip,
          reason,
          severity,
          blockedAt: new Date(),
          expiresAt,
          isActive: true,
          metadata: {
            autoBlocked: true,
            service: 'DDoSProtectionService'
          }
        },
        { upsert: true, new: true }
      );

      // Update cache
      const reputation = this.ipReputationCache.get(ip);
      if (reputation) {
        reputation.blocked = true;
        reputation.blockReason = reason;
        reputation.blockUntil = expiresAt;
        this.ipReputationCache.set(ip, reputation);
      }

      console.log(`Blocked IP ${ip} for ${reason} until ${expiresAt}`);
    } catch (error) {
      console.error('Error blocking IP:', error);
    }
  }

  async unblockIP(ip: string): Promise<void> {
    try {
      await BlockedIP.findOneAndUpdate(
        { ip },
        { isActive: false, unblockedAt: new Date() }
      );

      // Update cache
      const reputation = this.ipReputationCache.get(ip);
      if (reputation) {
        reputation.blocked = false;
        reputation.blockReason = undefined;
        reputation.blockUntil = undefined;
        this.ipReputationCache.set(ip, reputation);
      }

      console.log(`Unblocked IP ${ip}`);
    } catch (error) {
      console.error('Error unblocking IP:', error);
    }
  }

  async isIPBlocked(ip: string): Promise<boolean> {
    // Check cache first
    const reputation = this.ipReputationCache.get(ip);
    if (reputation?.blocked && reputation.blockUntil && reputation.blockUntil > new Date()) {
      return true;
    }

    // Check database
    try {
      const blocked = await BlockedIP.findOne({
        ip,
        isActive: true,
        expiresAt: { $gt: new Date() }
      });
      return !!blocked;
    } catch (error) {
      console.error('Error checking IP block status:', error);
      return false;
    }
  }

  async activateEmergencyMode(
    level: 'low' | 'medium' | 'high' | 'critical',
    reason: string
  ): Promise<void> {
    if (this.emergencyMode?.active) {
      // Already in emergency mode, only escalate if higher level
      if (this.getLevelPriority(level) <= this.getLevelPriority(this.emergencyMode.level)) {
        return;
      }
    }

    this.emergencyMode = {
      active: true,
      activatedAt: new Date(),
      reason,
      level,
      restrictions: this.getRestrictionsForLevel(level)
    };

    console.log(`Emergency mode activated: ${level} - ${reason}`);

    // Auto-deactivate after configured duration
    setTimeout(() => {
      this.deactivateEmergencyMode();
    }, this.config.emergencyDurationMs);
  }

  deactivateEmergencyMode(): void {
    if (this.emergencyMode) {
      console.log(`Emergency mode deactivated after ${Date.now() - this.emergencyMode.activatedAt.getTime()}ms`);
      this.emergencyMode = null;
    }
  }

  private getLevelPriority(level: string): number {
    const priorities = { low: 1, medium: 2, high: 3, critical: 4 };
    return priorities[level as keyof typeof priorities] || 1;
  }

  private getRestrictionsForLevel(level: string) {
    const restrictions = {
      low: {
        maxRequestsPerMinute: 50,
        blockNewIPs: false,
        requireCaptcha: false,
        blockFileUploads: false
      },
      medium: {
        maxRequestsPerMinute: 30,
        blockNewIPs: false,
        requireCaptcha: true,
        blockFileUploads: false
      },
      high: {
        maxRequestsPerMinute: 20,
        blockNewIPs: true,
        requireCaptcha: true,
        blockFileUploads: true
      },
      critical: {
        maxRequestsPerMinute: 10,
        blockNewIPs: true,
        requireCaptcha: true,
        blockFileUploads: true
      }
    };

    return restrictions[level as keyof typeof restrictions] || restrictions.low;
  }

  getEmergencyMode(): EmergencyMode | null {
    return this.emergencyMode;
  }

  async getBlockedIPs(): Promise<any[]> {
    try {
      return await BlockedIP.find({
        isActive: true,
        expiresAt: { $gt: new Date() }
      }).sort({ blockedAt: -1 });
    } catch (error) {
      console.error('Error fetching blocked IPs:', error);
      return [];
    }
  }

  async getIPStats(ip: string): Promise<any> {
    const reputation = await this.getIPReputation(ip);
    const blocked = await BlockedIP.findOne({ ip, isActive: true });

    return {
      ip,
      reputation,
      blocked: !!blocked,
      blockInfo: blocked,
      emergencyMode: this.emergencyMode
    };
  }

  async cleanupExpiredBlocks(): Promise<void> {
    try {
      const result = await BlockedIP.updateMany(
        {
          isActive: true,
          expiresAt: { $lt: new Date() }
        },
        {
          isActive: false,
          unblockedAt: new Date()
        }
      );

      console.log(`Cleaned up ${result.modifiedCount} expired IP blocks`);

      // Clear cache for expired blocks
      for (const [ip, reputation] of this.ipReputationCache.entries()) {
        if (reputation.blocked && reputation.blockUntil && reputation.blockUntil < new Date()) {
          reputation.blocked = false;
          reputation.blockReason = undefined;
          reputation.blockUntil = undefined;
          this.ipReputationCache.set(ip, reputation);
        }
      }
    } catch (error) {
      console.error('Error cleaning up expired blocks:', error);
    }
  }

  updateConfig(newConfig: Partial<DDoSConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('DDoS protection configuration updated');
  }

  getConfig(): DDoSConfig {
    return { ...this.config };
  }
}

export default DDoSProtectionService;