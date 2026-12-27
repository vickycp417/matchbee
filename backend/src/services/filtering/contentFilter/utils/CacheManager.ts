/**
 * Performance optimization and caching system for content filtering
 * Requirements: 8.5, 8.6, 8.7, 8.8, 8.9, 8.10 - Caching, async processing, auto-scaling
 */

import { EventEmitter } from 'events';
import { 
  AnalysisCache, 
  UserProfile, 
  MessageAnalysisRequest,
  FilterResult
} from '../interfaces/DataInterfaces';

export interface CacheEntry<T> {
  data: T;
  timestamp: Date;
  expiresAt: Date;
  accessCount: number;
  lastAccessed: Date;
}

export interface CacheStats {
  totalEntries: number;
  hitRate: number;
  missRate: number;
  totalHits: number;
  totalMisses: number;
  memoryUsage: number;
  oldestEntry?: Date;
  newestEntry?: Date;
}

export interface MessageQueueItem {
  id: string;
  request: MessageAnalysisRequest;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  timestamp: Date;
  retryCount: number;
  maxRetries: number;
  callback?: (result: FilterResult | Error) => void;
}

export interface WorkerStats {
  activeWorkers: number;
  queueLength: number;
  processingRate: number; // messages per second
  averageProcessingTime: number;
  errorRate: number;
}

export class CacheManager extends EventEmitter {
  private userProfileCache = new Map<string, CacheEntry<UserProfile>>();
  private analysisCache = new Map<string, CacheEntry<AnalysisCache>>();
  private messageQueue: MessageQueueItem[] = [];
  private activeWorkers = 0;
  private maxWorkers = 10;
  private minWorkers = 2;
  
  // Cache configuration
  private readonly USER_PROFILE_TTL = 24 * 60 * 60 * 1000; // 24 hours
  private readonly ANALYSIS_CACHE_TTL = 60 * 60 * 1000; // 1 hour
  private readonly MAX_CACHE_SIZE = 10000;
  private readonly CLEANUP_INTERVAL = 5 * 60 * 1000; // 5 minutes
  
  // Performance tracking
  private stats = {
    hits: 0,
    misses: 0,
    totalRequests: 0,
    processingTimes: [] as number[],
    errors: 0
  };
  
  // Auto-scaling configuration
  private readonly SCALE_UP_THRESHOLD = 0.8; // 80% queue utilization
  private readonly SCALE_DOWN_THRESHOLD = 0.3; // 30% queue utilization
  private readonly QUEUE_SIZE_THRESHOLD = 100;
  
  private cleanupTimer?: NodeJS.Timeout;
  private scalingTimer?: NodeJS.Timeout;
  private isProcessing = false;

  constructor() {
    super();
    this.startCleanupTimer();
    this.startAutoScaling();
    this.initializeWorkers();
  }

  /**
   * Cache user risk profile with 24-hour expiry
   * Requirements: 8.5, 8.9 - User risk profile caching with 24-hour expiry
   */
  cacheUserProfile(userId: string, profile: UserProfile): void {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.USER_PROFILE_TTL);
    
    // Remove oldest entries if cache is full
    if (this.userProfileCache.size >= this.MAX_CACHE_SIZE) {
      this.evictOldestEntries(this.userProfileCache, Math.floor(this.MAX_CACHE_SIZE * 0.1));
    }
    
    this.userProfileCache.set(userId, {
      data: profile,
      timestamp: now,
      expiresAt,
      accessCount: 0,
      lastAccessed: now
    });
    
    this.emit('profileCached', { userId, expiresAt });
  }

  /**
   * Get cached user profile
   * Requirements: 8.9 - Refresh cache every 24 hours or after new violations
   */
  getCachedUserProfile(userId: string): UserProfile | null {
    const entry = this.userProfileCache.get(userId);
    
    if (!entry) {
      this.stats.misses++;
      return null;
    }
    
    // Check if expired
    if (new Date() > entry.expiresAt) {
      this.userProfileCache.delete(userId);
      this.stats.misses++;
      return null;
    }
    
    // Update access statistics
    entry.accessCount++;
    entry.lastAccessed = new Date();
    this.stats.hits++;
    
    return entry.data;
  }

  /**
   * Cache analysis result for short-term reuse
   * Requirements: 8.5 - Caching to avoid repeated database queries
   */
  cacheAnalysisResult(key: string, result: AnalysisCache): void {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.ANALYSIS_CACHE_TTL);
    
    if (this.analysisCache.size >= this.MAX_CACHE_SIZE) {
      this.evictOldestEntries(this.analysisCache, Math.floor(this.MAX_CACHE_SIZE * 0.1));
    }
    
    this.analysisCache.set(key, {
      data: result,
      timestamp: now,
      expiresAt,
      accessCount: 0,
      lastAccessed: now
    });
  }

  /**
   * Get cached analysis result
   */
  getCachedAnalysisResult(key: string): AnalysisCache | null {
    const entry = this.analysisCache.get(key);
    
    if (!entry) {
      this.stats.misses++;
      return null;
    }
    
    if (new Date() > entry.expiresAt) {
      this.analysisCache.delete(key);
      this.stats.misses++;
      return null;
    }
    
    entry.accessCount++;
    entry.lastAccessed = new Date();
    this.stats.hits++;
    
    return entry.data;
  }

  /**
   * Add message to processing queue with priority
   * Requirements: 8.6 - Asynchronous processing with message queues
   */
  queueMessage(
    request: MessageAnalysisRequest,
    priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'MEDIUM',
    callback?: (result: FilterResult | Error) => void
  ): string {
    const id = this.generateMessageId();
    
    const queueItem: MessageQueueItem = {
      id,
      request,
      priority,
      timestamp: new Date(),
      retryCount: 0,
      maxRetries: 3,
      callback
    };
    
    // Insert based on priority
    this.insertByPriority(queueItem);
    
    // Trigger processing if not already running
    if (!this.isProcessing) {
      this.processQueue();
    }
    
    // Check if we need to scale up
    this.checkScaling();
    
    this.emit('messageQueued', { id, priority, queueLength: this.messageQueue.length });
    
    return id;
  }

  /**
   * Process message queue asynchronously
   * Requirements: 8.6, 8.7 - Asynchronous processing and auto-scaling
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.messageQueue.length === 0) {
      return;
    }
    
    this.isProcessing = true;
    
    while (this.messageQueue.length > 0 && this.activeWorkers < this.maxWorkers) {
      const item = this.messageQueue.shift();
      if (item) {
        this.activeWorkers++;
        this.processMessageItem(item);
      }
    }
    
    this.isProcessing = false;
  }

  /**
   * Process individual message item
   */
  private async processMessageItem(item: MessageQueueItem): Promise<void> {
    const startTime = Date.now();
    
    try {
      // Simulate message processing (would call actual analysis here)
      const result = await this.simulateMessageProcessing(item.request);
      
      const processingTime = Date.now() - startTime;
      this.stats.processingTimes.push(processingTime);
      
      // Keep only last 1000 processing times for average calculation
      if (this.stats.processingTimes.length > 1000) {
        this.stats.processingTimes = this.stats.processingTimes.slice(-1000);
      }
      
      if (item.callback) {
        item.callback(result);
      }
      
      this.emit('messageProcessed', { 
        id: item.id, 
        processingTime, 
        success: true 
      });
      
    } catch (error) {
      this.stats.errors++;
      
      // Retry logic
      if (item.retryCount < item.maxRetries) {
        item.retryCount++;
        item.timestamp = new Date();
        this.insertByPriority(item);
        
        this.emit('messageRetry', { 
          id: item.id, 
          retryCount: item.retryCount, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      } else {
        if (item.callback) {
          item.callback(error instanceof Error ? error : new Error('Processing failed'));
        }
        
        this.emit('messageError', { 
          id: item.id, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
    } finally {
      this.activeWorkers--;
      
      // Continue processing if there are more items
      if (this.messageQueue.length > 0) {
        setImmediate(() => this.processQueue());
      }
    }
  }

  /**
   * Simulate message processing (placeholder for actual analysis)
   */
  private async simulateMessageProcessing(request: MessageAnalysisRequest): Promise<FilterResult> {
    // Simulate processing delay based on message complexity
    const delay = Math.random() * 100 + 50; // 50-150ms
    await new Promise(resolve => setTimeout(resolve, delay));
    
    // Return mock result
    return {
      action: 'ALLOW',
      riskScore: Math.floor(Math.random() * 100),
      confidence: Math.random(),
      detectedPatterns: [],
      recommendation: {
        primaryAction: 'ALLOW',
        reasoning: 'Simulated processing result',
        alternatives: [],
        confidence: Math.random()
      },
      shouldBlock: false,
      processingTime: delay,
      tierUsed: 1
    };
  }

  /**
   * Insert message into queue based on priority
   */
  private insertByPriority(item: MessageQueueItem): void {
    const priorityOrder = { 'CRITICAL': 0, 'HIGH': 1, 'MEDIUM': 2, 'LOW': 3 };
    const itemPriority = priorityOrder[item.priority];
    
    let insertIndex = this.messageQueue.length;
    
    for (let i = 0; i < this.messageQueue.length; i++) {
      const queuePriority = priorityOrder[this.messageQueue[i].priority];
      if (itemPriority < queuePriority) {
        insertIndex = i;
        break;
      }
    }
    
    this.messageQueue.splice(insertIndex, 0, item);
  }

  /**
   * Auto-scaling for analysis workers during high load
   * Requirements: 8.7, 8.10 - Auto-scaling policies for different load patterns
   */
  private checkScaling(): void {
    const queueUtilization = this.messageQueue.length / this.QUEUE_SIZE_THRESHOLD;
    const workerUtilization = this.activeWorkers / this.maxWorkers;
    
    // Scale up conditions
    if ((queueUtilization > this.SCALE_UP_THRESHOLD || workerUtilization > this.SCALE_UP_THRESHOLD) &&
        this.maxWorkers < 50) { // Hard limit
      this.scaleUp();
    }
    
    // Scale down conditions
    if (queueUtilization < this.SCALE_DOWN_THRESHOLD && 
        workerUtilization < this.SCALE_DOWN_THRESHOLD &&
        this.maxWorkers > this.minWorkers) {
      this.scaleDown();
    }
  }

  /**
   * Scale up worker capacity
   */
  private scaleUp(): void {
    const oldMaxWorkers = this.maxWorkers;
    this.maxWorkers = Math.min(50, Math.ceil(this.maxWorkers * 1.5));
    
    this.emit('scaledUp', { 
      from: oldMaxWorkers, 
      to: this.maxWorkers,
      queueLength: this.messageQueue.length
    });
    
    console.log(`Scaled up workers from ${oldMaxWorkers} to ${this.maxWorkers}`);
  }

  /**
   * Scale down worker capacity
   */
  private scaleDown(): void {
    const oldMaxWorkers = this.maxWorkers;
    this.maxWorkers = Math.max(this.minWorkers, Math.floor(this.maxWorkers * 0.8));
    
    this.emit('scaledDown', { 
      from: oldMaxWorkers, 
      to: this.maxWorkers,
      queueLength: this.messageQueue.length
    });
    
    console.log(`Scaled down workers from ${oldMaxWorkers} to ${this.maxWorkers}`);
  }

  /**
   * Initialize minimum workers
   */
  private initializeWorkers(): void {
    this.maxWorkers = this.minWorkers;
    console.log(`Initialized with ${this.minWorkers} workers`);
  }

  /**
   * Start auto-scaling monitoring
   */
  private startAutoScaling(): void {
    this.scalingTimer = setInterval(() => {
      this.checkScaling();
    }, 30000); // Check every 30 seconds
  }

  /**
   * Evict oldest entries from cache
   */
  private evictOldestEntries<T>(cache: Map<string, CacheEntry<T>>, count: number): void {
    const entries = Array.from(cache.entries())
      .sort((a, b) => a[1].lastAccessed.getTime() - b[1].lastAccessed.getTime())
      .slice(0, count);
    
    entries.forEach(([key]) => cache.delete(key));
    
    this.emit('cacheEviction', { count, cacheType: cache === this.userProfileCache ? 'userProfile' : 'analysis' });
  }

  /**
   * Start cleanup timer for expired entries
   * Requirements: 8.9 - Cache management and cleanup
   */
  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanupExpiredEntries();
    }, this.CLEANUP_INTERVAL);
  }

  /**
   * Clean up expired cache entries
   */
  private cleanupExpiredEntries(): void {
    const now = new Date();
    let cleanedCount = 0;
    
    // Clean user profile cache
    for (const [key, entry] of this.userProfileCache.entries()) {
      if (now > entry.expiresAt) {
        this.userProfileCache.delete(key);
        cleanedCount++;
      }
    }
    
    // Clean analysis cache
    for (const [key, entry] of this.analysisCache.entries()) {
      if (now > entry.expiresAt) {
        this.analysisCache.delete(key);
        cleanedCount++;
      }
    }
    
    if (cleanedCount > 0) {
      this.emit('cacheCleanup', { cleanedCount });
    }
  }

  /**
   * Generate unique message ID
   */
  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Invalidate user profile cache (e.g., after new violation)
   * Requirements: 8.9 - Refresh cache after new violations
   */
  invalidateUserProfile(userId: string): void {
    this.userProfileCache.delete(userId);
    this.emit('profileInvalidated', { userId });
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): CacheStats {
    const totalRequests = this.stats.hits + this.stats.misses;
    const hitRate = totalRequests > 0 ? this.stats.hits / totalRequests : 0;
    const missRate = totalRequests > 0 ? this.stats.misses / totalRequests : 0;
    
    const allEntries = [
      ...Array.from(this.userProfileCache.values()),
      ...Array.from(this.analysisCache.values())
    ];
    
    const timestamps = allEntries.map(e => e.timestamp);
    const oldestEntry = timestamps.length > 0 ? new Date(Math.min(...timestamps.map(t => t.getTime()))) : undefined;
    const newestEntry = timestamps.length > 0 ? new Date(Math.max(...timestamps.map(t => t.getTime()))) : undefined;
    
    // Rough memory usage calculation
    const memoryUsage = (this.userProfileCache.size + this.analysisCache.size) * 1024; // Rough estimate
    
    return {
      totalEntries: this.userProfileCache.size + this.analysisCache.size,
      hitRate,
      missRate,
      totalHits: this.stats.hits,
      totalMisses: this.stats.misses,
      memoryUsage,
      oldestEntry,
      newestEntry
    };
  }

  /**
   * Get worker statistics
   */
  getWorkerStats(): WorkerStats {
    const averageProcessingTime = this.stats.processingTimes.length > 0 ?
      this.stats.processingTimes.reduce((sum, time) => sum + time, 0) / this.stats.processingTimes.length : 0;
    
    const totalProcessed = this.stats.processingTimes.length;
    const processingRate = totalProcessed > 0 ? totalProcessed / (Date.now() / 1000) : 0; // Very rough estimate
    
    const errorRate = totalProcessed > 0 ? this.stats.errors / totalProcessed : 0;
    
    return {
      activeWorkers: this.activeWorkers,
      queueLength: this.messageQueue.length,
      processingRate,
      averageProcessingTime,
      errorRate
    };
  }

  /**
   * Clear all caches
   */
  clearAllCaches(): void {
    const totalCleared = this.userProfileCache.size + this.analysisCache.size;
    
    this.userProfileCache.clear();
    this.analysisCache.clear();
    
    this.emit('allCachesCleared', { totalCleared });
  }

  /**
   * Set cache configuration
   */
  setCacheConfig(config: {
    userProfileTTL?: number;
    analysisCacheTTL?: number;
    maxCacheSize?: number;
    maxWorkers?: number;
    minWorkers?: number;
  }): void {
    if (config.maxWorkers !== undefined) {
      this.maxWorkers = config.maxWorkers;
    }
    if (config.minWorkers !== undefined) {
      this.minWorkers = config.minWorkers;
    }
    
    this.emit('configUpdated', config);
  }

  /**
   * Graceful shutdown
   */
  shutdown(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    
    if (this.scalingTimer) {
      clearInterval(this.scalingTimer);
    }
    
    this.clearAllCaches();
    this.messageQueue.length = 0;
    
    this.emit('shutdown');
  }
}