/**
 * Real-Time Content Filter Monitoring System
 * Provides live monitoring and alerting for the content filtering system
 */

import { EventEmitter } from 'events';
import { FilterResult, MessageAnalysisRequest } from '../interfaces/DataInterfaces';

export interface RealTimeMetrics {
  timestamp: Date;
  messagesPerSecond: number;
  blockedPerSecond: number;
  blockRate: number;
  averageRiskScore: number;
  averageProcessingTime: number;
  activeUsers: number;
  topPatterns: { pattern: string; count: number }[];
  systemHealth: 'HEALTHY' | 'WARNING' | 'CRITICAL';
}

export interface AlertThresholds {
  blockRateThreshold: number; // Alert if block rate exceeds this %
  processingTimeThreshold: number; // Alert if avg processing time exceeds this ms
  riskScoreThreshold: number; // Alert if avg risk score exceeds this
  messagesPerSecondThreshold: number; // Alert if message rate exceeds this
}

export interface SystemAlert {
  id: string;
  type: 'PERFORMANCE' | 'SECURITY' | 'SYSTEM';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  message: string;
  timestamp: Date;
  metrics: Partial<RealTimeMetrics>;
  acknowledged: boolean;
}

export class RealTimeMonitor extends EventEmitter {
  private metrics: RealTimeMetrics;
  private messageBuffer: Array<{ timestamp: Date; blocked: boolean; riskScore: number; processingTime: number; patterns: string[] }> = [];
  private userActivity: Set<string> = new Set();
  private patternCounts: Map<string, number> = new Map();
  private alerts: SystemAlert[] = [];
  private thresholds: AlertThresholds;
  private monitoringInterval: NodeJS.Timeout | null = null;

  constructor(thresholds?: Partial<AlertThresholds>) {
    super();
    
    this.thresholds = {
      blockRateThreshold: 15, // Alert if >15% of messages are blocked
      processingTimeThreshold: 100, // Alert if avg processing time >100ms
      riskScoreThreshold: 40, // Alert if avg risk score >40
      messagesPerSecondThreshold: 50, // Alert if >50 messages/second
      ...thresholds
    };

    this.metrics = this.initializeMetrics();
    this.startMonitoring();
  }

  private initializeMetrics(): RealTimeMetrics {
    return {
      timestamp: new Date(),
      messagesPerSecond: 0,
      blockedPerSecond: 0,
      blockRate: 0,
      averageRiskScore: 0,
      averageProcessingTime: 0,
      activeUsers: 0,
      topPatterns: [],
      systemHealth: 'HEALTHY'
    };
  }

  /**
   * Record a message analysis result
   */
  recordAnalysis(request: MessageAnalysisRequest, result: FilterResult): void {
    const now = new Date();
    
    // Add to message buffer
    this.messageBuffer.push({
      timestamp: now,
      blocked: result.shouldBlock,
      riskScore: result.riskScore,
      processingTime: result.processingTime,
      patterns: result.detectedPatterns?.map(p => p.type) || []
    });

    // Track user activity
    this.userActivity.add(request.userId);

    // Count patterns
    result.detectedPatterns?.forEach(pattern => {
      const count = this.patternCounts.get(pattern.type) || 0;
      this.patternCounts.set(pattern.type, count + 1);
    });

    // Clean old data (keep last 60 seconds)
    const cutoff = new Date(now.getTime() - 60000);
    this.messageBuffer = this.messageBuffer.filter(msg => msg.timestamp > cutoff);

    // Emit real-time event
    this.emit('messageAnalyzed', {
      request,
      result,
      metrics: this.getCurrentMetrics()
    });
  }

  /**
   * Get current real-time metrics
   */
  getCurrentMetrics(): RealTimeMetrics {
    const now = new Date();
    const lastMinute = new Date(now.getTime() - 60000);
    
    // Filter messages from last minute
    const recentMessages = this.messageBuffer.filter(msg => msg.timestamp > lastMinute);
    
    if (recentMessages.length === 0) {
      return {
        ...this.metrics,
        timestamp: now,
        messagesPerSecond: 0,
        blockedPerSecond: 0,
        blockRate: 0,
        activeUsers: this.userActivity.size
      };
    }

    // Calculate metrics
    const messagesPerSecond = recentMessages.length / 60;
    const blockedMessages = recentMessages.filter(msg => msg.blocked);
    const blockedPerSecond = blockedMessages.length / 60;
    const blockRate = (blockedMessages.length / recentMessages.length) * 100;
    
    const totalRiskScore = recentMessages.reduce((sum, msg) => sum + msg.riskScore, 0);
    const averageRiskScore = totalRiskScore / recentMessages.length;
    
    const totalProcessingTime = recentMessages.reduce((sum, msg) => sum + msg.processingTime, 0);
    const averageProcessingTime = totalProcessingTime / recentMessages.length;

    // Get top patterns
    const patternCounts = new Map<string, number>();
    recentMessages.forEach(msg => {
      msg.patterns.forEach(pattern => {
        patternCounts.set(pattern, (patternCounts.get(pattern) || 0) + 1);
      });
    });

    const topPatterns = Array.from(patternCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([pattern, count]) => ({ pattern, count }));

    // Determine system health
    let systemHealth: 'HEALTHY' | 'WARNING' | 'CRITICAL' = 'HEALTHY';
    if (blockRate > this.thresholds.blockRateThreshold * 2 ||
        averageProcessingTime > this.thresholds.processingTimeThreshold * 2) {
      systemHealth = 'CRITICAL';
    } else if (blockRate > this.thresholds.blockRateThreshold ||
               averageProcessingTime > this.thresholds.processingTimeThreshold ||
               averageRiskScore > this.thresholds.riskScoreThreshold) {
      systemHealth = 'WARNING';
    }

    const metrics: RealTimeMetrics = {
      timestamp: now,
      messagesPerSecond,
      blockedPerSecond,
      blockRate,
      averageRiskScore,
      averageProcessingTime,
      activeUsers: this.userActivity.size,
      topPatterns,
      systemHealth
    };

    // Update stored metrics snapshot
    this.metrics = metrics;

    return metrics;
  }

  /**
   * Start a periodic monitoring loop that emits metrics events.
   */
  private startMonitoring(): void {
    if (this.monitoringInterval) return;
    this.monitoringInterval = setInterval(() => {
      try {
        const metrics = this.getCurrentMetrics();
        this.emit('metrics', metrics);
      } catch (e) {
        // swallow errors to keep interval running
      }
    }, 1000);
  }

  /**
   * Stop the monitoring loop.
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval as NodeJS.Timeout);
      this.monitoringInterval = null;
    }
  }
}