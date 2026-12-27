import crypto from 'crypto';
import { logger } from '../../../utils/logger';

export interface ApiKey {
  keyId: string;
  name: string;
  hashedKey: string;
  permissions: string[];
  userId?: string;
  clientId?: string;
  createdAt: Date;
  expiresAt?: Date;
  lastUsedAt?: Date;
  status: 'active' | 'suspended' | 'expired' | 'revoked';
  rateLimit?: {
    requestsPerMinute: number;
    requestsPerHour: number;
    requestsPerDay: number;
  };
  allowedIPs?: string[];
  allowedOrigins?: string[];
  metadata?: Record<string, any>;
}

export interface ApiKeyUsage {
  keyId: string;
  timestamp: Date;
  endpoint: string;
  method: string;
  ipAddress: string;
  userAgent: string;
  responseStatus: number;
  responseTime: number;
}

export interface KeyRotationPolicy {
  autoRotate: boolean;
  rotationInterval: number; // in milliseconds
  warningPeriod: number; // warn before expiration
  gracePeriod: number; // keep old key active after rotation
}

export class ApiKeyManagementService {
  private apiKeys: Map<string, ApiKey> = new Map();
  private keyUsage: Map<string, ApiKeyUsage[]> = new Map();
  private rotationPolicies: Map<string, KeyRotationPolicy> = new Map();
  private rotationTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor() {
    logger.info('API Key Management Service initialized');
  }

  /**
   * Generate a new API key
   */
  async generateApiKey(options: {
    name: string;
    permissions: string[];
    userId?: string;
    clientId?: string;
    expiresIn?: number; // milliseconds
    rateLimit?: ApiKey['rateLimit'];
    allowedIPs?: string[];
    allowedOrigins?: string[];
    metadata?: Record<string, any>;
  }): Promise<{ keyId: string; apiKey: string; hashedKey: string }> {
    try {
      const keyId = crypto.randomUUID();
      const apiKey = this.generateSecureKey();
      const hashedKey = this.hashApiKey(apiKey);

      const expiresAt = options.expiresIn ? 
        new Date(Date.now() + options.expiresIn) : 
        undefined;

      const newApiKey: ApiKey = {
        keyId,
        name: options.name,
        hashedKey,
        permissions: options.permissions,
        userId: options.userId,
        clientId: options.clientId,
        createdAt: new Date(),
        expiresAt,
        status: 'active',
        rateLimit: options.rateLimit || {
          requestsPerMinute: 100,
          requestsPerHour: 1000,
          requestsPerDay: 10000
        },
        allowedIPs: options.allowedIPs,
        allowedOrigins: options.allowedOrigins,
        metadata: options.metadata
      };

      this.apiKeys.set(keyId, newApiKey);
      this.keyUsage.set(keyId, []);

      // Set up auto-expiration if specified
      if (expiresAt) {
        setTimeout(() => {
          this.expireApiKey(keyId);
        }, options.expiresIn!);
      }

      logger.info('API key generated', {
        keyId,
        name: options.name,
        permissions: options.permissions,
        expiresAt: expiresAt?.toISOString()
      });

      return { keyId, apiKey, hashedKey };

    } catch (error) {
      logger.error('Failed to generate API key', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Validate API key and return key info
   */
  async validateApiKey(apiKey: string, context?: {
    ipAddress?: string;
    origin?: string;
    endpoint?: string;
    method?: string;
  }): Promise<ApiKey | null> {
    try {
      const hashedKey = this.hashApiKey(apiKey);
      
      // Find matching API key
      let matchingKey: ApiKey | null = null;
      for (const key of this.apiKeys.values()) {
        if (key.hashedKey === hashedKey) {
          matchingKey = key;
          break;
        }
      }

      if (!matchingKey) {
        logger.warn('Invalid API key used', {
          hashedKey: hashedKey.substring(0, 16) + '...',
          ipAddress: context?.ipAddress
        });
        return null;
      }

      // Check key status
      if (matchingKey.status !== 'active') {
        logger.warn('Inactive API key used', {
          keyId: matchingKey.keyId,
          status: matchingKey.status,
          ipAddress: context?.ipAddress
        });
        return null;
      }

      // Check expiration
      if (matchingKey.expiresAt && matchingKey.expiresAt < new Date()) {
        logger.warn('Expired API key used', {
          keyId: matchingKey.keyId,
          expiresAt: matchingKey.expiresAt.toISOString(),
          ipAddress: context?.ipAddress
        });
        
        // Auto-expire the key
        this.expireApiKey(matchingKey.keyId);
        return null;
      }

      // Check IP restrictions
      if (matchingKey.allowedIPs && context?.ipAddress) {
        if (!matchingKey.allowedIPs.includes(context.ipAddress)) {
          logger.warn('API key used from unauthorized IP', {
            keyId: matchingKey.keyId,
            ipAddress: context.ipAddress,
            allowedIPs: matchingKey.allowedIPs
          });
          return null;
        }
      }

      // Check origin restrictions
      if (matchingKey.allowedOrigins && context?.origin) {
        if (!matchingKey.allowedOrigins.includes(context.origin)) {
          logger.warn('API key used from unauthorized origin', {
            keyId: matchingKey.keyId,
            origin: context.origin,
            allowedOrigins: matchingKey.allowedOrigins
          });
          return null;
        }
      }

      // Check rate limits
      if (!(await this.checkRateLimit(matchingKey.keyId, matchingKey.rateLimit))) {
        logger.warn('API key rate limit exceeded', {
          keyId: matchingKey.keyId,
          rateLimit: matchingKey.rateLimit
        });
        return null;
      }

      // Update last used timestamp
      matchingKey.lastUsedAt = new Date();

      // Record usage
      if (context) {
        this.recordKeyUsage(matchingKey.keyId, {
          keyId: matchingKey.keyId,
          timestamp: new Date(),
          endpoint: context.endpoint || '',
          method: context.method || '',
          ipAddress: context.ipAddress || '',
          userAgent: '',
          responseStatus: 0,
          responseTime: 0
        });
      }

      logger.debug('API key validated successfully', {
        keyId: matchingKey.keyId,
        name: matchingKey.name
      });

      return matchingKey;

    } catch (error) {
      logger.error('API key validation failed', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return null;
    }
  }

  /**
   * Revoke an API key
   */
  async revokeApiKey(keyId: string, reason?: string): Promise<boolean> {
    try {
      const apiKey = this.apiKeys.get(keyId);
      if (!apiKey) {
        return false;
      }

      apiKey.status = 'revoked';
      if (reason) {
        apiKey.metadata = { ...apiKey.metadata, revocationReason: reason };
      }

      // Clear any rotation timers
      const timer = this.rotationTimers.get(keyId);
      if (timer) {
        clearTimeout(timer);
        this.rotationTimers.delete(keyId);
      }

      logger.info('API key revoked', {
        keyId,
        name: apiKey.name,
        reason
      });

      return true;

    } catch (error) {
      logger.error('Failed to revoke API key', {
        keyId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Rotate an API key
   */
  async rotateApiKey(keyId: string): Promise<{ newKeyId: string; newApiKey: string } | null> {
    try {
      const oldKey = this.apiKeys.get(keyId);
      if (!oldKey) {
        return null;
      }

      // Generate new key with same properties
      const { keyId: newKeyId, apiKey: newApiKey } = await this.generateApiKey({
        name: oldKey.name,
        permissions: oldKey.permissions,
        userId: oldKey.userId,
        clientId: oldKey.clientId,
        rateLimit: oldKey.rateLimit,
        allowedIPs: oldKey.allowedIPs,
        allowedOrigins: oldKey.allowedOrigins,
        metadata: { ...oldKey.metadata, rotatedFrom: keyId }
      });

      // Mark old key as expired after grace period
      const rotationPolicy = this.rotationPolicies.get(keyId);
      const gracePeriod = rotationPolicy?.gracePeriod || 24 * 60 * 60 * 1000; // 24 hours default

      setTimeout(() => {
        this.expireApiKey(keyId);
      }, gracePeriod);

      logger.info('API key rotated', {
        oldKeyId: keyId,
        newKeyId,
        gracePeriod
      });

      return { newKeyId, newApiKey };

    } catch (error) {
      logger.error('Failed to rotate API key', {
        keyId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return null;
    }
  }

  /**
   * Set up automatic key rotation
   */
  async setupKeyRotation(keyId: string, policy: KeyRotationPolicy): Promise<boolean> {
    try {
      const apiKey = this.apiKeys.get(keyId);
      if (!apiKey) {
        return false;
      }

      this.rotationPolicies.set(keyId, policy);

      if (policy.autoRotate) {
        // Clear existing timer
        const existingTimer = this.rotationTimers.get(keyId);
        if (existingTimer) {
          clearTimeout(existingTimer);
        }

        // Set up new rotation timer
        const timer = setTimeout(async () => {
          await this.rotateApiKey(keyId);
        }, policy.rotationInterval);

        this.rotationTimers.set(keyId, timer);

        logger.info('Automatic key rotation configured', {
          keyId,
          rotationInterval: policy.rotationInterval,
          warningPeriod: policy.warningPeriod
        });
      }

      return true;

    } catch (error) {
      logger.error('Failed to setup key rotation', {
        keyId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Get API key information (without sensitive data)
   */
  getApiKeyInfo(keyId: string): Omit<ApiKey, 'hashedKey'> | null {
    const apiKey = this.apiKeys.get(keyId);
    if (!apiKey) {
      return null;
    }

    const { hashedKey, ...keyInfo } = apiKey;
    return keyInfo;
  }

  /**
   * List all API keys for a user
   */
  getUserApiKeys(userId: string): Array<Omit<ApiKey, 'hashedKey'>> {
    const userKeys: Array<Omit<ApiKey, 'hashedKey'>> = [];
    
    for (const apiKey of this.apiKeys.values()) {
      if (apiKey.userId === userId) {
        const { hashedKey, ...keyInfo } = apiKey;
        userKeys.push(keyInfo);
      }
    }

    return userKeys.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * Get API key usage statistics
   */
  getKeyUsageStats(keyId: string, timeRange?: { from: Date; to: Date }): {
    totalRequests: number;
    requestsByEndpoint: Record<string, number>;
    requestsByMethod: Record<string, number>;
    averageResponseTime: number;
    errorRate: number;
  } {
    const usage = this.keyUsage.get(keyId) || [];
    
    let filteredUsage = usage;
    if (timeRange) {
      filteredUsage = usage.filter(u => 
        u.timestamp >= timeRange.from && u.timestamp <= timeRange.to
      );
    }

    const stats = {
      totalRequests: filteredUsage.length,
      requestsByEndpoint: {} as Record<string, number>,
      requestsByMethod: {} as Record<string, number>,
      averageResponseTime: 0,
      errorRate: 0
    };

    if (filteredUsage.length === 0) {
      return stats;
    }

    let totalResponseTime = 0;
    let errorCount = 0;

    for (const record of filteredUsage) {
      // Count by endpoint
      stats.requestsByEndpoint[record.endpoint] = 
        (stats.requestsByEndpoint[record.endpoint] || 0) + 1;

      // Count by method
      stats.requestsByMethod[record.method] = 
        (stats.requestsByMethod[record.method] || 0) + 1;

      // Sum response times
      totalResponseTime += record.responseTime;

      // Count errors (4xx and 5xx status codes)
      if (record.responseStatus >= 400) {
        errorCount++;
      }
    }

    stats.averageResponseTime = totalResponseTime / filteredUsage.length;
    stats.errorRate = errorCount / filteredUsage.length;

    return stats;
  }

  /**
   * Clean up expired keys and old usage data
   */
  async cleanup(retentionDays: number = 90): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    let expiredKeysCount = 0;
    let cleanedUsageCount = 0;

    // Clean up expired keys
    for (const [keyId, apiKey] of this.apiKeys.entries()) {
      if (apiKey.status === 'expired' && apiKey.expiresAt && apiKey.expiresAt < cutoffDate) {
        this.apiKeys.delete(keyId);
        this.keyUsage.delete(keyId);
        this.rotationPolicies.delete(keyId);
        
        const timer = this.rotationTimers.get(keyId);
        if (timer) {
          clearTimeout(timer);
          this.rotationTimers.delete(keyId);
        }
        
        expiredKeysCount++;
      }
    }

    // Clean up old usage data
    for (const [keyId, usage] of this.keyUsage.entries()) {
      const filteredUsage = usage.filter(u => u.timestamp >= cutoffDate);
      const removedCount = usage.length - filteredUsage.length;
      
      if (removedCount > 0) {
        this.keyUsage.set(keyId, filteredUsage);
        cleanedUsageCount += removedCount;
      }
    }

    logger.info('API key cleanup completed', {
      expiredKeysRemoved: expiredKeysCount,
      usageRecordsRemoved: cleanedUsageCount,
      retentionDays
    });
  }

  /**
   * Generate secure API key
   */
  private generateSecureKey(): string {
    const prefix = 'ak_'; // API key prefix
    const randomBytes = crypto.randomBytes(32);
    const key = randomBytes.toString('base64url');
    return prefix + key;
  }

  /**
   * Hash API key for secure storage
   */
  private hashApiKey(apiKey: string): string {
    return crypto.createHash('sha256').update(apiKey).digest('hex');
  }

  /**
   * Check rate limits for API key
   */
  private async checkRateLimit(keyId: string, rateLimit?: ApiKey['rateLimit']): Promise<boolean> {
    if (!rateLimit) {
      return true;
    }

    const usage = this.keyUsage.get(keyId) || [];
    const now = new Date();

    // Check requests per minute
    const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);
    const requestsLastMinute = usage.filter(u => u.timestamp >= oneMinuteAgo).length;
    if (requestsLastMinute >= rateLimit.requestsPerMinute) {
      return false;
    }

    // Check requests per hour
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const requestsLastHour = usage.filter(u => u.timestamp >= oneHourAgo).length;
    if (requestsLastHour >= rateLimit.requestsPerHour) {
      return false;
    }

    // Check requests per day
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const requestsLastDay = usage.filter(u => u.timestamp >= oneDayAgo).length;
    if (requestsLastDay >= rateLimit.requestsPerDay) {
      return false;
    }

    return true;
  }

  /**
   * Record API key usage
   */
  private recordKeyUsage(keyId: string, usage: ApiKeyUsage): void {
    const keyUsage = this.keyUsage.get(keyId) || [];
    keyUsage.push(usage);
    
    // Keep only recent usage (last 1000 records per key)
    if (keyUsage.length > 1000) {
      keyUsage.splice(0, keyUsage.length - 1000);
    }
    
    this.keyUsage.set(keyId, keyUsage);
  }

  /**
   * Expire an API key
   */
  private expireApiKey(keyId: string): void {
    const apiKey = this.apiKeys.get(keyId);
    if (apiKey) {
      apiKey.status = 'expired';
      
      logger.info('API key expired', {
        keyId,
        name: apiKey.name
      });
    }
  }
}

// Create singleton instance
export const apiKeyManagementService = new ApiKeyManagementService();