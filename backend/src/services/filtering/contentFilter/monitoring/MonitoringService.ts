import { ObjectId, Db, Collection } from 'mongodb';
import { getDatabase } from '../../../../config/database';
import { EventEmitter } from 'events';

export interface ViolationAlert {
  _id?: ObjectId;
  userId: string;
  alertType: 'HIGH_RISK_USER' | 'PATTERN_SPIKE' | 'SYSTEM_PERFORMANCE' | 'FALSE_POSITIVE_SPIKE';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  message: string;
  data: any;
  timestamp: Date;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  resolved: boolean;
  resolvedBy?: string;
  resolvedAt?: Date;
}

export interface SystemMetrics {
  _id?: ObjectId;
  timestamp: Date;
  metrics: {
    totalMessages: number;
    blockedMessages: number;
    flaggedUsers: number;
    averageProcessingTime: number;
    tier1ProcessingTime: number;
    tier2ProcessingTime: number;
    tier3ProcessingTime: number;
    mlModelAccuracy?: number;
    cacheHitRate: number;
    errorRate: number;
    activeUsers: number;
    concurrentAnalyses: number;
  };
  alerts: {
    performanceAlerts: number;
    riskAlerts: number;
    systemAlerts: number;
  };
}

export interface UserRiskMetrics {
  _id?: ObjectId;
  userId: string;
  timestamp: Date;
  riskScore: number;
  violationCount: number;
  recentViolations: number; // Last 24 hours
  escalationSpeed: 'VERY_FAST' | 'FAST' | 'MODERATE' | 'SLOW';
  patterns: {
    intentDetected: number;
    contactShared: number;
    obfuscationUsed: number;
  };
  accountStatus: string;
  flaggedForReview: boolean;
}

export interface DashboardData {
  overview: {
    totalMessages24h: number;
    blockedMessages24h: number;
    flaggedUsers24h: number;
    averageProcessingTime: number;
    systemHealth: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  };
  realTimeMetrics: {
    messagesPerMinute: number;
    blockedPerMinute: number;
    activeAlerts: number;
    processingQueue: number;
  };
  trends: {
    hourlyBlocked: number[];
    hourlyFlagged: number[];
    patternDistribution: { [key: string]: number };
  };
  topRiskUsers: UserRiskMetrics[];
  recentAlerts: ViolationAlert[];
}

export class MonitoringService extends EventEmitter {
  private db: Db | null = null;
  private alertsCollection: Collection<ViolationAlert> | null = null;
  private metricsCollection: Collection<SystemMetrics> | null = null;
  private userRiskCollection: Collection<UserRiskMetrics> | null = null;

  private initializeDatabase(): boolean {
    if (!this.db) {
      try {
        this.db = getDatabase();
        this.alertsCollection = this.db.collection<ViolationAlert>('violationAlerts');
        this.metricsCollection = this.db.collection<SystemMetrics>('systemMetrics');
        this.userRiskCollection = this.db.collection<UserRiskMetrics>('userRiskMetrics');
        return true;
      } catch (error) {
        console.warn('[MonitoringService] Database not ready, will retry later');
        return false;
      }
    }
    return true;
  }

  private metricsBuffer: SystemMetrics['metrics'] = {
    totalMessages: 0,
    blockedMessages: 0,
    flaggedUsers: 0,
    averageProcessingTime: 0,
    tier1ProcessingTime: 0,
    tier2ProcessingTime: 0,
    tier3ProcessingTime: 0,
    cacheHitRate: 0,
    errorRate: 0,
    activeUsers: 0,
    concurrentAnalyses: 0
  };

  private alertThresholds = {
    highRiskUserThreshold: 80,
    patternSpikeThreshold: 5, // 5x normal rate
    performanceThreshold: 500, // 500ms average
    errorRateThreshold: 0.05, // 5%
    falsePositiveThreshold: 0.1 // 10%
  };

  constructor() {
    super();
    this.initializeMonitoring();
  }

  /**
   * Record a message analysis event
   */
  async recordMessageAnalysis(data: {
    userId: string;
    riskScore: number;
    processingTime: number;
    tier: 1 | 2 | 3;
    blocked: boolean;
    patterns: string[];
    error?: string;
  }): Promise<void> {
    try {
      this.initializeDatabase();
      // Update metrics buffer
      this.metricsBuffer.totalMessages++;
      if (data.blocked) this.metricsBuffer.blockedMessages++;

      // Update processing time averages
      this.updateProcessingTimeMetrics(data.processingTime, data.tier);

      if (data.error) {
        this.metricsBuffer.errorRate =
          (this.metricsBuffer.errorRate * (this.metricsBuffer.totalMessages - 1) + 1) /
          this.metricsBuffer.totalMessages;
      }

      // Update user risk metrics
      await this.updateUserRiskMetrics(data.userId, data.riskScore, data.blocked, data.patterns);

      // Check for alerts
      await this.checkForAlerts(data);

      // Emit real-time event
      this.emit('messageAnalyzed', data);
    } catch (error) {
      console.error('Failed to record message analysis:', error);
    }
  }

  /**
   * Create an alert
   */
  async createAlert(alert: Omit<ViolationAlert, '_id' | 'timestamp' | 'acknowledged' | 'resolved'>): Promise<string> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const newAlert: ViolationAlert = {
      ...alert,
      timestamp: new Date(),
      acknowledged: false,
      resolved: false
    };

    const result = await this.alertsCollection!.insertOne(newAlert);

    // Emit alert event
    this.emit('alertCreated', newAlert);

    return result.insertedId.toString();
  }

  /**
   * Acknowledge an alert
   */
  async acknowledgeAlert(alertId: string, acknowledgedBy: string): Promise<boolean> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const result = await this.alertsCollection!.updateOne(
      { _id: new ObjectId(alertId) },
      {
        $set: {
          acknowledged: true,
          acknowledgedBy,
          acknowledgedAt: new Date()
        }
      }
    );

    if (result.modifiedCount > 0) {
      this.emit('alertAcknowledged', { alertId, acknowledgedBy });
    }

    return result.modifiedCount > 0;
  }

  /**
   * Resolve an alert
   */
  async resolveAlert(alertId: string, resolvedBy: string): Promise<boolean> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const result = await this.alertsCollection!.updateOne(
      { _id: new ObjectId(alertId) },
      {
        $set: {
          resolved: true,
          resolvedBy,
          resolvedAt: new Date()
        }
      }
    );

    if (result.modifiedCount > 0) {
      this.emit('alertResolved', { alertId, resolvedBy });
    }

    return result.modifiedCount > 0;
  }

  /**
   * Get active alerts
   */
  async getActiveAlerts(limit: number = 50): Promise<ViolationAlert[]> {
    if (!this.initializeDatabase()) {
      return [];
    }

    return await this.alertsCollection!
      .find({ resolved: false })
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
  }

  /**
   * Get dashboard data
   */
  async getDashboardData(): Promise<DashboardData> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Get 24h metrics
    const recentMetrics = await this.metricsCollection!
      .find({ timestamp: { $gte: yesterday } })
      .sort({ timestamp: -1 })
      .toArray();

    // Calculate overview
    const overview = this.calculateOverview(recentMetrics);

    // Get real-time metrics
    const realTimeMetrics = this.calculateRealTimeMetrics();

    // Get trends
    const trends = await this.calculateTrends(recentMetrics);

    // Get top risk users
    const topRiskUsers = await this.getTopRiskUsers(10);

    // Get recent alerts
    const recentAlerts = await this.alertsCollection!
      .find({})
      .sort({ timestamp: -1 })
      .limit(10)
      .toArray();

    return {
      overview,
      realTimeMetrics,
      trends,
      topRiskUsers,
      recentAlerts
    };
  }

  /**
   * Get system performance metrics
   */
  async getPerformanceMetrics(hours: number = 24): Promise<SystemMetrics[]> {
    if (!this.initializeDatabase()) {
      return [];
    }

    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    return await this.metricsCollection!
      .find({ timestamp: { $gte: since } })
      .sort({ timestamp: -1 })
      .toArray();
  }

  /**
   * Get user risk analysis
   */
  async getUserRiskAnalysis(userId: string): Promise<UserRiskMetrics | null> {
    if (!this.initializeDatabase()) {
      return null;
    }

    return await this.userRiskCollection!.findOne(
      { userId },
      { sort: { timestamp: -1 } }
    );
  }

  /**
   * Get high-risk users
   */
  async getHighRiskUsers(limit: number = 20): Promise<UserRiskMetrics[]> {
    if (!this.initializeDatabase()) {
      return [];
    }

    return await this.userRiskCollection!
      .find({ riskScore: { $gte: this.alertThresholds.highRiskUserThreshold } })
      .sort({ riskScore: -1, timestamp: -1 })
      .limit(limit)
      .toArray();
  }

  /**
   * Update alert thresholds
   */
  updateAlertThresholds(thresholds: Partial<typeof this.alertThresholds>): void {
    this.alertThresholds = { ...this.alertThresholds, ...thresholds };
  }

  /**
   * Get alert statistics
   */
  async getAlertStatistics(days: number = 7): Promise<{
    totalAlerts: number;
    alertsByType: { [key: string]: number };
    alertsBySeverity: { [key: string]: number };
    averageResolutionTime: number;
    acknowledgedRate: number;
  }> {
    if (!this.initializeDatabase()) {
      return {
        totalAlerts: 0,
        alertsByType: {},
        alertsBySeverity: {},
        averageResolutionTime: 0,
        acknowledgedRate: 0
      };
    }

    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const alerts = await this.alertsCollection!
      .find({ timestamp: { $gte: since } })
      .toArray();

    const alertsByType: { [key: string]: number } = {};
    const alertsBySeverity: { [key: string]: number } = {};
    let totalResolutionTime = 0;
    let resolvedCount = 0;
    let acknowledgedCount = 0;

    alerts.forEach((alert: ViolationAlert) => {
      // Count by type
      alertsByType[alert.alertType] = (alertsByType[alert.alertType] || 0) + 1;

      // Count by severity
      alertsBySeverity[alert.severity] = (alertsBySeverity[alert.severity] || 0) + 1;

      // Calculate resolution time
      if (alert.resolved && alert.resolvedAt) {
        const resolutionTime = alert.resolvedAt.getTime() - alert.timestamp.getTime();
        totalResolutionTime += resolutionTime;
        resolvedCount++;
      }

      // Count acknowledged
      if (alert.acknowledged) {
        acknowledgedCount++;
      }
    });

    return {
      totalAlerts: alerts.length,
      alertsByType,
      alertsBySeverity,
      averageResolutionTime: resolvedCount > 0 ? totalResolutionTime / resolvedCount : 0,
      acknowledgedRate: alerts.length > 0 ? acknowledgedCount / alerts.length : 0
    };
  }

  /**
   * Initialize monitoring system
   */
  private async initializeMonitoring(): Promise<void> {
    // Start metrics collection interval
    setInterval(() => {
      this.flushMetrics();
    }, 60000); // Every minute

    // Start alert checking interval
    setInterval(() => {
      this.checkSystemHealth();
    }, 30000); // Every 30 seconds

    console.log('Content filter monitoring system initialized');
  }

  /**
   * Update processing time metrics
   */
  private updateProcessingTimeMetrics(processingTime: number, tier: 1 | 2 | 3): void {
    const totalMessages = this.metricsBuffer.totalMessages;

    // Update average processing time
    this.metricsBuffer.averageProcessingTime =
      (this.metricsBuffer.averageProcessingTime * (totalMessages - 1) + processingTime) / totalMessages;

    // Update tier-specific processing time
    switch (tier) {
      case 1:
        this.metricsBuffer.tier1ProcessingTime =
          (this.metricsBuffer.tier1ProcessingTime * (totalMessages - 1) + processingTime) / totalMessages;
        break;
      case 2:
        this.metricsBuffer.tier2ProcessingTime =
          (this.metricsBuffer.tier2ProcessingTime * (totalMessages - 1) + processingTime) / totalMessages;
        break;
      case 3:
        this.metricsBuffer.tier3ProcessingTime =
          (this.metricsBuffer.tier3ProcessingTime * (totalMessages - 1) + processingTime) / totalMessages;
        break;
    }
  }

  /**
   * Update user risk metrics
   */
  private async updateUserRiskMetrics(
    userId: string,
    riskScore: number,
    blocked: boolean,
    patterns: string[]
  ): Promise<void> {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Get existing user metrics
    const existingMetrics = await this.userRiskCollection!.findOne({ userId });

    // Count recent violations
    const recentViolations = blocked ? (existingMetrics?.recentViolations || 0) + 1 : 0;

    const userMetrics: UserRiskMetrics = {
      userId,
      timestamp: now,
      riskScore,
      violationCount: (existingMetrics?.violationCount || 0) + (blocked ? 1 : 0),
      recentViolations,
      escalationSpeed: this.calculateEscalationSpeed(patterns, riskScore),
      patterns: {
        intentDetected: patterns.filter(p => p.includes('intent')).length,
        contactShared: patterns.filter(p => p.includes('contact')).length,
        obfuscationUsed: patterns.filter(p => p.includes('obfuscation')).length
      },
      accountStatus: this.determineAccountStatus(riskScore, recentViolations),
      flaggedForReview: riskScore >= this.alertThresholds.highRiskUserThreshold
    };

    await this.userRiskCollection!.replaceOne(
      { userId },
      userMetrics,
      { upsert: true }
    );
  }

  /**
   * Check for alerts based on analysis data
   */
  private async checkForAlerts(data: {
    userId: string;
    riskScore: number;
    processingTime: number;
    tier: 1 | 2 | 3;
    blocked: boolean;
    patterns: string[];
    error?: string;
  }): Promise<void> {
    // High risk user alert
    if (data.riskScore >= this.alertThresholds.highRiskUserThreshold) {
      await this.createAlert({
        userId: data.userId,
        alertType: 'HIGH_RISK_USER',
        severity: data.riskScore >= 90 ? 'CRITICAL' : 'HIGH',
        message: `User ${data.userId} has high risk score: ${data.riskScore}`,
        data: { riskScore: data.riskScore, patterns: data.patterns }
      });
    }

    // Performance alert
    if (data.processingTime > this.alertThresholds.performanceThreshold) {
      await this.createAlert({
        userId: data.userId,
        alertType: 'SYSTEM_PERFORMANCE',
        severity: 'MEDIUM',
        message: `Slow processing time: ${data.processingTime}ms`,
        data: { processingTime: data.processingTime, tier: data.tier }
      });
    }
  }

  /**
   * Check overall system health
   */
  private async checkSystemHealth(): Promise<void> {
    // Check error rate
    if (this.metricsBuffer.errorRate > this.alertThresholds.errorRateThreshold) {
      await this.createAlert({
        userId: 'system',
        alertType: 'SYSTEM_PERFORMANCE',
        severity: 'HIGH',
        message: `High error rate: ${(this.metricsBuffer.errorRate * 100).toFixed(2)}%`,
        data: { errorRate: this.metricsBuffer.errorRate }
      });
    }

    // Check average processing time
    if (this.metricsBuffer.averageProcessingTime > this.alertThresholds.performanceThreshold) {
      await this.createAlert({
        userId: 'system',
        alertType: 'SYSTEM_PERFORMANCE',
        severity: 'MEDIUM',
        message: `High average processing time: ${this.metricsBuffer.averageProcessingTime.toFixed(2)}ms`,
        data: { averageProcessingTime: this.metricsBuffer.averageProcessingTime }
      });
    }
  }

  /**
   * Flush metrics to database
   */
  private async flushMetrics(): Promise<void> {
    if (this.metricsBuffer.totalMessages === 0) return;

    const metrics: SystemMetrics = {
      timestamp: new Date(),
      metrics: { ...this.metricsBuffer },
      alerts: {
        performanceAlerts: 0, // Would be calculated from recent alerts
        riskAlerts: 0,
        systemAlerts: 0
      }
    };

    await this.metricsCollection!.insertOne(metrics);

    // Reset buffer
    this.metricsBuffer = {
      totalMessages: 0,
      blockedMessages: 0,
      flaggedUsers: 0,
      averageProcessingTime: 0,
      tier1ProcessingTime: 0,
      tier2ProcessingTime: 0,
      tier3ProcessingTime: 0,
      cacheHitRate: 0,
      errorRate: 0,
      activeUsers: 0,
      concurrentAnalyses: 0
    };
  }

  /**
   * Calculate overview metrics
   */
  private calculateOverview(metrics: SystemMetrics[]): DashboardData['overview'] {
    if (metrics.length === 0) {
      return {
        totalMessages24h: 0,
        blockedMessages24h: 0,
        flaggedUsers24h: 0,
        averageProcessingTime: 0,
        systemHealth: 'HEALTHY'
      };
    }

    const totals = metrics.reduce((acc, m) => ({
      totalMessages: acc.totalMessages + m.metrics.totalMessages,
      blockedMessages: acc.blockedMessages + m.metrics.blockedMessages,
      flaggedUsers: acc.flaggedUsers + m.metrics.flaggedUsers,
      processingTime: acc.processingTime + m.metrics.averageProcessingTime
    }), { totalMessages: 0, blockedMessages: 0, flaggedUsers: 0, processingTime: 0 });

    const avgProcessingTime = totals.processingTime / metrics.length;
    const systemHealth = this.determineSystemHealth(avgProcessingTime, metrics);

    return {
      totalMessages24h: totals.totalMessages,
      blockedMessages24h: totals.blockedMessages,
      flaggedUsers24h: totals.flaggedUsers,
      averageProcessingTime: avgProcessingTime,
      systemHealth
    };
  }

  /**
   * Calculate real-time metrics
   */
  private calculateRealTimeMetrics(): DashboardData['realTimeMetrics'] {
    return {
      messagesPerMinute: this.metricsBuffer.totalMessages,
      blockedPerMinute: this.metricsBuffer.blockedMessages,
      activeAlerts: 0, // Would be calculated from active alerts
      processingQueue: this.metricsBuffer.concurrentAnalyses
    };
  }

  /**
   * Calculate trends
   */
  private async calculateTrends(metrics: SystemMetrics[]): Promise<DashboardData['trends']> {
    const hourlyBlocked = new Array(24).fill(0);
    const hourlyFlagged = new Array(24).fill(0);
    const patternDistribution: { [key: string]: number } = {};

    // This would be implemented with more detailed data collection
    return {
      hourlyBlocked,
      hourlyFlagged,
      patternDistribution
    };
  }

  /**
   * Get top risk users
   */
  private async getTopRiskUsers(limit: number): Promise<UserRiskMetrics[]> {
    if (!this.initializeDatabase()) {
      return [];
    }

    return await this.userRiskCollection!
      .find({})
      .sort({ riskScore: -1, timestamp: -1 })
      .limit(limit)
      .toArray();
  }

  /**
   * Calculate escalation speed
   */
  private calculateEscalationSpeed(patterns: string[], riskScore: number): UserRiskMetrics['escalationSpeed'] {
    if (riskScore >= 80) return 'VERY_FAST';
    if (riskScore >= 60) return 'FAST';
    if (riskScore >= 40) return 'MODERATE';
    return 'SLOW';
  }

  /**
   * Determine account status
   */
  private determineAccountStatus(riskScore: number, recentViolations: number): string {
    if (riskScore >= 80 || recentViolations >= 5) return 'FLAGGED';
    if (riskScore >= 60 || recentViolations >= 3) return 'WARNED';
    return 'ACTIVE';
  }

  /**
   * Determine system health
   */
  private determineSystemHealth(avgProcessingTime: number, metrics: SystemMetrics[]): DashboardData['overview']['systemHealth'] {
    if (avgProcessingTime > 1000) return 'CRITICAL';
    if (avgProcessingTime > 500) return 'WARNING';
    return 'HEALTHY';
  }
}

export default MonitoringService;