import mongoose from 'mongoose';
import crypto from 'crypto';
import AuditLog from '../../../models/security/AuditLog';
import { IPointTransaction } from '../../../models/PointTransaction';

export interface AuditLogEntry {
  userId: mongoose.Types.ObjectId;
  action: AuditAction;
  resourceType: ResourceType;
  resourceId?: string;
  details: AuditDetails;
  metadata: AuditMetadata;
  timestamp: Date;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
}

export enum AuditAction {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  VIEW = 'view',
  APPROVE = 'approve',
  REJECT = 'reject',
  SUSPEND = 'suspend',
  RESTORE = 'restore',
  LOGIN = 'login',
  LOGOUT = 'logout',
  TRANSACTION = 'transaction',
  FRAUD_DETECTION = 'fraud_detection',
  ADMIN_ACTION = 'admin_action'
}

export enum ResourceType {
  USER = 'user',
  POINT_TRANSACTION = 'point_transaction',
  FRAUD_SCORE = 'fraud_score',
  BEHAVIOR_PROFILE = 'behavior_profile',
  AUDIT_LOG = 'audit_log',
  SYSTEM = 'system',
  ADMIN_PANEL = 'admin_panel'
}

export interface AuditDetails {
  description: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  changes?: string[];
  reason?: string;
  outcome?: 'success' | 'failure' | 'pending';
  errorMessage?: string;
}

export interface AuditMetadata {
  source: 'web' | 'mobile' | 'api' | 'system' | 'admin';
  version?: string;
  correlationId?: string;
  parentAuditId?: mongoose.Types.ObjectId;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  tags?: string[];
}

export interface AuditSearchCriteria {
  userId?: string;
  action?: AuditAction;
  resourceType?: ResourceType;
  startDate?: Date;
  endDate?: Date;
  severity?: string;
  category?: string;
  ipAddress?: string;
  outcome?: string;
  limit?: number;
  offset?: number;
}

export class AuditLogService {
  private readonly secretKey: string;

  constructor() {
    this.secretKey = process.env.AUDIT_SIGNATURE_KEY || 'default-audit-key';
  }

  /**
   * Create an audit log entry
   */
  async createAuditLog(entry: AuditLogEntry): Promise<void> {
    try {
      // Generate cryptographic signature
      const signature = this.generateSignature(entry);
      
      // Create audit log document
      const auditLog = new AuditLog({
        ...entry,
        signature,
        verified: true
      });

      await auditLog.save();

    } catch (error) {
      console.error('Failed to create audit log:', error);
      // Don't throw error to avoid breaking the main operation
    }
  }

  /**
   * Log point transaction activity
   */
  async logTransactionActivity(
    transaction: IPointTransaction,
    action: AuditAction,
    userId: string,
    details: Partial<AuditDetails> = {},
    metadata: Partial<AuditMetadata> = {}
  ): Promise<void> {
    const auditEntry: AuditLogEntry = {
      userId: new mongoose.Types.ObjectId(userId),
      action,
      resourceType: ResourceType.POINT_TRANSACTION,
      resourceId: transaction._id?.toString(),
      details: {
        description: `${action} point transaction: ${transaction.type} ${transaction.amount} points`,
        newValues: {
          transactionId: transaction.transactionId,
          type: transaction.type,
          amount: transaction.amount,
          category: transaction.category,
          reason: transaction.reason,
          status: transaction.status,
          balanceBefore: transaction.balanceBefore,
          balanceAfter: transaction.balanceAfter
        },
        outcome: transaction.status === 'completed' ? 'success' : 
                transaction.status === 'failed' ? 'failure' : 'pending',
        ...details
      },
      metadata: {
        source: 'system',
        severity: this.calculateTransactionSeverity(transaction),
        category: 'point_transaction',
        correlationId: transaction.transactionId,
        ...metadata
      },
      timestamp: new Date(),
      ipAddress: transaction.ipAddress,
      userAgent: transaction.userAgent
    };

    await this.createAuditLog(auditEntry);
  }

  /**
   * Log fraud detection activity
   */
  async logFraudDetection(
    userId: string,
    transactionId: string,
    fraudScore: number,
    flags: any[],
    action: 'detected' | 'reviewed' | 'approved' | 'blocked',
    reviewerId?: string,
    metadata: Partial<AuditMetadata> = {}
  ): Promise<void> {
    const auditEntry: AuditLogEntry = {
      userId: new mongoose.Types.ObjectId(userId),
      action: AuditAction.FRAUD_DETECTION,
      resourceType: ResourceType.FRAUD_SCORE,
      resourceId: transactionId,
      details: {
        description: `Fraud detection ${action}: Score ${fraudScore}`,
        newValues: {
          fraudScore,
          flagCount: flags.length,
          flags: flags.map(f => f.type),
          action,
          reviewerId
        },
        outcome: action === 'blocked' ? 'failure' : 'success'
      },
      metadata: {
        source: reviewerId ? 'admin' : 'system',
        severity: fraudScore >= 70 ? 'high' : fraudScore >= 40 ? 'medium' : 'low',
        category: 'fraud_detection',
        correlationId: transactionId,
        tags: flags.map(f => f.type),
        ...metadata
      },
      timestamp: new Date()
    };

    await this.createAuditLog(auditEntry);
  }

  /**
   * Log admin actions
   */
  async logAdminAction(
    adminUserId: string,
    action: AuditAction,
    resourceType: ResourceType,
    resourceId: string,
    details: AuditDetails,
    metadata: Partial<AuditMetadata> = {}
  ): Promise<void> {
    const auditEntry: AuditLogEntry = {
      userId: new mongoose.Types.ObjectId(adminUserId),
      action,
      resourceType,
      resourceId,
      details,
      metadata: {
        source: 'admin',
        severity: 'high',
        category: 'admin_action',
        ...metadata
      },
      timestamp: new Date()
    };

    await this.createAuditLog(auditEntry);
  }

  /**
   * Log user authentication events
   */
  async logAuthEvent(
    userId: string,
    action: 'login' | 'logout' | 'failed_login',
    ipAddress?: string,
    userAgent?: string,
    metadata: Partial<AuditMetadata> = {}
  ): Promise<void> {
    const auditEntry: AuditLogEntry = {
      userId: new mongoose.Types.ObjectId(userId),
      action: action === 'login' ? AuditAction.LOGIN : AuditAction.LOGOUT,
      resourceType: ResourceType.USER,
      resourceId: userId,
      details: {
        description: `User ${action}`,
        outcome: action === 'failed_login' ? 'failure' : 'success'
      },
      metadata: {
        source: 'web',
        severity: action === 'failed_login' ? 'medium' : 'low',
        category: 'authentication',
        ...metadata
      },
      timestamp: new Date(),
      ipAddress,
      userAgent
    };

    await this.createAuditLog(auditEntry);
  }

  /**
   * Search audit logs
   */
  async searchAuditLogs(criteria: AuditSearchCriteria): Promise<{
    logs: any[];
    total: number;
    hasMore: boolean;
  }> {
    const query: any = {};

    // Build search query
    if (criteria.userId) {
      query.userId = new mongoose.Types.ObjectId(criteria.userId);
    }

    if (criteria.action) {
      query.action = criteria.action;
    }

    if (criteria.resourceType) {
      query.resourceType = criteria.resourceType;
    }

    if (criteria.startDate || criteria.endDate) {
      query.timestamp = {};
      if (criteria.startDate) query.timestamp.$gte = criteria.startDate;
      if (criteria.endDate) query.timestamp.$lte = criteria.endDate;
    }

    if (criteria.severity) {
      query['metadata.severity'] = criteria.severity;
    }

    if (criteria.category) {
      query['metadata.category'] = criteria.category;
    }

    if (criteria.ipAddress) {
      query.ipAddress = criteria.ipAddress;
    }

    if (criteria.outcome) {
      query['details.outcome'] = criteria.outcome;
    }

    const limit = criteria.limit || 50;
    const offset = criteria.offset || 0;

    // Execute search
    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .sort({ timestamp: -1 })
        .skip(offset)
        .limit(limit)
        .populate('userId', 'email username'),
      AuditLog.countDocuments(query)
    ]);

    return {
      logs,
      total,
      hasMore: offset + logs.length < total
    };
  }

  /**
   * Get audit statistics
   */
  async getAuditStatistics(days: number = 30): Promise<{
    totalLogs: number;
    logsByAction: Record<string, number>;
    logsBySeverity: Record<string, number>;
    logsByCategory: Record<string, number>;
    failureRate: number;
    topUsers: Array<{ userId: string; count: number }>;
  }> {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const stats = await AuditLog.aggregate([
      {
        $match: {
          timestamp: { $gte: startDate }
        }
      },
      {
        $facet: {
          totalLogs: [{ $count: 'count' }],
          logsByAction: [
            { $group: { _id: '$action', count: { $sum: 1 } } }
          ],
          logsBySeverity: [
            { $group: { _id: '$metadata.severity', count: { $sum: 1 } } }
          ],
          logsByCategory: [
            { $group: { _id: '$metadata.category', count: { $sum: 1 } } }
          ],
          failures: [
            { $match: { 'details.outcome': 'failure' } },
            { $count: 'count' }
          ],
          topUsers: [
            { $group: { _id: '$userId', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 }
          ]
        }
      }
    ]);

    const result = stats[0];
    const totalLogs = result.totalLogs[0]?.count || 0;
    const failures = result.failures[0]?.count || 0;

    return {
      totalLogs,
      logsByAction: this.arrayToObject(result.logsByAction),
      logsBySeverity: this.arrayToObject(result.logsBySeverity),
      logsByCategory: this.arrayToObject(result.logsByCategory),
      failureRate: totalLogs > 0 ? (failures / totalLogs) * 100 : 0,
      topUsers: result.topUsers.map((user: any) => ({
        userId: user._id.toString(),
        count: user.count
      }))
    };
  }

  /**
   * Verify audit log integrity
   */
  async verifyAuditLogIntegrity(auditLogId: string): Promise<{
    isValid: boolean;
    originalSignature: string;
    calculatedSignature: string;
    tampered: boolean;
  }> {
    const auditLog = await AuditLog.findById(auditLogId);
    
    if (!auditLog) {
      throw new Error('Audit log not found');
    }

    const originalSignature = auditLog.signature;
    const calculatedSignature = this.generateSignature({
      userId: auditLog.userId,
      action: auditLog.action as AuditAction,
      resourceType: auditLog.resourceType as ResourceType,
      resourceId: auditLog.resourceId,
      details: auditLog.details,
      metadata: auditLog.metadata,
      timestamp: auditLog.timestamp,
      ipAddress: auditLog.ipAddress,
      userAgent: auditLog.userAgent
    });

    const isValid = originalSignature === calculatedSignature;

    return {
      isValid,
      originalSignature,
      calculatedSignature,
      tampered: !isValid
    };
  }

  /**
   * Generate cryptographic signature for audit log
   */
  private generateSignature(entry: AuditLogEntry): string {
    const data = JSON.stringify({
      userId: entry.userId.toString(),
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      details: entry.details,
      timestamp: entry.timestamp.toISOString()
    });

    return crypto
      .createHmac('sha256', this.secretKey)
      .update(data)
      .digest('hex');
  }

  /**
   * Calculate transaction severity based on amount and type
   */
  private calculateTransactionSeverity(transaction: IPointTransaction): 'low' | 'medium' | 'high' | 'critical' {
    if (transaction.amount >= 1000) return 'critical';
    if (transaction.amount >= 500) return 'high';
    if (transaction.amount >= 200) return 'medium';
    return 'low';
  }

  /**
   * Convert aggregation array to object
   */
  private arrayToObject(arr: Array<{ _id: string; count: number }>): Record<string, number> {
    return arr.reduce((obj, item) => {
      obj[item._id] = item.count;
      return obj;
    }, {} as Record<string, number>);
  }

  /**
   * Export audit logs for compliance
   */
  async exportAuditLogs(
    startDate: Date,
    endDate: Date,
    format: 'json' | 'csv' = 'json'
  ): Promise<string> {
    const logs = await AuditLog.find({
      timestamp: { $gte: startDate, $lte: endDate }
    })
    .populate('userId', 'email username')
    .sort({ timestamp: -1 });

    if (format === 'json') {
      return JSON.stringify(logs, null, 2);
    } else {
      // CSV format
      const headers = [
        'Timestamp', 'User ID', 'User Email', 'Action', 'Resource Type',
        'Resource ID', 'Description', 'Outcome', 'Severity', 'IP Address'
      ];

      const rows = logs.map(log => [
        log.timestamp.toISOString(),
        log.userId._id.toString(),
        (log.userId as any).email || '',
        log.action,
        log.resourceType,
        log.resourceId || '',
        log.details.description,
        log.details.outcome || '',
        log.metadata.severity,
        log.ipAddress || ''
      ]);

      return [headers, ...rows]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n');
    }
  }

  /**
   * Clean up old audit logs
   */
  async cleanupOldLogs(retentionDays: number = 365): Promise<number> {
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    
    const result = await AuditLog.deleteMany({
      timestamp: { $lt: cutoffDate },
      'metadata.severity': { $in: ['low', 'medium'] } // Keep high/critical logs longer
    });

    return result.deletedCount || 0;
  }
}