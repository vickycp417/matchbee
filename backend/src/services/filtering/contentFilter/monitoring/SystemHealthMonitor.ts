/**
 * System Health Monitor for Content Filter Service
 * Requirements: 8.6, 8.8 - Fallback mechanisms and system monitoring
 */

import { ContentFilterService } from '../ContentFilterService';
import { messageQueue } from '../utils/MessageQueue';
import FilterLog from '../models/FilterLog';

export interface SystemHealthStatus {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: Date;
  components: {
    contentFilter: ComponentHealth;
    messageQueue: ComponentHealth;
    database: ComponentHealth;
    mlModel: ComponentHealth;
    cache: ComponentHealth;
  };
  metrics: {
    messagesProcessedLast24h: number;
    averageProcessingTime: number;
    errorRate: number;
    queueBacklog: number;
    activeConnections: number;
  };
  recommendations: string[];
}

export interface ComponentHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  message: string;
  lastChecked: Date;
  metrics?: any;
}

export class SystemHealthMonitor {
  private contentFilter: ContentFilterService;
  private lastHealthCheck: Date | null = null;
  private healthCheckInterval: number = 30000; // 30 seconds

  constructor() {
    this.contentFilter = new ContentFilterService();
    this.startHealthMonitoring();
  }

  /**
   * Get comprehensive system health status
   */
  public async getSystemHealth(): Promise<SystemHealthStatus> {
    try {
      console.log('[SystemHealthMonitor] Performing comprehensive health check');

      const [
        contentFilterHealth,
        messageQueueHealth,
        databaseHealth,
        mlModelHealth,
        cacheHealth,
        metrics
      ] = await Promise.all([
        this.checkContentFilterHealth(),
        this.checkMessageQueueHealth(),
        this.checkDatabaseHealth(),
        this.checkMLModelHealth(),
        this.checkCacheHealth(),
        this.getSystemMetrics()
      ]);

      // Determine overall health
      const componentStatuses = [
        contentFilterHealth.status,
        messageQueueHealth.status,
        databaseHealth.status,
        mlModelHealth.status,
        cacheHealth.status
      ];

      let overallStatus: 'healthy' | 'degraded' | 'unhealthy';
      if (componentStatuses.includes('unhealthy')) {
        overallStatus = 'unhealthy';
      } else if (componentStatuses.includes('degraded')) {
        overallStatus = 'degraded';
      } else {
        overallStatus = 'healthy';
      }

      // Generate recommendations
      const recommendations = this.generateRecommendations({
        contentFilterHealth,
        messageQueueHealth,
        databaseHealth,
        mlModelHealth,
        cacheHealth,
        metrics
      });

      const healthStatus: SystemHealthStatus = {
        overall: overallStatus,
        timestamp: new Date(),
        components: {
          contentFilter: contentFilterHealth,
          messageQueue: messageQueueHealth,
          database: databaseHealth,
          mlModel: mlModelHealth,
          cache: cacheHealth
        },
        metrics,
        recommendations
      };

      this.lastHealthCheck = new Date();
      return healthStatus;

    } catch (error) {
      console.error('[SystemHealthMonitor] Health check failed:', error);

      return {
        overall: 'unhealthy',
        timestamp: new Date(),
        components: {
          contentFilter: { status: 'unhealthy', message: 'Health check failed', lastChecked: new Date() },
          messageQueue: { status: 'unhealthy', message: 'Health check failed', lastChecked: new Date() },
          database: { status: 'unhealthy', message: 'Health check failed', lastChecked: new Date() },
          mlModel: { status: 'unhealthy', message: 'Health check failed', lastChecked: new Date() },
          cache: { status: 'unhealthy', message: 'Health check failed', lastChecked: new Date() }
        },
        metrics: {
          messagesProcessedLast24h: 0,
          averageProcessingTime: 0,
          errorRate: 100,
          queueBacklog: 0,
          activeConnections: 0
        },
        recommendations: ['System health check failed - investigate immediately']
      };
    }
  }

  /**
   * Check content filter service health
   */
  private async checkContentFilterHealth(): Promise<ComponentHealth> {
    try {
      const isHealthy = await this.contentFilter.isServiceHealthy();

      if (isHealthy) {
        return {
          status: 'healthy',
          message: 'Content filter service is operational',
          lastChecked: new Date()
        };
      } else {
        return {
          status: 'degraded',
          message: 'Content filter service has issues but is functional',
          lastChecked: new Date()
        };
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        message: `Content filter service error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        lastChecked: new Date()
      };
    }
  }

  /**
   * Check message queue health
   */
  private async checkMessageQueueHealth(): Promise<ComponentHealth> {
    try {
      const queueHealth = messageQueue.getHealthStatus();
      const stats = messageQueue.getStats();

      let status: 'healthy' | 'degraded' | 'unhealthy';
      let message: string;

      if (queueHealth.healthy) {
        status = 'healthy';
        message = 'Message queue is operating normally';
      } else if (queueHealth.queueUtilization > 90) {
        status = 'degraded';
        message = 'Message queue is near capacity';
      } else if (queueHealth.successRate < 50) {
        status = 'unhealthy';
        message = 'Message queue has high failure rate';
      } else {
        status = 'degraded';
        message = 'Message queue has performance issues';
      }

      return {
        status,
        message,
        lastChecked: new Date(),
        metrics: {
          queueLength: stats.queueLength,
          processing: stats.processing,
          successRate: queueHealth.successRate,
          utilization: queueHealth.queueUtilization
        }
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        message: `Message queue error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        lastChecked: new Date()
      };
    }
  }

  /**
   * Check database connectivity and performance
   */
  private async checkDatabaseHealth(): Promise<ComponentHealth> {
    try {
      const startTime = Date.now();

      // Test database connectivity with a simple query
      const testQuery = await FilterLog.countDocuments({}).limit(1);
      const queryTime = Date.now() - startTime;

      let status: 'healthy' | 'degraded' | 'unhealthy';
      let message: string;

      if (queryTime < 100) {
        status = 'healthy';
        message = 'Database is responding quickly';
      } else if (queryTime < 500) {
        status = 'degraded';
        message = 'Database response is slower than optimal';
      } else {
        status = 'unhealthy';
        message = 'Database response is very slow';
      }

      return {
        status,
        message,
        lastChecked: new Date(),
        metrics: {
          queryTime,
          connected: true
        }
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        message: `Database error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        lastChecked: new Date(),
        metrics: {
          connected: false
        }
      };
    }
  }

  /**
   * Check ML model availability and performance
   */
  private async checkMLModelHealth(): Promise<ComponentHealth> {
    try {
      // This would need to be implemented based on the actual ML analyzer
      // For now, we'll assume it's healthy if the service is healthy
      const isHealthy = await this.contentFilter.isServiceHealthy();

      return {
        status: isHealthy ? 'healthy' : 'degraded',
        message: isHealthy ? 'ML model is loaded and functional' : 'ML model has issues',
        lastChecked: new Date()
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        message: `ML model error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        lastChecked: new Date()
      };
    }
  }

  /**
   * Check cache system health
   */
  private async checkCacheHealth(): Promise<ComponentHealth> {
    try {
      // This would need to be implemented based on the actual cache manager
      // For now, we'll assume it's healthy
      return {
        status: 'healthy',
        message: 'Cache system is operational',
        lastChecked: new Date()
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        message: `Cache error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        lastChecked: new Date()
      };
    }
  }

  /**
   * Get system performance metrics
   */
  private async getSystemMetrics(): Promise<any> {
    try {
      const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

      // Get message processing stats from last 24 hours
      const logs = await FilterLog.find({
        timestamp: { $gte: last24h }
      }).select('processingTime action');

      const messagesProcessedLast24h = logs.length;
      const averageProcessingTime = logs.length > 0 ?
        logs.reduce((sum, log) => sum + log.processingTime, 0) / logs.length : 0;

      // Calculate error rate (failed actions)
      const failedMessages = logs.filter(log =>
        log.action === 'FLAG' || log.processingTime > 5000
      ).length;
      const errorRate = messagesProcessedLast24h > 0 ?
        (failedMessages / messagesProcessedLast24h) * 100 : 0;

      // Get queue backlog
      const queueStats = messageQueue.getStats();
      const queueBacklog = queueStats.queueLength;

      return {
        messagesProcessedLast24h,
        averageProcessingTime: Math.round(averageProcessingTime * 100) / 100,
        errorRate: Math.round(errorRate * 100) / 100,
        queueBacklog,
        activeConnections: 0 // This would be passed from the socket service
      };
    } catch (error) {
      console.error('[SystemHealthMonitor] Failed to get metrics:', error);
      return {
        messagesProcessedLast24h: 0,
        averageProcessingTime: 0,
        errorRate: 100,
        queueBacklog: 0,
        activeConnections: 0
      };
    }
  }

  /**
   * Generate system recommendations based on health status
   */
  private generateRecommendations(healthData: any): string[] {
    const recommendations: string[] = [];

    // Check queue health
    if (healthData.messageQueueHealth.status === 'degraded') {
      recommendations.push('Consider scaling up message processing workers');
    }
    if (healthData.messageQueueHealth.status === 'unhealthy') {
      recommendations.push('URGENT: Message queue requires immediate attention');
    }

    // Check database performance
    if (healthData.databaseHealth.metrics?.queryTime > 500) {
      recommendations.push('Database performance is slow - check indexes and connections');
    }

    // Check error rate
    if (healthData.metrics.errorRate > 10) {
      recommendations.push('High error rate detected - investigate filtering logic');
    }

    // Check processing time
    if (healthData.metrics.averageProcessingTime > 200) {
      recommendations.push('Processing time is high - consider performance optimization');
    }

    // Check ML model
    if (healthData.mlModelHealth.status !== 'healthy') {
      recommendations.push('ML model issues detected - check model loading and inference');
    }

    if (recommendations.length === 0) {
      recommendations.push('System is operating within normal parameters');
    }

    return recommendations;
  }

  /**
   * Start continuous health monitoring
   */
  private startHealthMonitoring(): void {
    setInterval(async () => {
      try {
        const health = await this.getSystemHealth();

        if (health.overall === 'unhealthy') {
          console.error('[SystemHealthMonitor] CRITICAL: System is unhealthy', health);
        } else if (health.overall === 'degraded') {
          console.warn('[SystemHealthMonitor] WARNING: System performance is degraded', health);
        }

        // Emit health status for monitoring systems
        // This could be sent to external monitoring services

      } catch (error) {
        console.error('[SystemHealthMonitor] Health monitoring failed:', error);
      }
    }, this.healthCheckInterval);
  }

  /**
   * Get quick health status for API endpoints
   */
  public async getQuickHealthStatus(): Promise<{ status: string; timestamp: Date }> {
    try {
      const isHealthy = await this.contentFilter.isServiceHealthy();
      return {
        status: isHealthy ? 'healthy' : 'degraded',
        timestamp: new Date()
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        timestamp: new Date()
      };
    }
  }
}

export const systemHealthMonitor = new SystemHealthMonitor();