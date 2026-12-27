/**
 * Database and Service Failure Recovery Handler
 * Requirements: 8.6, 8.9 - Implement retry mechanisms and in-memory caching for outages
 */

import FilterLog from '../models/FilterLog';
import UserBehavior from '../models/UserBehavior';
import TrainingData from '../models/TrainingData';
import { MessageAnalysisRequest, FilterResult } from '../interfaces/DataInterfaces';
import { ViolationData } from '../tracking/UserBehaviorTracker';

export interface UserRiskProfile {
  userId: string;
  totalConversations: number;
  totalMessages: number;
  violationHistory: any[];
  riskScore: number;
  accountStatus: string;
  lastAnalyzed: Date;
}

export interface RetryConfig {
  maxRetries: number;
  baseDelay: number; // Base delay in ms
  maxDelay: number; // Maximum delay in ms
  backoffMultiplier: number; // Exponential backoff multiplier
  jitterFactor: number; // Random jitter to prevent thundering herd
}

export interface CacheConfig {
  maxCacheSize: number;
  cacheExpiryMs: number;
  criticalDataTypes: string[];
  enablePersistentCache: boolean;
}

export interface FailureRecoveryConfig {
  retry: RetryConfig;
  cache: CacheConfig;
  healthCheck: {
    intervalMs: number;
    timeoutMs: number;
    maxFailures: number;
  };
  dataConsistency: {
    enableChecks: boolean;
    checkIntervalMs: number;
    repairMode: 'auto' | 'manual' | 'disabled';
  };
}

export interface RetryOperation {
  id: string;
  operation: string;
  data: any;
  attempts: number;
  maxAttempts: number;
  nextRetryTime: number;
  priority: 'low' | 'medium' | 'high' | 'critical';
  createdAt: Date;
}

export interface CacheEntry<T> {
  key: string;
  data: T;
  timestamp: number;
  expiresAt: number;
  priority: 'low' | 'medium' | 'high' | 'critical';
  dirty: boolean; // Needs to be synced to database
}

export interface ServiceHealth {
  database: boolean;
  cache: boolean;
  ml: boolean;
  overall: boolean;
  lastCheck: Date;
  failureCount: number;
}

export class FailureRecoveryHandler {
  private config: FailureRecoveryConfig;
  private retryQueue: Map<string, RetryOperation> = new Map();
  private inMemoryCache: Map<string, CacheEntry<any>> = new Map();
  private serviceHealth: ServiceHealth;
  private healthCheckInterval?: NodeJS.Timeout;
  private retryProcessorInterval?: NodeJS.Timeout;
  private consistencyCheckInterval?: NodeJS.Timeout;

  constructor(config?: Partial<FailureRecoveryConfig>) {
    this.config = {
      retry: {
        maxRetries: 3,
        baseDelay: 1000, // 1 second
        maxDelay: 30000, // 30 seconds
        backoffMultiplier: 2,
        jitterFactor: 0.1,
        ...config?.retry
      },
      cache: {
        maxCacheSize: 10000,
        cacheExpiryMs: 24 * 60 * 60 * 1000, // 24 hours
        criticalDataTypes: ['user_risk_profile', 'violation_data', 'filter_logs'],
        enablePersistentCache: true,
        ...config?.cache
      },
      healthCheck: {
        intervalMs: 30000, // 30 seconds
        timeoutMs: 5000, // 5 seconds
        maxFailures: 3,
        ...config?.healthCheck
      },
      dataConsistency: {
        enableChecks: true,
        checkIntervalMs: 5 * 60 * 1000, // 5 minutes
        repairMode: 'auto',
        ...config?.dataConsistency
      }
    };

    this.serviceHealth = this.initializeServiceHealth();
    this.startHealthMonitoring();
    this.startRetryProcessor();
    this.startConsistencyChecker();
  }

  /**
   * Execute database operation with retry mechanism and exponential backoff
   * Requirements: 8.6, 8.9 - Implement retry mechanisms with exponential backoff
   */
  public async executeWithRetry<T>(
    operation: () => Promise<T>,
    operationName: string,
    priority: 'low' | 'medium' | 'high' | 'critical' = 'medium',
    data?: any
  ): Promise<T> {
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= this.config.retry.maxRetries; attempt++) {
      try {
        console.log(`[FailureRecoveryHandler] Executing ${operationName}, attempt ${attempt}/${this.config.retry.maxRetries}`);
        
        const result = await operation();
        
        // Success - remove from retry queue if it was there
        const operationId = this.generateOperationId(operationName, data);
        this.retryQueue.delete(operationId);
        
        return result;
        
      } catch (error) {
        lastError = error as Error;
        console.error(`[FailureRecoveryHandler] ${operationName} failed on attempt ${attempt}:`, error);
        
        // If this is the last attempt, queue for background retry
        if (attempt === this.config.retry.maxRetries) {
          await this.queueForBackgroundRetry(operationName, data, priority);
          break;
        }
        
        // Calculate delay with exponential backoff and jitter
        const delay = this.calculateRetryDelay(attempt);
        console.log(`[FailureRecoveryHandler] Retrying ${operationName} in ${delay}ms`);
        
        await this.sleep(delay);
      }
    }
    
    // All retries failed
    throw new Error(`Operation ${operationName} failed after ${this.config.retry.maxRetries} attempts. Last error: ${lastError?.message}`);
  }

  /**
   * Store critical data in memory cache during database outages
   * Requirements: 8.6, 8.9 - Add in-memory caching for critical data during outages
   */
  public async cacheData<T>(
    key: string,
    data: T,
    priority: 'low' | 'medium' | 'high' | 'critical' = 'medium',
    expiryMs?: number
  ): Promise<void> {
    try {
      const now = Date.now();
      const expiry = expiryMs || this.config.cache.cacheExpiryMs;
      
      const cacheEntry: CacheEntry<T> = {
        key,
        data,
        timestamp: now,
        expiresAt: now + expiry,
        priority,
        dirty: true // Needs to be synced to database
      };
      
      // Check cache size and evict if necessary
      if (this.inMemoryCache.size >= this.config.cache.maxCacheSize) {
        await this.evictLeastImportantEntries();
      }
      
      this.inMemoryCache.set(key, cacheEntry);
      
      console.log(`[FailureRecoveryHandler] Cached data for key: ${key} (priority: ${priority})`);
      
      // Try to sync to database in background
      this.syncCacheEntryToDatabase(key, cacheEntry);
      
    } catch (error) {
      console.error('[FailureRecoveryHandler] Failed to cache data:', error);
      // Don't throw - caching failure shouldn't break the main flow
    }
  }

  /**
   * Retrieve data from cache
   */
  public getCachedData<T>(key: string): T | null {
    try {
      const entry = this.inMemoryCache.get(key);
      
      if (!entry) {
        return null;
      }
      
      // Check if expired
      if (Date.now() > entry.expiresAt) {
        this.inMemoryCache.delete(key);
        return null;
      }
      
      return entry.data as T;
      
    } catch (error) {
      console.error('[FailureRecoveryHandler] Failed to retrieve cached data:', error);
      return null;
    }
  }

  /**
   * Store user risk profile with fallback to cache
   */
  public async storeUserRiskProfile(userId: string, profile: UserRiskProfile): Promise<void> {
    const cacheKey = `user_risk_profile:${userId}`;
    
    try {
      // Try database first
      await this.executeWithRetry(
        async () => {
          const userBehavior = await UserBehavior.findOneAndUpdate(
            { userId },
            {
              userId,
              totalConversations: profile.totalConversations,
              totalMessages: profile.totalMessages,
              violationHistory: profile.violationHistory,
              'mlPredictions.riskScore': profile.riskScore,
              'mlPredictions.lastUpdated': new Date(),
              'accountStatus.status': profile.accountStatus,
              'cacheData.lastAnalyzed': profile.lastAnalyzed,
              'cacheData.cachedRiskScore': profile.riskScore,
              'cacheData.cacheExpiry': new Date(Date.now() + this.config.cache.cacheExpiryMs)
            },
            { upsert: true, new: true }
          );
          
          return userBehavior;
        },
        'storeUserRiskProfile',
        'high',
        { userId, profile }
      );
      
    } catch (error) {
      console.warn('[FailureRecoveryHandler] Database storage failed, using cache fallback');
      
      // Fallback to cache
      await this.cacheData(cacheKey, profile, 'critical');
    }
  }

  /**
   * Retrieve user risk profile with cache fallback
   */
  public async getUserRiskProfile(userId: string): Promise<UserRiskProfile | null> {
    const cacheKey = `user_risk_profile:${userId}`;
    
    try {
      // Try database first
      const userBehavior = await UserBehavior.findOne({ userId });
      
      if (userBehavior) {
        const profile: UserRiskProfile = {
          userId: userBehavior.userId,
          totalConversations: userBehavior.totalConversations,
          totalMessages: userBehavior.totalMessages,
          violationHistory: userBehavior.violationHistory,
          riskScore: userBehavior.mlPredictions?.riskScore || 0,
          accountStatus: userBehavior.accountStatus?.status || 'ACTIVE',
          lastAnalyzed: userBehavior.cacheData?.lastAnalyzed || new Date()
        };
        
        // Update cache with fresh data
        await this.cacheData(cacheKey, profile, 'high');
        
        return profile;
      }
      
    } catch (error) {
      console.warn('[FailureRecoveryHandler] Database retrieval failed, checking cache');
    }
    
    // Fallback to cache
    const cachedProfile = this.getCachedData<UserRiskProfile>(cacheKey);
    if (cachedProfile) {
      console.log('[FailureRecoveryHandler] Using cached user risk profile');
      return cachedProfile;
    }
    
    return null;
  }

  /**
   * Store filter log with fallback to cache
   */
  public async storeFilterLog(logData: any): Promise<void> {
    const cacheKey = `filter_log:${logData.userId}:${Date.now()}`;
    
    try {
      // Try database first
      await this.executeWithRetry(
        async () => {
          const log = new FilterLog(logData);
          return await log.save();
        },
        'storeFilterLog',
        'medium',
        logData
      );
      
    } catch (error) {
      console.warn('[FailureRecoveryHandler] Filter log storage failed, using cache fallback');
      
      // Fallback to cache
      await this.cacheData(cacheKey, logData, 'medium');
    }
  }

  /**
   * Store violation data with fallback to cache
   */
  public async storeViolationData(userId: string, violation: ViolationData): Promise<void> {
    const cacheKey = `violation:${userId}:${Date.now()}`;
    
    try {
      // Try database first
      await this.executeWithRetry(
        async () => {
          return await UserBehavior.findOneAndUpdate(
            { userId },
            {
              $push: { violationHistory: violation },
              $inc: { 'behaviorMetrics.contactSharingAttempts': 1 },
              $set: { 'cacheData.lastAnalyzed': new Date() }
            },
            { upsert: true }
          );
        },
        'storeViolationData',
        'critical',
        { userId, violation }
      );
      
    } catch (error) {
      console.warn('[FailureRecoveryHandler] Violation data storage failed, using cache fallback');
      
      // Fallback to cache
      await this.cacheData(cacheKey, { userId, violation }, 'critical');
    }
  }

  /**
   * Data consistency checks and repair mechanisms
   * Requirements: 8.6, 8.9 - Create data consistency checks and repair mechanisms
   */
  public async performConsistencyCheck(): Promise<{
    inconsistencies: number;
    repaired: number;
    errors: string[];
  }> {
    console.log('[FailureRecoveryHandler] Starting data consistency check');
    
    let inconsistencies = 0;
    let repaired = 0;
    const errors: string[] = [];
    
    try {
      // Check for dirty cache entries that need syncing
      const dirtyEntries = Array.from(this.inMemoryCache.entries())
        .filter(([_, entry]) => entry.dirty);
      
      inconsistencies += dirtyEntries.length;
      
      // Attempt to sync dirty entries
      for (const [key, entry] of dirtyEntries) {
        try {
          await this.syncCacheEntryToDatabase(key, entry);
          repaired++;
        } catch (error) {
          errors.push(`Failed to sync ${key}: ${(error as Error).message}`);
        }
      }
      
      // Check for orphaned retry operations
      const staleRetries = Array.from(this.retryQueue.values())
        .filter(op => Date.now() - op.createdAt.getTime() > 24 * 60 * 60 * 1000); // 24 hours old
      
      inconsistencies += staleRetries.length;
      
      // Clean up stale retries
      for (const retry of staleRetries) {
        this.retryQueue.delete(retry.id);
        repaired++;
      }
      
      // Check for expired cache entries
      const expiredEntries = Array.from(this.inMemoryCache.entries())
        .filter(([_, entry]) => Date.now() > entry.expiresAt);
      
      inconsistencies += expiredEntries.length;
      
      // Clean up expired entries
      for (const [key, _] of expiredEntries) {
        this.inMemoryCache.delete(key);
        repaired++;
      }
      
      console.log(`[FailureRecoveryHandler] Consistency check complete: ${inconsistencies} inconsistencies, ${repaired} repaired`);
      
      return { inconsistencies, repaired, errors };
      
    } catch (error) {
      console.error('[FailureRecoveryHandler] Consistency check failed:', error);
      errors.push(`Consistency check failed: ${(error as Error).message}`);
      
      return { inconsistencies, repaired, errors };
    }
  }

  /**
   * Repair data inconsistencies
   */
  public async repairDataInconsistencies(mode: 'auto' | 'manual' = 'auto'): Promise<void> {
    if (mode === 'manual' || this.config.dataConsistency.repairMode === 'manual') {
      console.log('[FailureRecoveryHandler] Manual repair mode - skipping automatic repair');
      return;
    }
    
    try {
      const result = await this.performConsistencyCheck();
      
      if (result.errors.length > 0) {
        console.error('[FailureRecoveryHandler] Repair completed with errors:', result.errors);
      } else {
        console.log('[FailureRecoveryHandler] Data repair completed successfully');
      }
      
    } catch (error) {
      console.error('[FailureRecoveryHandler] Data repair failed:', error);
    }
  }

  // Private helper methods

  private generateOperationId(operationName: string, data?: any): string {
    const dataHash = data ? JSON.stringify(data).slice(0, 50) : '';
    return `${operationName}-${dataHash}-${Date.now()}`;
  }

  private calculateRetryDelay(attempt: number): number {
    const baseDelay = this.config.retry.baseDelay;
    const backoffMultiplier = this.config.retry.backoffMultiplier;
    const jitterFactor = this.config.retry.jitterFactor;
    
    // Exponential backoff
    let delay = baseDelay * Math.pow(backoffMultiplier, attempt - 1);
    
    // Apply maximum delay limit
    delay = Math.min(delay, this.config.retry.maxDelay);
    
    // Add random jitter to prevent thundering herd
    const jitter = delay * jitterFactor * Math.random();
    delay += jitter;
    
    return Math.floor(delay);
  }

  private async queueForBackgroundRetry(
    operationName: string,
    data: any,
    priority: 'low' | 'medium' | 'high' | 'critical'
  ): Promise<void> {
    const operationId = this.generateOperationId(operationName, data);
    
    const retryOperation: RetryOperation = {
      id: operationId,
      operation: operationName,
      data,
      attempts: 0,
      maxAttempts: this.config.retry.maxRetries * 2, // More attempts for background retries
      nextRetryTime: Date.now() + this.config.retry.baseDelay,
      priority,
      createdAt: new Date()
    };
    
    this.retryQueue.set(operationId, retryOperation);
    
    console.log(`[FailureRecoveryHandler] Queued ${operationName} for background retry (priority: ${priority})`);
  }

  private async evictLeastImportantEntries(): Promise<void> {
    const entries = Array.from(this.inMemoryCache.entries());
    
    // Sort by priority (low priority first) and timestamp (oldest first)
    entries.sort(([, a], [, b]) => {
      const priorityOrder = { low: 0, medium: 1, high: 2, critical: 3 };
      const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
      
      if (priorityDiff !== 0) return priorityDiff;
      
      return a.timestamp - b.timestamp;
    });
    
    // Remove 10% of entries
    const toRemove = Math.ceil(entries.length * 0.1);
    
    for (let i = 0; i < toRemove; i++) {
      const [key, entry] = entries[i];
      
      // Try to sync dirty entries before evicting
      if (entry.dirty) {
        try {
          await this.syncCacheEntryToDatabase(key, entry);
        } catch (error) {
          console.warn(`[FailureRecoveryHandler] Failed to sync entry before eviction: ${key}`);
        }
      }
      
      this.inMemoryCache.delete(key);
    }
    
    console.log(`[FailureRecoveryHandler] Evicted ${toRemove} cache entries`);
  }

  private async syncCacheEntryToDatabase(key: string, entry: CacheEntry<any>): Promise<void> {
    try {
      // Determine sync strategy based on key type
      if (key.startsWith('user_risk_profile:')) {
        const userId = key.split(':')[1];
        await this.syncUserRiskProfile(userId, entry.data);
      } else if (key.startsWith('filter_log:')) {
        await this.syncFilterLog(entry.data);
      } else if (key.startsWith('violation:')) {
        const parts = key.split(':');
        const userId = parts[1];
        await this.syncViolationData(userId, entry.data.violation);
      }
      
      // Mark as clean
      entry.dirty = false;
      
    } catch (error) {
      console.error(`[FailureRecoveryHandler] Failed to sync cache entry ${key}:`, error);
      throw error;
    }
  }

  private async syncUserRiskProfile(userId: string, profile: UserRiskProfile): Promise<void> {
    await UserBehavior.findOneAndUpdate(
      { userId },
      {
        userId,
        totalConversations: profile.totalConversations,
        totalMessages: profile.totalMessages,
        violationHistory: profile.violationHistory,
        'mlPredictions.riskScore': profile.riskScore,
        'mlPredictions.lastUpdated': new Date(),
        'accountStatus.status': profile.accountStatus,
        'cacheData.lastAnalyzed': profile.lastAnalyzed,
        'cacheData.cachedRiskScore': profile.riskScore
      },
      { upsert: true }
    );
  }

  private async syncFilterLog(logData: any): Promise<void> {
    const log = new FilterLog(logData);
    await log.save();
  }

  private async syncViolationData(userId: string, violation: ViolationData): Promise<void> {
    await UserBehavior.findOneAndUpdate(
      { userId },
      {
        $push: { violationHistory: violation },
        $inc: { 'behaviorMetrics.contactSharingAttempts': 1 },
        $set: { 'cacheData.lastAnalyzed': new Date() }
      },
      { upsert: true }
    );
  }

  private initializeServiceHealth(): ServiceHealth {
    return {
      database: true,
      cache: true,
      ml: true,
      overall: true,
      lastCheck: new Date(),
      failureCount: 0
    };
  }

  private startHealthMonitoring(): void {
    this.healthCheckInterval = setInterval(async () => {
      await this.performHealthCheck();
    }, this.config.healthCheck.intervalMs);
  }

  private startRetryProcessor(): void {
    this.retryProcessorInterval = setInterval(async () => {
      await this.processRetryQueue();
    }, 5000); // Process every 5 seconds
  }

  private startConsistencyChecker(): void {
    if (!this.config.dataConsistency.enableChecks) return;
    
    this.consistencyCheckInterval = setInterval(async () => {
      await this.repairDataInconsistencies();
    }, this.config.dataConsistency.checkIntervalMs);
  }

  private async performHealthCheck(): Promise<void> {
    try {
      // Check database
      this.serviceHealth.database = await this.checkDatabaseHealth();
      
      // Check cache
      this.serviceHealth.cache = this.inMemoryCache.size < this.config.cache.maxCacheSize;
      
      // Check ML (simplified)
      this.serviceHealth.ml = true; // Would check ML service availability
      
      // Overall health
      this.serviceHealth.overall = this.serviceHealth.database && 
                                   this.serviceHealth.cache && 
                                   this.serviceHealth.ml;
      
      this.serviceHealth.lastCheck = new Date();
      
      if (!this.serviceHealth.overall) {
        this.serviceHealth.failureCount++;
      } else {
        this.serviceHealth.failureCount = 0;
      }
      
    } catch (error) {
      console.error('[FailureRecoveryHandler] Health check failed:', error);
      this.serviceHealth.failureCount++;
    }
  }

  private async checkDatabaseHealth(): Promise<boolean> {
    try {
      await FilterLog.countDocuments({}).limit(1).maxTimeMS(this.config.healthCheck.timeoutMs);
      return true;
    } catch (error) {
      return false;
    }
  }

  private async processRetryQueue(): Promise<void> {
    const now = Date.now();
    const readyOperations = Array.from(this.retryQueue.values())
      .filter(op => now >= op.nextRetryTime)
      .sort((a, b) => {
        // Sort by priority first, then by creation time
        const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
        const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
        
        if (priorityDiff !== 0) return priorityDiff;
        
        return a.createdAt.getTime() - b.createdAt.getTime();
      });
    
    for (const operation of readyOperations.slice(0, 5)) { // Process max 5 at a time
      await this.processRetryOperation(operation);
    }
  }

  private async processRetryOperation(operation: RetryOperation): Promise<void> {
    try {
      operation.attempts++;
      
      console.log(`[FailureRecoveryHandler] Processing retry operation: ${operation.operation} (attempt ${operation.attempts}/${operation.maxAttempts})`);
      
      // Execute the operation based on type
      await this.executeRetryOperation(operation);
      
      // Success - remove from queue
      this.retryQueue.delete(operation.id);
      
      console.log(`[FailureRecoveryHandler] Retry operation succeeded: ${operation.operation}`);
      
    } catch (error) {
      console.error(`[FailureRecoveryHandler] Retry operation failed: ${operation.operation}`, error);
      
      if (operation.attempts >= operation.maxAttempts) {
        // Max attempts reached - remove from queue
        this.retryQueue.delete(operation.id);
        console.error(`[FailureRecoveryHandler] Retry operation abandoned after ${operation.attempts} attempts: ${operation.operation}`);
      } else {
        // Schedule next retry
        const delay = this.calculateRetryDelay(operation.attempts);
        operation.nextRetryTime = Date.now() + delay;
      }
    }
  }

  private async executeRetryOperation(operation: RetryOperation): Promise<void> {
    switch (operation.operation) {
      case 'storeUserRiskProfile':
        const { userId, profile } = operation.data;
        await this.syncUserRiskProfile(userId, profile);
        break;
        
      case 'storeFilterLog':
        await this.syncFilterLog(operation.data);
        break;
        
      case 'storeViolationData':
        const { userId: violationUserId, violation } = operation.data;
        await this.syncViolationData(violationUserId, violation);
        break;
        
      default:
        throw new Error(`Unknown retry operation: ${operation.operation}`);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get service health status
   */
  public getServiceHealth(): ServiceHealth {
    return { ...this.serviceHealth };
  }

  /**
   * Get cache statistics
   */
  public getCacheStats(): {
    size: number;
    maxSize: number;
    hitRate: number;
    dirtyEntries: number;
  } {
    const dirtyEntries = Array.from(this.inMemoryCache.values())
      .filter(entry => entry.dirty).length;
    
    return {
      size: this.inMemoryCache.size,
      maxSize: this.config.cache.maxCacheSize,
      hitRate: 0, // Would track this in real implementation
      dirtyEntries
    };
  }

  /**
   * Get retry queue statistics
   */
  public getRetryStats(): {
    queueSize: number;
    operationsByPriority: Record<string, number>;
    oldestOperation?: Date;
  } {
    const operations = Array.from(this.retryQueue.values());
    const operationsByPriority = operations.reduce((acc, op) => {
      acc[op.priority] = (acc[op.priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const oldestOperation = operations.length > 0 
      ? new Date(Math.min(...operations.map(op => op.createdAt.getTime())))
      : undefined;
    
    return {
      queueSize: this.retryQueue.size,
      operationsByPriority,
      oldestOperation
    };
  }

  /**
   * Cleanup resources
   */
  public cleanup(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }
    
    if (this.retryProcessorInterval) {
      clearInterval(this.retryProcessorInterval);
    }
    
    if (this.consistencyCheckInterval) {
      clearInterval(this.consistencyCheckInterval);
    }
  }
}