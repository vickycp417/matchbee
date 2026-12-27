import { EncryptionMonitoringService, EncryptionAlert } from '../../services/security/monitoring/encryptionMonitoringService';

describe('Encryption Monitoring Service', () => {
  let monitoringService: EncryptionMonitoringService;

  beforeEach(() => {
    monitoringService = new EncryptionMonitoringService();
  });

  afterEach(() => {
    monitoringService.stopMonitoring();
  });

  describe('Metrics Recording', () => {
    test('should record encryption operations', () => {
      monitoringService.recordEncryption(50, 1024, true);
      monitoringService.recordEncryption(75, 2048, true);
      monitoringService.recordEncryption(100, 512, false, 'Key not found');

      const metrics = monitoringService.getMetrics();
      
      expect(metrics.totalEncryptions).toBe(2);
      expect(metrics.encryptionErrors).toBe(1);
      expect(metrics.averageEncryptionTime).toBeCloseTo(62.5, 1); // (50 + 75) / 2
    });

    test('should record decryption operations', () => {
      monitoringService.recordDecryption(30, 1024, true);
      monitoringService.recordDecryption(45, 2048, true);
      monitoringService.recordDecryption(60, 512, false, 'Invalid signature');

      const metrics = monitoringService.getMetrics();
      
      expect(metrics.totalDecryptions).toBe(2);
      expect(metrics.decryptionErrors).toBe(1);
      expect(metrics.averageDecryptionTime).toBeCloseTo(37.5, 1); // (30 + 45) / 2
    });

    test('should record key rotation events', () => {
      monitoringService.recordKeyRotation(3);
      monitoringService.recordKeyRotation(4);

      const metrics = monitoringService.getMetrics();
      
      expect(metrics.keyRotations).toBe(2);
      expect(metrics.activeKeys).toBe(4);
      expect(metrics.lastKeyRotation).toBeInstanceOf(Date);
    });

    test('should emit events when operations are recorded', (done) => {
      let eventCount = 0;

      monitoringService.on('encryptionRecorded', (sample) => {
        expect(sample.operation).toBe('encrypt');
        expect(sample.duration).toBe(50);
        expect(sample.success).toBe(true);
        eventCount++;
      });

      monitoringService.on('decryptionRecorded', (sample) => {
        expect(sample.operation).toBe('decrypt');
        expect(sample.duration).toBe(30);
        expect(sample.success).toBe(true);
        eventCount++;
      });

      monitoringService.on('keyRotationRecorded', (event) => {
        expect(event.activeKeys).toBe(2);
        eventCount++;
        
        if (eventCount === 3) {
          done();
        }
      });

      monitoringService.recordEncryption(50, 1024, true);
      monitoringService.recordDecryption(30, 1024, true);
      monitoringService.recordKeyRotation(2);
    });
  });

  describe('Performance Statistics', () => {
    beforeEach(() => {
      // Add sample data
      monitoringService.recordEncryption(50, 1024, true);
      monitoringService.recordEncryption(75, 2048, true);
      monitoringService.recordEncryption(100, 512, false, 'Error');
      monitoringService.recordDecryption(30, 1024, true);
      monitoringService.recordDecryption(45, 2048, true);
      monitoringService.recordDecryption(60, 512, false, 'Error');
    });

    test('should calculate performance statistics', () => {
      const stats = monitoringService.getPerformanceStats();

      expect(stats.encryption.count).toBe(3);
      expect(stats.encryption.averageTime).toBeCloseTo(62.5, 1);
      expect(stats.encryption.minTime).toBe(50);
      expect(stats.encryption.maxTime).toBe(75);
      expect(stats.encryption.errorRate).toBeCloseTo(0.333, 2);

      expect(stats.decryption.count).toBe(3);
      expect(stats.decryption.averageTime).toBeCloseTo(37.5, 1);
      expect(stats.decryption.minTime).toBe(30);
      expect(stats.decryption.maxTime).toBe(45);
      expect(stats.decryption.errorRate).toBeCloseTo(0.333, 2);
    });

    test('should filter statistics by time range', () => {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

      const stats = monitoringService.getPerformanceStats({
        start: oneHourAgo,
        end: now
      });

      // All samples should be within the time range
      expect(stats.encryption.count).toBe(3);
      expect(stats.decryption.count).toBe(3);
    });

    test('should get performance samples within time range', () => {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

      const samples = monitoringService.getPerformanceSamples(oneHourAgo, now);
      
      expect(samples.length).toBe(6); // 3 encryption + 3 decryption
      samples.forEach(sample => {
        expect(sample.timestamp.getTime()).toBeGreaterThanOrEqual(oneHourAgo.getTime());
        expect(sample.timestamp.getTime()).toBeLessThanOrEqual(now.getTime());
      });
    });
  });

  describe('Alert System', () => {
    test('should trigger alerts when thresholds are exceeded', (done) => {
      monitoringService.addAlertThreshold({
        metric: 'encryptionErrors',
        threshold: 2,
        comparison: 'greater',
        severity: 'high'
      });

      monitoringService.on('alert', (alert: EncryptionAlert) => {
        expect(alert.metric).toBe('encryptionErrors');
        expect(alert.severity).toBe('high');
        expect(alert.currentValue).toBe(3);
        expect(alert.threshold).toBe(2);
        expect(alert.resolved).toBe(false);
        done();
      });

      // Generate enough errors to trigger alert
      monitoringService.recordEncryption(50, 1024, false, 'Error 1');
      monitoringService.recordEncryption(50, 1024, false, 'Error 2');
      monitoringService.recordEncryption(50, 1024, false, 'Error 3');

      // Wait for monitoring interval to check thresholds
      setTimeout(() => {
        // Force threshold check by updating metrics
        monitoringService.recordEncryption(50, 1024, true);
      }, 100);
    });

    test('should resolve alerts when conditions improve', (done) => {
      monitoringService.addAlertThreshold({
        metric: 'averageEncryptionTime',
        threshold: 80,
        comparison: 'greater',
        severity: 'medium'
      });

      let alertTriggered = false;

      monitoringService.on('alert', (alert: EncryptionAlert) => {
        expect(alert.metric).toBe('averageEncryptionTime');
        alertTriggered = true;
      });

      monitoringService.on('alertResolved', (alert: EncryptionAlert) => {
        expect(alert.metric).toBe('averageEncryptionTime');
        expect(alert.resolved).toBe(true);
        expect(alertTriggered).toBe(true);
        done();
      });

      // Create high average encryption time
      monitoringService.recordEncryption(100, 1024, true);
      monitoringService.recordEncryption(120, 1024, true);

      setTimeout(() => {
        // Improve performance to resolve alert
        monitoringService.recordEncryption(20, 1024, true);
        monitoringService.recordEncryption(30, 1024, true);
        monitoringService.recordEncryption(40, 1024, true);
      }, 200);
    });

    test('should manage active alerts', () => {
      monitoringService.addAlertThreshold({
        metric: 'encryptionErrors',
        threshold: 1,
        comparison: 'greater',
        severity: 'high'
      });

      // Trigger alert
      monitoringService.recordEncryption(50, 1024, false, 'Error');
      monitoringService.recordEncryption(50, 1024, false, 'Error');

      setTimeout(() => {
        const activeAlerts = monitoringService.getActiveAlerts();
        expect(activeAlerts.length).toBeGreaterThan(0);

        monitoringService.clearAlerts();
        const clearedAlerts = monitoringService.getActiveAlerts();
        expect(clearedAlerts.length).toBe(0);
      }, 100);
    });

    test('should remove alert thresholds', () => {
      monitoringService.addAlertThreshold({
        metric: 'encryptionErrors',
        threshold: 5,
        comparison: 'greater',
        severity: 'high'
      });

      monitoringService.removeAlertThreshold('encryptionErrors');

      // Generate errors that would normally trigger alert
      for (let i = 0; i < 10; i++) {
        monitoringService.recordEncryption(50, 1024, false, 'Error');
      }

      setTimeout(() => {
        const activeAlerts = monitoringService.getActiveAlerts();
        expect(activeAlerts.length).toBe(0);
      }, 100);
    });
  });

  describe('Health Reporting', () => {
    test('should generate healthy status for good metrics', () => {
      // Generate good performance data
      for (let i = 0; i < 100; i++) {
        monitoringService.recordEncryption(25, 1024, true);
        monitoringService.recordDecryption(20, 1024, true);
      }
      monitoringService.recordKeyRotation(3);

      const healthReport = monitoringService.generateHealthReport();

      expect(healthReport.status).toBe('healthy');
      expect(healthReport.score).toBeGreaterThan(80);
      expect(healthReport.issues.length).toBe(0);
    });

    test('should generate warning status for moderate issues', () => {
      // Generate moderate performance issues
      for (let i = 0; i < 90; i++) {
        monitoringService.recordEncryption(25, 1024, true);
      }
      for (let i = 0; i < 10; i++) {
        monitoringService.recordEncryption(150, 1024, true); // Slow encryption
      }

      const healthReport = monitoringService.generateHealthReport();

      expect(healthReport.status).toBe('warning');
      expect(healthReport.score).toBeLessThan(80);
      expect(healthReport.score).toBeGreaterThanOrEqual(60);
      expect(healthReport.issues.length).toBeGreaterThan(0);
      expect(healthReport.recommendations.length).toBeGreaterThan(0);
    });

    test('should generate critical status for severe issues', () => {
      // Generate severe issues
      for (let i = 0; i < 50; i++) {
        monitoringService.recordEncryption(25, 1024, false, 'Critical error');
        monitoringService.recordDecryption(20, 1024, false, 'Critical error');
      }

      const healthReport = monitoringService.generateHealthReport();

      expect(healthReport.status).toBe('critical');
      expect(healthReport.score).toBeLessThan(60);
      expect(healthReport.issues.length).toBeGreaterThan(0);
      expect(healthReport.issues.some(issue => issue.includes('High error rate'))).toBe(true);
    });

    test('should identify specific performance issues', () => {
      // Create slow encryption
      for (let i = 0; i < 10; i++) {
        monitoringService.recordEncryption(150, 1024, true);
      }

      // Create slow decryption
      for (let i = 0; i < 10; i++) {
        monitoringService.recordDecryption(120, 1024, true);
      }

      const healthReport = monitoringService.generateHealthReport();

      expect(healthReport.issues.some(issue => issue.includes('Slow encryption'))).toBe(true);
      expect(healthReport.issues.some(issue => issue.includes('Slow decryption'))).toBe(true);
      expect(healthReport.recommendations.some(rec => rec.includes('Optimize encryption performance'))).toBe(true);
    });
  });

  describe('Data Export and Reset', () => {
    beforeEach(() => {
      monitoringService.recordEncryption(50, 1024, true);
      monitoringService.recordDecryption(30, 1024, true);
      monitoringService.recordKeyRotation(2);
    });

    test('should export metrics for external monitoring', () => {
      const exportedData = monitoringService.exportMetrics();

      expect(exportedData.timestamp).toBeDefined();
      expect(exportedData.metrics).toBeDefined();
      expect(exportedData.samples).toBeDefined();
      expect(exportedData.alerts).toBeDefined();

      expect(exportedData.metrics.totalEncryptions).toBe(1);
      expect(exportedData.metrics.totalDecryptions).toBe(1);
      expect(exportedData.metrics.keyRotations).toBe(1);
      expect(exportedData.samples.length).toBe(2);
    });

    test('should reset all metrics', (done) => {
      monitoringService.on('metricsReset', () => {
        const metrics = monitoringService.getMetrics();
        
        expect(metrics.totalEncryptions).toBe(0);
        expect(metrics.totalDecryptions).toBe(0);
        expect(metrics.encryptionErrors).toBe(0);
        expect(metrics.decryptionErrors).toBe(0);
        expect(metrics.keyRotations).toBe(0);
        
        const samples = monitoringService.getPerformanceSamples();
        expect(samples.length).toBe(0);
        
        const alerts = monitoringService.getActiveAlerts();
        expect(alerts.length).toBe(0);
        
        done();
      });

      monitoringService.resetMetrics();
    });
  });

  describe('Memory Management', () => {
    test('should limit performance samples to prevent memory leaks', () => {
      const maxSamples = (monitoringService as any).maxSamples;
      
      // Generate more samples than the limit
      for (let i = 0; i < maxSamples + 100; i++) {
        monitoringService.recordEncryption(50, 1024, true);
      }

      const samples = monitoringService.getPerformanceSamples();
      expect(samples.length).toBeLessThanOrEqual(maxSamples);
    });

    test('should update memory usage metrics', () => {
      const initialMetrics = monitoringService.getMetrics();
      expect(initialMetrics.memoryUsage).toBeGreaterThan(0);

      // Wait for monitoring interval to update memory usage
      setTimeout(() => {
        const updatedMetrics = monitoringService.getMetrics();
        expect(updatedMetrics.memoryUsage).toBeGreaterThan(0);
      }, 1100);
    });
  });

  describe('Throughput Calculation', () => {
    test('should calculate throughput per second', (done) => {
      // Generate operations quickly
      for (let i = 0; i < 10; i++) {
        monitoringService.recordEncryption(50, 1024, true);
      }

      // Wait for monitoring interval to calculate throughput
      setTimeout(() => {
        const metrics = monitoringService.getMetrics();
        expect(metrics.throughputPerSecond).toBeGreaterThan(0);
        done();
      }, 1100);
    });

    test('should calculate peak throughput correctly', () => {
      // Generate burst of operations
      const now = new Date();
      for (let i = 0; i < 20; i++) {
        monitoringService.recordEncryption(50, 1024, true);
      }

      const stats = monitoringService.getPerformanceStats();
      expect(stats.throughput.peakThroughput).toBeGreaterThan(0);
    });
  });

  describe('Event Handling', () => {
    test('should emit metrics updated events', (done) => {
      monitoringService.on('metricsUpdated', (metrics) => {
        expect(metrics).toBeDefined();
        expect(metrics.totalEncryptions).toBeGreaterThanOrEqual(0);
        done();
      });

      // Wait for monitoring interval
      setTimeout(() => {
        monitoringService.recordEncryption(50, 1024, true);
      }, 100);
    });

    test('should handle multiple event listeners', () => {
      let listener1Called = false;
      let listener2Called = false;

      monitoringService.on('encryptionRecorded', () => {
        listener1Called = true;
      });

      monitoringService.on('encryptionRecorded', () => {
        listener2Called = true;
      });

      monitoringService.recordEncryption(50, 1024, true);

      expect(listener1Called).toBe(true);
      expect(listener2Called).toBe(true);
    });
  });
});