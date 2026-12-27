import { Request, Response } from 'express';
import MonitoringService, { ViolationAlert, SystemMetrics, UserRiskMetrics } from './MonitoringService';

export class DashboardInterface {
  private monitoringService: MonitoringService;

  constructor() {
    this.monitoringService = new MonitoringService();
  }

  /**
   * Get dashboard overview data
   */
  async getDashboard(req: Request, res: Response): Promise<void> {
    try {
      const dashboardData = await this.monitoringService.getDashboardData();
      
      res.json({
        success: true,
        data: dashboardData
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to fetch dashboard data',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get active alerts
   */
  async getActiveAlerts(req: Request, res: Response): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const alerts = await this.monitoringService.getActiveAlerts(limit);
      
      res.json({
        success: true,
        data: alerts
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to fetch active alerts',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Acknowledge an alert
   */
  async acknowledgeAlert(req: Request, res: Response): Promise<void> {
    try {
      const { alertId } = req.params;
      const acknowledgedBy = req.user?.id || 'admin';
      
      const success = await this.monitoringService.acknowledgeAlert(alertId, acknowledgedBy);
      
      if (success) {
        res.json({
          success: true,
          message: 'Alert acknowledged successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          error: 'Alert not found'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to acknowledge alert',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Resolve an alert
   */
  async resolveAlert(req: Request, res: Response): Promise<void> {
    try {
      const { alertId } = req.params;
      const resolvedBy = req.user?.id || 'admin';
      
      const success = await this.monitoringService.resolveAlert(alertId, resolvedBy);
      
      if (success) {
        res.json({
          success: true,
          message: 'Alert resolved successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          error: 'Alert not found'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to resolve alert',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get performance metrics
   */
  async getPerformanceMetrics(req: Request, res: Response): Promise<void> {
    try {
      const hours = parseInt(req.query.hours as string) || 24;
      const metrics = await this.monitoringService.getPerformanceMetrics(hours);
      
      res.json({
        success: true,
        data: metrics
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to fetch performance metrics',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get high-risk users
   */
  async getHighRiskUsers(req: Request, res: Response): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const users = await this.monitoringService.getHighRiskUsers(limit);
      
      res.json({
        success: true,
        data: users
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to fetch high-risk users',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get user risk analysis
   */
  async getUserRiskAnalysis(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;
      const analysis = await this.monitoringService.getUserRiskAnalysis(userId);
      
      if (analysis) {
        res.json({
          success: true,
          data: analysis
        });
      } else {
        res.status(404).json({
          success: false,
          error: 'User risk analysis not found'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to fetch user risk analysis',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Create manual alert
   */
  async createAlert(req: Request, res: Response): Promise<void> {
    try {
      const alertData = req.body;
      
      // Validate required fields
      if (!alertData.userId || !alertData.alertType || !alertData.severity || !alertData.message) {
        res.status(400).json({
          success: false,
          error: 'userId, alertType, severity, and message are required'
        });
        return;
      }

      const alertId = await this.monitoringService.createAlert(alertData);
      
      res.status(201).json({
        success: true,
        data: { alertId },
        message: 'Alert created successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to create alert',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get alert statistics
   */
  async getAlertStatistics(req: Request, res: Response): Promise<void> {
    try {
      const days = parseInt(req.query.days as string) || 7;
      const stats = await this.monitoringService.getAlertStatistics(days);
      
      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to fetch alert statistics',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Update alert thresholds
   */
  async updateAlertThresholds(req: Request, res: Response): Promise<void> {
    try {
      const thresholds = req.body;
      
      // Validate threshold values
      const validThresholds = [
        'highRiskUserThreshold',
        'patternSpikeThreshold', 
        'performanceThreshold',
        'errorRateThreshold',
        'falsePositiveThreshold'
      ];

      const invalidKeys = Object.keys(thresholds).filter(key => !validThresholds.includes(key));
      if (invalidKeys.length > 0) {
        res.status(400).json({
          success: false,
          error: `Invalid threshold keys: ${invalidKeys.join(', ')}`
        });
        return;
      }

      this.monitoringService.updateAlertThresholds(thresholds);
      
      res.json({
        success: true,
        message: 'Alert thresholds updated successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to update alert thresholds',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get real-time metrics stream (Server-Sent Events)
   */
  async getMetricsStream(req: Request, res: Response): Promise<void> {
    try {
      // Set up Server-Sent Events
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
      });

      // Send initial data
      const dashboardData = await this.monitoringService.getDashboardData();
      res.write(`data: ${JSON.stringify(dashboardData)}\n\n`);

      // Set up event listeners
      const onMessageAnalyzed = (data: any) => {
        res.write(`event: messageAnalyzed\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      const onAlertCreated = (alert: ViolationAlert) => {
        res.write(`event: alertCreated\n`);
        res.write(`data: ${JSON.stringify(alert)}\n\n`);
      };

      const onAlertAcknowledged = (data: any) => {
        res.write(`event: alertAcknowledged\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      const onAlertResolved = (data: any) => {
        res.write(`event: alertResolved\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      // Register event listeners
      this.monitoringService.on('messageAnalyzed', onMessageAnalyzed);
      this.monitoringService.on('alertCreated', onAlertCreated);
      this.monitoringService.on('alertAcknowledged', onAlertAcknowledged);
      this.monitoringService.on('alertResolved', onAlertResolved);

      // Send periodic updates
      const updateInterval = setInterval(async () => {
        try {
          const dashboardData = await this.monitoringService.getDashboardData();
          res.write(`event: dashboardUpdate\n`);
          res.write(`data: ${JSON.stringify(dashboardData)}\n\n`);
        } catch (error) {
          console.error('Error sending dashboard update:', error);
        }
      }, 30000); // Every 30 seconds

      // Clean up on client disconnect
      req.on('close', () => {
        clearInterval(updateInterval);
        this.monitoringService.removeListener('messageAnalyzed', onMessageAnalyzed);
        this.monitoringService.removeListener('alertCreated', onAlertCreated);
        this.monitoringService.removeListener('alertAcknowledged', onAlertAcknowledged);
        this.monitoringService.removeListener('alertResolved', onAlertResolved);
      });

    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to establish metrics stream',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Export monitoring data
   */
  async exportData(req: Request, res: Response): Promise<void> {
    try {
      const { type, startDate, endDate } = req.query;
      
      if (!type || !startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'type, startDate, and endDate are required'
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      let data: any;
      let filename: string;

      switch (type) {
        case 'alerts':
          // Export alerts data
          data = await this.monitoringService.getActiveAlerts(1000);
          filename = `alerts_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.json`;
          break;
        
        case 'metrics':
          // Export performance metrics
          const hours = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60));
          data = await this.monitoringService.getPerformanceMetrics(hours);
          filename = `metrics_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.json`;
          break;
        
        case 'users':
          // Export high-risk users
          data = await this.monitoringService.getHighRiskUsers(1000);
          filename = `high_risk_users_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.json`;
          break;
        
        default:
          res.status(400).json({
            success: false,
            error: 'Invalid export type. Must be alerts, metrics, or users'
          });
          return;
      }

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.json(data);

    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to export data',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}

export default DashboardInterface;