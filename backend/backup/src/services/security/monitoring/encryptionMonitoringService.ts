import { EventEmitter } from 'events';

export interface EncryptionMetrics {
  totalEncryptions: number;
  totalDecryptions: number;
  encryptionErrors: number;
  decryptionErrors: number;
  averageEncryptionTime: number;
  averageDecryptionTime: number;
  keyRotations: number;
  activeKeys: number;
  lastKeyRotation: Date | null;
  throughputPerSecond: number;
  memoryUsage: number;
}

export interface PerformanceSample {
  operation: 'encrypt' | 'decrypt';
  duration: number;
  payloadSize: number;
  timestamp: Date;
  success: boolean;
  error?: string;
}

export interface AlertThreshold {
  metric: keyof EncryptionMetrics;
  threshold: number;
  comparison: 'greater' | 'less' | 'equal';
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface EncryptionAlert {
  id: string;
  metric: string;
  currentValue: number;
  threshold: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  timestamp: Date;
  resolved: boolean;
}

/**
 * Service for monitoring encryption performance and health
 */
export class EncryptionMonitoringService extends EventEmitter {
  private metrics: EncryptionMetrics;
  private performanceSamples: PerformanceSample[] = [];
  private alertThresholds: AlertThreshold[] = [];
  private activeAlerts: Map<string, EncryptionAlert> = new Map();
  private maxSamples: number = 10000;
  private monitoringInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.metrics = this.initializeMetrics();
    this.setupDefaultThresholds();
    this.startMonitoring();
  }

  /**
   * Initialize metrics with default values
   */
  private initializeMetrics(): EncryptionMetrics {
    return {
      totalEncryptions: 0,
      totalDecryptions: 0,
      encryptionErrors: 0,
      decryptionErrors: 0,
      averageEncryptionTime: 0,
      averageDecryptionTime: 0,
      keyRotations: 0,
      activeKeys: 0,
      lastKeyRotation: null,
      throughputPerSecond: 0,
      memoryUsage: 0
    };
  }

  /**
   * Set up default alert thresholds
   */
  private setupDefaultThresholds(): void {
    this.alertThresholds = [
      {
        metric: 'averageEncryptionTime',
        threshold: 100, // 100ms
        comparison: 'greater',
        severity: 'medium'
      },
      {
        metric: 'averageDecryptionTime',
        threshold: 100, // 100ms
        comparison: 'greater',
        severity: 'medium'
      },
      {
        metric: 'encryptionErrors',
        threshold: 10, // 10 errors
        comparison: 'greater',
        severity: 'high'
      },
      {
        metric: 'decryptionErrors',
        threshold: 10, // 10 errors
        comparison: 'greater',
        severity: 'high'
      },
      {
        metric: 'throughputPerSecond',
        threshold: 10, // 10 ops/sec minimum
        comparison: 'less',
        severity: 'medium'
      },
      {
        metric: 'memoryUsage',
        threshold: 100 * 1024 * 1024, // 100MB
        comparison: 'greater',
        severity: 'high'
      }
    ];
  }

  /**
   * Record encryption operation performance
   */
  recordEncryption(duration: number, payloadSize: number, success: boolean, error?: string): void {
    const sample: PerformanceSample = {
      operation: 'encrypt',
      duration,
      payloadSize,
      timestamp: new Date(),
      success,
      error
    };

    this.performanceSamples.push(sample);
    this.trimSamples();

    if (success) {
      this.metrics.totalEncryptions++;
    } else {
      this.metrics.encryptionErrors++;
    }

    this.updateAverageEncryptionTime();
    this.emit('encryptionRecorded', sample);
  }

  /**
   * Record decryption operation performance
   */
  recordDecryption(duration: number, payloadSize: number, success: boolean, error?: string): void {
    const sample: PerformanceSample = {
      operation: 'decrypt',
      duration,
      payloadSize,
      timestamp: new Date(),
      success,
      error
    };

    this.performanceSamples.push(sample);
    this.trimSamples();

    if (success) {
      this.metrics.totalDecryptions++;
    } else {
      this.metrics.decryptionErrors++;
    }

    this.updateAverageDecryptionTime();
    this.emit('decryptionRecorded', sample);
  }

  /**
   * Record key rotation event
   */
  recordKeyRotation(activeKeys: number): void {
    this.metrics.keyRotations++;
    this.metrics.activeKeys = activeKeys;
    this.metrics.lastKeyRotation = new Date();
    
    this.emit('keyRotationRecorded', {
      timestamp: this.metrics.lastKeyRotation,
      activeKeys
    });
  }

  /**
   * Update average encryption time
   */
  private updateAverageEncryptionTime(): void {
    const encryptionSamples = this.performanceSamples
      .filter(s => s.operation === 'encrypt' && s.success)
      .slice(-1000); // Last 1000 samples

    if (encryptionSamples.length > 0) {
      const totalTime = encryptionSamples.reduce((sum, sample) => sum + sample.duration, 0);
      this.metrics.averageEncryptionTime = totalTime / encryptionSamples.length;
    }
  }

  /**
   * Update average decryption time
   */
  private updateAverageDecryptionTime(): void {
    const decryptionSamples = this.performanceSamples
      .filter(s => s.operation === 'decrypt' && s.success)
      .slice(-1000); // Last 1000 samples

    if (decryptionSamples.length > 0) {
      const totalTime = decryptionSamples.reduce((sum, sample) => sum + sample.duration, 0);
      this.metrics.averageDecryptionTime = totalTime / decryptionSamples.length;
    }
  }

  /**
   * Calculate throughput per second
   */
  private calculateThroughput(): void {
    const now = new Date();
    const oneSecondAgo = new Date(now.getTime() - 1000);
    
    const recentSamples = this.performanceSamples.filter(
      sample => sample.timestamp >= oneSecondAgo && sample.success
    );
    
    this.metrics.throughputPerSecond = recentSamples.length;
  }

  /**
   * Update memory usage
   */
  private updateMemoryUsage(): void {
    const memoryUsage = process.memoryUsage();
    this.metrics.memoryUsage = memoryUsage.heapUsed;
  }

  /**
   * Trim performance samples to prevent memory leaks
   */
  private trimSamples(): void {
    if (this.performanceSamples.length > this.maxSamples) {
      this.performanceSamples = this.performanceSamples.slice(-this.maxSamples);
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): EncryptionMetrics {
    return { ...this.metrics };
  }

  /**
   * Get performance samples within time range
   */
  getPerformanceSamples(startTime?: Date, endTime?: Date): PerformanceSample[] {
    let samples = this.performanceSamples;

    if (startTime) {
      samples = samples.filter(sample => sample.timestamp >= startTime);
    }

    if (endTime) {
      samples = samples.filter(sample => sample.timestamp <= endTime);
    }

    return samples;
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats(timeRange?: { start: Date; end: Date }): {
    encryption: {
      count: number;
      averageTime: number;
      minTime: number;
      maxTime: number;
      errorRate: number;
    };
    decryption: {
      count: number;
      averageTime: number;
      minTime: number;
      maxTime: number;
      errorRate: number;
    };
    throughput: {
      operationsPerSecond: number;
      peakThroughput: number;
    };
  } {
    let samples = this.performanceSamples;

    if (timeRange) {
      samples = samples.filter(
        sample => sample.timestamp >= timeRange.start && sample.timestamp <= timeRange.end
      );
    }

    const encryptionSamples = samples.filter(s => s.operation === 'encrypt');
    const decryptionSamples = samples.filter(s => s.operation === 'decrypt');
    const successfulEncryptions = encryptionSamples.filter(s => s.success);
    const successfulDecryptions = decryptionSamples.filter(s => s.success);

    return {
      encryption: {
        count: encryptionSamples.length,
        averageTime: successfulEncryptions.length > 0 
          ? successfulEncryptions.reduce((sum, s) => sum + s.duration, 0) / successfulEncryptions.length 
          : 0,
        minTime: successfulEncryptions.length > 0 
          ? Math.min(...successfulEncryptions.map(s => s.duration)) 
          : 0,
        maxTime: successfulEncryptions.length > 0 
          ? Math.max(...successfulEncryptions.map(s => s.duration)) 
          : 0,
        errorRate: encryptionSamples.length > 0 
          ? (encryptionSamples.length - successfulEncryptions.length) / encryptionSamples.length 
          : 0
      },
      decryption: {
        count: decryptionSamples.length,
        averageTime: successfulDecryptions.length > 0 
          ? successfulDecryptions.reduce((sum, s) => sum + s.duration, 0) / successfulDecryptions.length 
          : 0,
        minTime: successfulDecryptions.length > 0 
          ? Math.min(...successfulDecryptions.map(s => s.duration)) 
          : 0,
        maxTime: successfulDecryptions.length > 0 
          ? Math.max(...successfulDecryptions.map(s => s.duration)) 
          : 0,
        errorRate: decryptionSamples.length > 0 
          ? (decryptionSamples.length - successfulDecryptions.length) / decryptionSamples.length 
          : 0
      },
      throughput: {
        operationsPerSecond: this.metrics.throughputPerSecond,
        peakThroughput: this.calculatePeakThroughput(samples)
      }
    };
  }

  /**
   * Calculate peak throughput from samples
   */
  private calculatePeakThroughput(samples: PerformanceSample[]): number {
    if (samples.length === 0) return 0;

    const timeWindows = new Map<number, number>();
    
    samples.forEach(sample => {
      const windowStart = Math.floor(sample.timestamp.getTime() / 1000) * 1000;
      timeWindows.set(windowStart, (timeWindows.get(windowStart) || 0) + 1);
    });

    return Math.max(...Array.from(timeWindows.values()));
  }

  /**
   * Add custom alert threshold
   */
  addAlertThreshold(threshold: AlertThreshold): void {
    this.alertThresholds.push(threshold);
  }

  /**
   * Remove alert threshold
   */
  removeAlertThreshold(metric: keyof EncryptionMetrics): void {
    this.alertThresholds = this.alertThresholds.filter(t => t.metric !== metric);
  }

  /**
   * Check for threshold violations and create alerts
   */
  private checkThresholds(): void {
    this.alertThresholds.forEach(threshold => {
      const currentValue = this.metrics[threshold.metric] as number;
      const alertKey = `${threshold.metric}_${threshold.threshold}`;
      
      let shouldAlert = false;
      
      switch (threshold.comparison) {
        case 'greater':
          shouldAlert = currentValue > threshold.threshold;
          break;
        case 'less':
          shouldAlert = currentValue < threshold.threshold;
          break;
        case 'equal':
          shouldAlert = currentValue === threshold.threshold;
          break;
      }

      if (shouldAlert && !this.activeAlerts.has(alertKey)) {
        const alert: EncryptionAlert = {
          id: alertKey,
          metric: threshold.metric,
          currentValue,
          threshold: threshold.threshold,
          severity: threshold.severity,
          message: `${threshold.metric} ${threshold.comparison} ${threshold.threshold} (current: ${currentValue})`,
          timestamp: new Date(),
          resolved: false
        };

        this.activeAlerts.set(alertKey, alert);
        this.emit('alert', alert);
      } else if (!shouldAlert && this.activeAlerts.has(alertKey)) {
        const alert = this.activeAlerts.get(alertKey)!;
        alert.resolved = true;
        this.activeAlerts.delete(alertKey);
        this.emit('alertResolved', alert);
      }
    });
  }

  /**
   * Get active alerts
   */
  getActiveAlerts(): EncryptionAlert[] {
    return Array.from(this.activeAlerts.values());
  }

  /**
   * Clear all alerts
   */
  clearAlerts(): void {
    this.activeAlerts.clear();
  }

  /**
   * Start monitoring loop
   */
  private startMonitoring(): void {
    this.monitoringInterval = setInterval(() => {
      this.calculateThroughput();
      this.updateMemoryUsage();
      this.checkThresholds();
      this.emit('metricsUpdated', this.metrics);
    }, 1000); // Update every second
  }

  /**
   * Stop monitoring
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }

  /**
   * Reset all metrics
   */
  resetMetrics(): void {
    this.metrics = this.initializeMetrics();
    this.performanceSamples = [];
    this.activeAlerts.clear();
    this.emit('metricsReset');
  }

  /**
   * Export metrics for external monitoring systems
   */
  exportMetrics(): {
    timestamp: string;
    metrics: EncryptionMetrics;
    samples: PerformanceSample[];
    alerts: EncryptionAlert[];
  } {
    return {
      timestamp: new Date().toISOString(),
      metrics: this.getMetrics(),
      samples: this.performanceSamples.slice(-100), // Last 100 samples
      alerts: this.getActiveAlerts()
    };
  }

  /**
   * Generate health report
   */
  generateHealthReport(): {
    status: 'healthy' | 'warning' | 'critical';
    score: number;
    issues: string[];
    recommendations: string[];
  } {
    const issues: string[] = [];
    const recommendations: string[] = [];
    let score = 100;

    // Check error rates
    const totalOperations = this.metrics.totalEncryptions + this.metrics.totalDecryptions;
    const totalErrors = this.metrics.encryptionErrors + this.metrics.decryptionErrors;
    const errorRate = totalOperations > 0 ? totalErrors / totalOperations : 0;

    if (errorRate > 0.05) { // 5% error rate
      issues.push(`High error rate: ${(errorRate * 100).toFixed(2)}%`);
      recommendations.push('Investigate encryption/decryption failures');
      score -= 30;
    } else if (errorRate > 0.01) { // 1% error rate
      issues.push(`Elevated error rate: ${(errorRate * 100).toFixed(2)}%`);
      recommendations.push('Monitor encryption errors closely');
      score -= 10;
    }

    // Check performance
    if (this.metrics.averageEncryptionTime > 100) {
      issues.push(`Slow encryption: ${this.metrics.averageEncryptionTime.toFixed(2)}ms average`);
      recommendations.push('Optimize encryption performance or increase resources');
      score -= 20;
    }

    if (this.metrics.averageDecryptionTime > 100) {
      issues.push(`Slow decryption: ${this.metrics.averageDecryptionTime.toFixed(2)}ms average`);
      recommendations.push('Optimize decryption performance or increase resources');
      score -= 20;
    }

    // Check throughput
    if (this.metrics.throughputPerSecond < 10) {
      issues.push(`Low throughput: ${this.metrics.throughputPerSecond} ops/sec`);
      recommendations.push('Investigate performance bottlenecks');
      score -= 15;
    }

    // Check memory usage
    const memoryUsageMB = this.metrics.memoryUsage / (1024 * 1024);
    if (memoryUsageMB > 100) {
      issues.push(`High memory usage: ${memoryUsageMB.toFixed(2)}MB`);
      recommendations.push('Monitor for memory leaks and optimize key storage');
      score -= 15;
    }

    // Check key rotation
    if (this.metrics.lastKeyRotation) {
      const timeSinceRotation = Date.now() - this.metrics.lastKeyRotation.getTime();
      const hoursSinceRotation = timeSinceRotation / (1000 * 60 * 60);
      
      if (hoursSinceRotation > 48) { // 48 hours
        issues.push(`Key rotation overdue: ${hoursSinceRotation.toFixed(1)} hours ago`);
        recommendations.push('Check key rotation mechanism');
        score -= 25;
      }
    }

    let status: 'healthy' | 'warning' | 'critical';
    if (score >= 80) {
      status = 'healthy';
    } else if (score >= 60) {
      status = 'warning';
    } else {
      status = 'critical';
    }

    return {
      status,
      score: Math.max(0, score),
      issues,
      recommendations
    };
  }
}

// Singleton instance
export const encryptionMonitoringService = new EncryptionMonitoringService();