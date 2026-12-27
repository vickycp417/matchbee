import { logger } from '../../../utils/logger';
import { cacheService } from '../cache/cacheService';

export interface PerformanceMetric {
  operation: string;
  service: string;
  duration: number;
  timestamp: Date;
  success: boolean;
  userId?: string;
  mode?: string;
  metadata?: any;
}

export interface LatencyMetrics {
  p50: number;
  p95: number;
  p99: number;
  average: number;
  min: number;
  max: number;
  count: number;
}

export interface CacheMetrics {
  hitRate: number;
  missRate: number;
  totalRequests: number;
  hits: number;
  misses: number;
  evictions: number;
  memoryUsage: number;
}

export interface MatchSuccessMetrics {
  totalRecommendations: number;
  totalSwipes: number;
  totalMatches: number;
  matchRate: number;
  likeRate: number;
  chatRate: number;
  averageCompatibilityScore: number;
  modeBreakdown: { [mode: string]: MatchModeMetrics };
}

export interface MatchModeMetrics {
  recommendations: number;
  swipes: number;
  matches: number;
  matchRate: number;
  averageScore: number;
}

export interface UserEngagementMetrics {
  activeUsers: number;
  averageSessionDuration: number;
  averageSwipesPerSession: number;
  averageMatchesPerUser: number;
  retentionRate: number;
  conversionFunnel: {
    profileViews: number;
    swipes: number;
    matches: number;
    chats: number;
    meetups: number;
  };
}

export interface AlertThreshold {
  metric: string;
  operator: 'gt' | 'lt' | 'eq';
  value: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

export class PerformanceMonitoringService {
  private static metrics: PerformanceMetric[] = [];
  private static readonly MAX_METRICS = 10000; // Keep last 10k metrics in memory
  private static readonly METRICS_RETENTION_HOURS = 24;
  
  private static alertThresholds: AlertThreshold[] = [
    {
      metric: 'recommendation_latency_p95',
      operator: 'gt',
      value: 2000, // 2 seconds
      severity: 'high',
      description: 'Recommendation latency P95 exceeds 2 seconds'
    },
    {
      metric: 'cache_hit_rate',
      operator: 'lt',
      value: 0.7, // 70%
      severity: 'medium',
      description: 'Cache hit rate below 70%'
    },
    {
      metric: 'match_success_rate',
      operator: 'lt',
      value: 0.05, // 5%
      severity: 'high',
      description: 'Match success rate below 5%'
    },
    {
      metric: 'error_rate',
      operator: 'gt',
      value: 0.05, // 5%
      severity: 'critical',
      description: 'Error rate exceeds 5%'
    }
  ];

  /**
   * Record a performance metric
   */
  static recordMetric(metric: Omit<PerformanceMetric, 'timestamp'>): void {
    const fullMetric: PerformanceMetric = {
      ...metric,
      timestamp: new Date()
    };

    this.metrics.push(fullMetric);

    // Maintain metrics array size
    if (this.metrics.length > this.MAX_METRICS) {
      this.metrics = this.metrics.slice(-this.MAX_METRICS);
    }

    // Log high-latency operations
    if (metric.duration > 5000) { // 5 seconds
      logger.warn(`High latency detected: ${metric.service}.${metric.operation} took ${metric.duration}ms`, {
        metric: this.sanitizeMetric(fullMetric)
      });
    }

    // Check alert thresholds
    this.checkAlertThresholds();
  }

  /**
   * Track recommendation latency and success
   */
  static async trackRecommendationLatency<T>(
    operation: () => Promise<T>,
    context: {
      service: string;
      operation: string;
      userId?: string;
      mode?: string;
      metadata?: any;
    }
  ): Promise<T> {
    const startTime = Date.now();
    let success = false;
    let result: T;

    try {
      result = await operation();
      success = true;
      return result;
    } catch (error) {
      success = false;
      throw error;
    } finally {
      const duration = Date.now() - startTime;
      
      this.recordMetric({
        operation: context.operation,
        service: context.service,
        duration,
        success,
        userId: context.userId,
        mode: context.mode,
        metadata: context.metadata
      });
    }
  }

  /**
   * Get latency metrics for a specific operation
   */
  static getLatencyMetrics(
    service?: string,
    operation?: string,
    timeWindowHours: number = 1
  ): LatencyMetrics {
    const cutoffTime = new Date(Date.now() - timeWindowHours * 60 * 60 * 1000);
    
    let filteredMetrics = this.metrics.filter(m => 
      m.timestamp >= cutoffTime &&
      m.success === true
    );

    if (service) {
      filteredMetrics = filteredMetrics.filter(m => m.service === service);
    }

    if (operation) {
      filteredMetrics = filteredMetrics.filter(m => m.operation === operation);
    }

    if (filteredMetrics.length === 0) {
      return {
        p50: 0,
        p95: 0,
        p99: 0,
        average: 0,
        min: 0,
        max: 0,
        count: 0
      };
    }

    const durations = filteredMetrics.map(m => m.duration).sort((a, b) => a - b);
    const count = durations.length;

    return {
      p50: this.percentile(durations, 0.5),
      p95: this.percentile(durations, 0.95),
      p99: this.percentile(durations, 0.99),
      average: durations.reduce((sum, d) => sum + d, 0) / count,
      min: durations[0],
      max: durations[count - 1],
      count
    };
  }

  /**
   * Get cache performance metrics
   */
  static getCacheMetrics(): CacheMetrics {
    try {
      const metrics = cacheService.getMetrics();
      
      // Aggregate stats from all cache instances
      let totalHits = 0;
      let totalMisses = 0;
      let totalMemoryUsage = metrics.totalMemoryUsage;

      Object.values(metrics.cacheInstances).forEach(instance => {
        // Note: The cache service doesn't track hits/misses in getMetrics
        // We'll need to get individual cache stats or modify this approach
      });

      // For now, try to get stats from a known cache or return aggregated data
      const cacheNames = cacheService.getCacheNames();
      if (cacheNames.length > 0) {
        // Get stats from the first available cache as a representative sample
        const firstCacheStats = cacheService.getStats(cacheNames[0]);
        if (firstCacheStats) {
          const totalRequests = firstCacheStats.hits + firstCacheStats.misses;
          const hitRate = totalRequests > 0 ? firstCacheStats.hits / totalRequests : 0;
          const missRate = totalRequests > 0 ? firstCacheStats.misses / totalRequests : 0;

          return {
            hitRate,
            missRate,
            totalRequests,
            hits: firstCacheStats.hits,
            misses: firstCacheStats.misses,
            evictions: 0, // Not tracked in current implementation
            memoryUsage: totalMemoryUsage
          };
        }
      }

      return {
        hitRate: 0,
        missRate: 0,
        totalRequests: 0,
        hits: 0,
        misses: 0,
        evictions: 0,
        memoryUsage: totalMemoryUsage
      };
    } catch (error) {
      logger.error('Error getting cache metrics:', error);
      return {
        hitRate: 0,
        missRate: 0,
        totalRequests: 0,
        hits: 0,
        misses: 0,
        evictions: 0,
        memoryUsage: 0
      };
    }
  }

  /**
   * Get match success rate metrics
   */
  static async getMatchSuccessMetrics(timeWindowHours: number = 24): Promise<MatchSuccessMetrics> {
    try {
      const Match = require('../models/Match').default;
      const MatchAnalytics = require('../models/MatchAnalytics').default;
      
      const cutoffTime = new Date(Date.now() - timeWindowHours * 60 * 60 * 1000);

      // Get basic match statistics
      const [totalSwipes, totalMatches, totalRecommendations] = await Promise.all([
        Match.countDocuments({ createdAt: { $gte: cutoffTime } }),
        Match.countDocuments({ 
          createdAt: { $gte: cutoffTime },
          isMatch: true 
        }),
        MatchAnalytics.countDocuments({ createdAt: { $gte: cutoffTime } })
      ]);

      // Get likes and chats
      const totalLikes = await Match.countDocuments({
        createdAt: { $gte: cutoffTime },
        swipeType: 'like'
      });

      const totalChats = await Match.countDocuments({
        createdAt: { $gte: cutoffTime },
        isMatch: true,
        // Assuming we have a way to track if chat was initiated
      });

      // Calculate rates
      const matchRate = totalSwipes > 0 ? totalMatches / totalSwipes : 0;
      const likeRate = totalSwipes > 0 ? totalLikes / totalSwipes : 0;
      const chatRate = totalMatches > 0 ? totalChats / totalMatches : 0;

      // Get average compatibility score
      const avgScoreResult = await MatchAnalytics.aggregate([
        { $match: { createdAt: { $gte: cutoffTime } } },
        {
          $group: {
            _id: null,
            avgScore: { $avg: '$predictions.compatibilityScore' }
          }
        }
      ]);

      const averageCompatibilityScore = avgScoreResult[0]?.avgScore || 0;

      // Get mode breakdown
      const modeBreakdown: { [mode: string]: MatchModeMetrics } = {};
      const modes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];

      for (const mode of modes) {
        const [modeSwipes, modeMatches, modeRecommendations] = await Promise.all([
          Match.countDocuments({ 
            createdAt: { $gte: cutoffTime },
            mode 
          }),
          Match.countDocuments({ 
            createdAt: { $gte: cutoffTime },
            mode,
            isMatch: true 
          }),
          MatchAnalytics.countDocuments({ 
            createdAt: { $gte: cutoffTime },
            mode 
          })
        ]);

        const modeAvgScore = await MatchAnalytics.aggregate([
          { 
            $match: { 
              createdAt: { $gte: cutoffTime },
              mode 
            } 
          },
          {
            $group: {
              _id: null,
              avgScore: { $avg: '$predictions.compatibilityScore' }
            }
          }
        ]);

        modeBreakdown[mode] = {
          recommendations: modeRecommendations,
          swipes: modeSwipes,
          matches: modeMatches,
          matchRate: modeSwipes > 0 ? modeMatches / modeSwipes : 0,
          averageScore: modeAvgScore[0]?.avgScore || 0
        };
      }

      return {
        totalRecommendations,
        totalSwipes,
        totalMatches,
        matchRate,
        likeRate,
        chatRate,
        averageCompatibilityScore,
        modeBreakdown
      };
    } catch (error) {
      logger.error('Error getting match success metrics:', error);
      return {
        totalRecommendations: 0,
        totalSwipes: 0,
        totalMatches: 0,
        matchRate: 0,
        likeRate: 0,
        chatRate: 0,
        averageCompatibilityScore: 0,
        modeBreakdown: {}
      };
    }
  }

  /**
   * Get user engagement metrics
   */
  static async getUserEngagementMetrics(timeWindowHours: number = 24): Promise<UserEngagementMetrics> {
    try {
      const User = require('../models/User').default;
      const Match = require('../models/Match').default;
      const Chat = require('../models/Chat').default;
      
      const cutoffTime = new Date(Date.now() - timeWindowHours * 60 * 60 * 1000);

      // Get active users (users who performed any action in the time window)
      const activeUserIds = await Match.distinct('userId', {
        createdAt: { $gte: cutoffTime }
      });

      const activeUsers = activeUserIds.length;

      // Get session and engagement metrics
      const engagementData = await Match.aggregate([
        { $match: { createdAt: { $gte: cutoffTime } } },
        {
          $group: {
            _id: '$userId',
            swipeCount: { $sum: 1 },
            matchCount: { 
              $sum: { $cond: [{ $eq: ['$isMatch', true] }, 1, 0] } 
            },
            firstSwipe: { $min: '$createdAt' },
            lastSwipe: { $max: '$createdAt' }
          }
        },
        {
          $project: {
            swipeCount: 1,
            matchCount: 1,
            sessionDuration: {
              $divide: [
                { $subtract: ['$lastSwipe', '$firstSwipe'] },
                1000 * 60 // Convert to minutes
              ]
            }
          }
        },
        {
          $group: {
            _id: null,
            avgSessionDuration: { $avg: '$sessionDuration' },
            avgSwipesPerSession: { $avg: '$swipeCount' },
            avgMatchesPerUser: { $avg: '$matchCount' },
            totalProfileViews: { $sum: '$swipeCount' },
            totalSwipes: { $sum: '$swipeCount' },
            totalMatches: { $sum: '$matchCount' }
          }
        }
      ]);

      const engagement = engagementData[0] || {
        avgSessionDuration: 0,
        avgSwipesPerSession: 0,
        avgMatchesPerUser: 0,
        totalProfileViews: 0,
        totalSwipes: 0,
        totalMatches: 0
      };

      // Get chat count
      const totalChats = await Chat.countDocuments({
        createdAt: { $gte: cutoffTime }
      });

      // Calculate retention rate (simplified - users active in last 24h vs last 48h)
      const previousPeriodStart = new Date(cutoffTime.getTime() - timeWindowHours * 60 * 60 * 1000);
      const previousActiveUsers = await Match.distinct('userId', {
        createdAt: { $gte: previousPeriodStart, $lt: cutoffTime }
      });

      const retentionRate = previousActiveUsers.length > 0 ? 
        activeUsers / previousActiveUsers.length : 0;

      return {
        activeUsers,
        averageSessionDuration: engagement.avgSessionDuration,
        averageSwipesPerSession: engagement.avgSwipesPerSession,
        averageMatchesPerUser: engagement.avgMatchesPerUser,
        retentionRate,
        conversionFunnel: {
          profileViews: engagement.totalProfileViews,
          swipes: engagement.totalSwipes,
          matches: engagement.totalMatches,
          chats: totalChats,
          meetups: 0 // Would need additional tracking
        }
      };
    } catch (error) {
      logger.error('Error getting user engagement metrics:', error);
      return {
        activeUsers: 0,
        averageSessionDuration: 0,
        averageSwipesPerSession: 0,
        averageMatchesPerUser: 0,
        retentionRate: 0,
        conversionFunnel: {
          profileViews: 0,
          swipes: 0,
          matches: 0,
          chats: 0,
          meetups: 0
        }
      };
    }
  }

  /**
   * Get comprehensive performance dashboard
   */
  static async getPerformanceDashboard(timeWindowHours: number = 1): Promise<{
    latency: { [key: string]: LatencyMetrics };
    cache: CacheMetrics;
    matchSuccess: MatchSuccessMetrics;
    userEngagement: UserEngagementMetrics;
    errorRate: number;
    systemHealth: string;
    alerts: any[];
  }> {
    try {
      const [matchSuccess, userEngagement] = await Promise.all([
        this.getMatchSuccessMetrics(timeWindowHours),
        this.getUserEngagementMetrics(timeWindowHours)
      ]);

      // Get latency metrics for key operations
      const latency = {
        recommendations: this.getLatencyMetrics('recommendation_engine', 'getEnhancedRecommendations', timeWindowHours),
        perfectMatches: this.getLatencyMetrics('perfect_match_service', 'getPerfectMatches', timeWindowHours),
        discovery: this.getLatencyMetrics('discovery_engine', 'generateDiscoveryCategories', timeWindowHours),
        swipe: this.getLatencyMetrics('match_service', 'swipeProfile', timeWindowHours)
      };

      const cache = this.getCacheMetrics();

      // Calculate error rate
      const cutoffTime = new Date(Date.now() - timeWindowHours * 60 * 60 * 1000);
      const totalOperations = this.metrics.filter(m => m.timestamp >= cutoffTime).length;
      const failedOperations = this.metrics.filter(m => 
        m.timestamp >= cutoffTime && !m.success
      ).length;
      
      const errorRate = totalOperations > 0 ? failedOperations / totalOperations : 0;

      // Determine system health
      let systemHealth = 'healthy';
      if (errorRate > 0.05 || cache.hitRate < 0.5) {
        systemHealth = 'degraded';
      }
      if (errorRate > 0.1 || latency.recommendations.p95 > 5000) {
        systemHealth = 'unhealthy';
      }

      // Get active alerts
      const alerts = this.getActiveAlerts();

      return {
        latency,
        cache,
        matchSuccess,
        userEngagement,
        errorRate,
        systemHealth,
        alerts
      };
    } catch (error) {
      logger.error('Error getting performance dashboard:', error);
      throw error;
    }
  }

  /**
   * Check alert thresholds and trigger alerts
   */
  private static checkAlertThresholds(): void {
    // This would integrate with alerting system (email, Slack, PagerDuty, etc.)
    // For now, we'll just log critical alerts
    
    const recentMetrics = this.metrics.filter(m => 
      m.timestamp >= new Date(Date.now() - 5 * 60 * 1000) // Last 5 minutes
    );

    if (recentMetrics.length === 0) return;

    // Check error rate
    const errorRate = recentMetrics.filter(m => !m.success).length / recentMetrics.length;
    if (errorRate > 0.05) {
      logger.error(`ALERT: High error rate detected: ${(errorRate * 100).toFixed(2)}%`);
    }

    // Check latency
    const recommendationMetrics = recentMetrics.filter(m => 
      m.service === 'recommendation_engine' && m.success
    );
    
    if (recommendationMetrics.length > 0) {
      const avgLatency = recommendationMetrics.reduce((sum, m) => sum + m.duration, 0) / recommendationMetrics.length;
      if (avgLatency > 3000) {
        logger.warn(`ALERT: High recommendation latency: ${avgLatency.toFixed(0)}ms`);
      }
    }
  }

  /**
   * Get active alerts based on current metrics
   */
  private static getActiveAlerts(): any[] {
    const alerts: any[] = [];
    const recentMetrics = this.metrics.filter(m => 
      m.timestamp >= new Date(Date.now() - 10 * 60 * 1000) // Last 10 minutes
    );

    if (recentMetrics.length === 0) return alerts;

    // Error rate alert
    const errorRate = recentMetrics.filter(m => !m.success).length / recentMetrics.length;
    if (errorRate > 0.05) {
      alerts.push({
        type: 'error_rate',
        severity: errorRate > 0.1 ? 'critical' : 'high',
        message: `Error rate is ${(errorRate * 100).toFixed(2)}%`,
        threshold: '5%',
        current: `${(errorRate * 100).toFixed(2)}%`,
        timestamp: new Date()
      });
    }

    // Latency alerts
    const latencyMetrics = this.getLatencyMetrics(undefined, undefined, 0.17); // Last 10 minutes
    if (latencyMetrics.p95 > 2000) {
      alerts.push({
        type: 'high_latency',
        severity: latencyMetrics.p95 > 5000 ? 'critical' : 'high',
        message: `P95 latency is ${latencyMetrics.p95.toFixed(0)}ms`,
        threshold: '2000ms',
        current: `${latencyMetrics.p95.toFixed(0)}ms`,
        timestamp: new Date()
      });
    }

    return alerts;
  }

  /**
   * Utility methods
   */
  private static percentile(sortedArray: number[], percentile: number): number {
    if (sortedArray.length === 0) return 0;
    
    const index = Math.ceil(sortedArray.length * percentile) - 1;
    return sortedArray[Math.max(0, Math.min(index, sortedArray.length - 1))];
  }

  private static sanitizeMetric(metric: PerformanceMetric): any {
    const sanitized = { ...metric };
    
    // Remove sensitive data
    if (sanitized.userId) {
      sanitized.userId = sanitized.userId.substring(0, 8) + '...';
    }
    
    if (sanitized.metadata) {
      const sanitizedMetadata = { ...sanitized.metadata };
      delete sanitizedMetadata.password;
      delete sanitizedMetadata.token;
      delete sanitizedMetadata.email;
      sanitized.metadata = sanitizedMetadata;
    }
    
    return sanitized;
  }

  /**
   * Clear old metrics to prevent memory leaks
   */
  static cleanupOldMetrics(): void {
    const cutoffTime = new Date(Date.now() - this.METRICS_RETENTION_HOURS * 60 * 60 * 1000);
    this.metrics = this.metrics.filter(m => m.timestamp >= cutoffTime);
    
    logger.info(`Cleaned up old metrics. Current count: ${this.metrics.length}`);
  }

  /**
   * Export metrics for external monitoring systems
   */
  static exportMetrics(format: 'json' | 'prometheus' = 'json'): string {
    if (format === 'prometheus') {
      return this.exportPrometheusMetrics();
    }
    
    return JSON.stringify({
      timestamp: new Date().toISOString(),
      metrics: this.metrics.slice(-1000), // Last 1000 metrics
      summary: {
        totalMetrics: this.metrics.length,
        latency: this.getLatencyMetrics(),
        cache: this.getCacheMetrics()
      }
    }, null, 2);
  }

  private static exportPrometheusMetrics(): string {
    const latency = this.getLatencyMetrics();
    const cache = this.getCacheMetrics();
    
    return `
# HELP recommendation_latency_seconds Recommendation latency in seconds
# TYPE recommendation_latency_seconds histogram
recommendation_latency_p50 ${latency.p50 / 1000}
recommendation_latency_p95 ${latency.p95 / 1000}
recommendation_latency_p99 ${latency.p99 / 1000}

# HELP cache_hit_rate Cache hit rate
# TYPE cache_hit_rate gauge
cache_hit_rate ${cache.hitRate}

# HELP cache_requests_total Total cache requests
# TYPE cache_requests_total counter
cache_requests_total ${cache.totalRequests}
    `.trim();
  }
}

// Cleanup old metrics every hour
setInterval(() => {
  PerformanceMonitoringService.cleanupOldMetrics();
}, 60 * 60 * 1000);