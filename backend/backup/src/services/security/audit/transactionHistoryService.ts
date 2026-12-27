import mongoose from 'mongoose';
import PointTransaction, { IPointTransaction } from '../../../models/PointTransaction';
import TransactionHistory from '../../../models/security/TransactionHistory';
import { AuditLogService } from './auditLogService';

export interface TransactionHistoryEntry {
  transactionId: string;
  userId: mongoose.Types.ObjectId;
  snapshot: TransactionSnapshot;
  changeType: ChangeType;
  changedBy: mongoose.Types.ObjectId;
  changeReason?: string;
  previousValues?: Record<string, any>;
  newValues?: Record<string, any>;
  timestamp: Date;
  ipAddress?: string;
  userAgent?: string;
}

export interface TransactionSnapshot {
  transactionId: string;
  userId: mongoose.Types.ObjectId;
  type: 'earned' | 'spent';
  amount: number;
  reason: string;
  category: string;
  metadata: Record<string, any>;
  balanceBefore: number;
  balanceAfter: number;
  status: 'pending' | 'completed' | 'failed' | 'reversed';
  source: string;
  validationChecks: Record<string, any>;
  createdAt: Date;
  processedAt?: Date;
  failedAt?: Date;
  reversedAt?: Date;
}

export enum ChangeType {
  CREATED = 'created',
  STATUS_CHANGED = 'status_changed',
  REVERSED = 'reversed',
  METADATA_UPDATED = 'metadata_updated',
  VALIDATION_UPDATED = 'validation_updated',
  ADMIN_MODIFIED = 'admin_modified'
}

export interface TransactionHistoryQuery {
  transactionId?: string;
  userId?: string;
  changeType?: ChangeType;
  changedBy?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export interface TransactionAnalytics {
  totalTransactions: number;
  completedTransactions: number;
  failedTransactions: number;
  reversedTransactions: number;
  totalEarned: number;
  totalSpent: number;
  averageTransactionAmount: number;
  transactionsByCategory: Record<string, number>;
  transactionsByHour: Record<number, number>;
  fraudDetectionStats: {
    flaggedTransactions: number;
    averageFraudScore: number;
    blockedTransactions: number;
  };
}

export class TransactionHistoryService {
  private auditLogService: AuditLogService;

  constructor() {
    this.auditLogService = new AuditLogService();
  }

  /**
   * Record transaction creation
   */
  async recordTransactionCreation(
    transaction: IPointTransaction,
    createdBy: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const snapshot = this.createTransactionSnapshot(transaction);
    
    const historyEntry: TransactionHistoryEntry = {
      transactionId: transaction.transactionId,
      userId: transaction.userId,
      snapshot,
      changeType: ChangeType.CREATED,
      changedBy: new mongoose.Types.ObjectId(createdBy),
      timestamp: new Date(),
      ipAddress,
      userAgent
    };

    await this.saveHistoryEntry(historyEntry);
    
    // Also log to audit trail
    await this.auditLogService.logTransactionActivity(
      transaction,
      'create' as any,
      createdBy,
      { description: 'Transaction created' },
      { source: 'system' as any }
    );
  }

  /**
   * Record transaction status change
   */
  async recordStatusChange(
    transaction: IPointTransaction,
    oldStatus: string,
    newStatus: string,
    changedBy: string,
    reason?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const snapshot = this.createTransactionSnapshot(transaction);
    
    const historyEntry: TransactionHistoryEntry = {
      transactionId: transaction.transactionId,
      userId: transaction.userId,
      snapshot,
      changeType: ChangeType.STATUS_CHANGED,
      changedBy: new mongoose.Types.ObjectId(changedBy),
      changeReason: reason,
      previousValues: { status: oldStatus },
      newValues: { status: newStatus },
      timestamp: new Date(),
      ipAddress,
      userAgent
    };

    await this.saveHistoryEntry(historyEntry);
    
    // Log to audit trail
    await this.auditLogService.logTransactionActivity(
      transaction,
      'update' as any,
      changedBy,
      {
        description: `Transaction status changed from ${oldStatus} to ${newStatus}`,
        reason,
        oldValues: { status: oldStatus },
        newValues: { status: newStatus }
      }
    );
  }

  /**
   * Record transaction reversal
   */
  async recordTransactionReversal(
    transaction: IPointTransaction,
    reversedBy: string,
    reason: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const snapshot = this.createTransactionSnapshot(transaction);
    
    const historyEntry: TransactionHistoryEntry = {
      transactionId: transaction.transactionId,
      userId: transaction.userId,
      snapshot,
      changeType: ChangeType.REVERSED,
      changedBy: new mongoose.Types.ObjectId(reversedBy),
      changeReason: reason,
      previousValues: { status: 'completed' },
      newValues: { status: 'reversed', reversalReason: reason },
      timestamp: new Date(),
      ipAddress,
      userAgent
    };

    await this.saveHistoryEntry(historyEntry);
    
    // Log to audit trail
    await this.auditLogService.logTransactionActivity(
      transaction,
      'update' as any,
      reversedBy,
      {
        description: `Transaction reversed: ${reason}`,
        reason,
        outcome: 'success'
      },
      { severity: 'high' as any }
    );
  }

  /**
   * Record metadata update
   */
  async recordMetadataUpdate(
    transaction: IPointTransaction,
    oldMetadata: Record<string, any>,
    newMetadata: Record<string, any>,
    updatedBy: string,
    reason?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const snapshot = this.createTransactionSnapshot(transaction);
    
    const historyEntry: TransactionHistoryEntry = {
      transactionId: transaction.transactionId,
      userId: transaction.userId,
      snapshot,
      changeType: ChangeType.METADATA_UPDATED,
      changedBy: new mongoose.Types.ObjectId(updatedBy),
      changeReason: reason,
      previousValues: { metadata: oldMetadata },
      newValues: { metadata: newMetadata },
      timestamp: new Date(),
      ipAddress,
      userAgent
    };

    await this.saveHistoryEntry(historyEntry);
  }

  /**
   * Record validation check update
   */
  async recordValidationUpdate(
    transaction: IPointTransaction,
    oldValidation: Record<string, any>,
    newValidation: Record<string, any>,
    updatedBy: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const snapshot = this.createTransactionSnapshot(transaction);
    
    const historyEntry: TransactionHistoryEntry = {
      transactionId: transaction.transactionId,
      userId: transaction.userId,
      snapshot,
      changeType: ChangeType.VALIDATION_UPDATED,
      changedBy: new mongoose.Types.ObjectId(updatedBy),
      previousValues: { validationChecks: oldValidation },
      newValues: { validationChecks: newValidation },
      timestamp: new Date(),
      ipAddress,
      userAgent
    };

    await this.saveHistoryEntry(historyEntry);
  }

  /**
   * Get transaction history
   */
  async getTransactionHistory(query: TransactionHistoryQuery): Promise<{
    history: any[];
    total: number;
    hasMore: boolean;
  }> {
    const mongoQuery: any = {};

    if (query.transactionId) {
      mongoQuery.transactionId = query.transactionId;
    }

    if (query.userId) {
      mongoQuery.userId = new mongoose.Types.ObjectId(query.userId);
    }

    if (query.changeType) {
      mongoQuery.changeType = query.changeType;
    }

    if (query.changedBy) {
      mongoQuery.changedBy = new mongoose.Types.ObjectId(query.changedBy);
    }

    if (query.startDate || query.endDate) {
      mongoQuery.timestamp = {};
      if (query.startDate) mongoQuery.timestamp.$gte = query.startDate;
      if (query.endDate) mongoQuery.timestamp.$lte = query.endDate;
    }

    const limit = query.limit || 50;
    const offset = query.offset || 0;

    const [history, total] = await Promise.all([
      TransactionHistory.find(mongoQuery)
        .sort({ timestamp: -1 })
        .skip(offset)
        .limit(limit)
        .populate('userId', 'email username')
        .populate('changedBy', 'email username'),
      TransactionHistory.countDocuments(mongoQuery)
    ]);

    return {
      history,
      total,
      hasMore: offset + history.length < total
    };
  }

  /**
   * Get transaction timeline
   */
  async getTransactionTimeline(transactionId: string): Promise<any[]> {
    const history = await TransactionHistory.find({ transactionId })
      .sort({ timestamp: 1 })
      .populate('changedBy', 'email username');

    return history.map(entry => ({
      timestamp: entry.timestamp,
      changeType: entry.changeType,
      changedBy: entry.changedBy,
      reason: entry.changeReason,
      previousValues: entry.previousValues,
      newValues: entry.newValues,
      snapshot: entry.snapshot
    }));
  }

  /**
   * Get user transaction analytics
   */
  async getUserTransactionAnalytics(
    userId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<TransactionAnalytics> {
    const matchQuery: any = { userId: new mongoose.Types.ObjectId(userId) };
    
    if (startDate || endDate) {
      matchQuery.createdAt = {};
      if (startDate) matchQuery.createdAt.$gte = startDate;
      if (endDate) matchQuery.createdAt.$lte = endDate;
    }

    const analytics = await PointTransaction.aggregate([
      { $match: matchQuery },
      {
        $facet: {
          overview: [
            {
              $group: {
                _id: null,
                totalTransactions: { $sum: 1 },
                completedTransactions: {
                  $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
                },
                failedTransactions: {
                  $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
                },
                reversedTransactions: {
                  $sum: { $cond: [{ $eq: ['$status', 'reversed'] }, 1, 0] }
                },
                totalEarned: {
                  $sum: {
                    $cond: [
                      { $and: [{ $eq: ['$type', 'earned'] }, { $eq: ['$status', 'completed'] }] },
                      '$amount',
                      0
                    ]
                  }
                },
                totalSpent: {
                  $sum: {
                    $cond: [
                      { $and: [{ $eq: ['$type', 'spent'] }, { $eq: ['$status', 'completed'] }] },
                      '$amount',
                      0
                    ]
                  }
                },
                averageAmount: { $avg: '$amount' }
              }
            }
          ],
          byCategory: [
            { $group: { _id: '$category', count: { $sum: 1 } } }
          ],
          byHour: [
            {
              $group: {
                _id: { $hour: '$createdAt' },
                count: { $sum: 1 }
              }
            }
          ],
          fraudStats: [
            {
              $group: {
                _id: null,
                flaggedTransactions: {
                  $sum: { $cond: [{ $gte: ['$validationChecks.fraudScore', 50] }, 1, 0] }
                },
                averageFraudScore: { $avg: '$validationChecks.fraudScore' },
                blockedTransactions: {
                  $sum: { $cond: [{ $gte: ['$validationChecks.fraudScore', 90] }, 1, 0] }
                }
              }
            }
          ]
        }
      }
    ]);

    const result = analytics[0];
    const overview = result.overview[0] || {};
    const fraudStats = result.fraudStats[0] || {};

    return {
      totalTransactions: overview.totalTransactions || 0,
      completedTransactions: overview.completedTransactions || 0,
      failedTransactions: overview.failedTransactions || 0,
      reversedTransactions: overview.reversedTransactions || 0,
      totalEarned: overview.totalEarned || 0,
      totalSpent: overview.totalSpent || 0,
      averageTransactionAmount: overview.averageAmount || 0,
      transactionsByCategory: this.arrayToObject(result.byCategory),
      transactionsByHour: this.arrayToObject(result.byHour),
      fraudDetectionStats: {
        flaggedTransactions: fraudStats.flaggedTransactions || 0,
        averageFraudScore: fraudStats.averageFraudScore || 0,
        blockedTransactions: fraudStats.blockedTransactions || 0
      }
    };
  }

  /**
   * Get system-wide transaction analytics
   */
  async getSystemTransactionAnalytics(
    startDate?: Date,
    endDate?: Date
  ): Promise<TransactionAnalytics & {
    topUsers: Array<{ userId: string; transactionCount: number; totalAmount: number }>;
    topCategories: Array<{ category: string; count: number; totalAmount: number }>;
  }> {
    const matchQuery: any = {};
    
    if (startDate || endDate) {
      matchQuery.createdAt = {};
      if (startDate) matchQuery.createdAt.$gte = startDate;
      if (endDate) matchQuery.createdAt.$lte = endDate;
    }

    const analytics = await PointTransaction.aggregate([
      { $match: matchQuery },
      {
        $facet: {
          overview: [
            {
              $group: {
                _id: null,
                totalTransactions: { $sum: 1 },
                completedTransactions: {
                  $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
                },
                failedTransactions: {
                  $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
                },
                reversedTransactions: {
                  $sum: { $cond: [{ $eq: ['$status', 'reversed'] }, 1, 0] }
                },
                totalEarned: {
                  $sum: {
                    $cond: [
                      { $and: [{ $eq: ['$type', 'earned'] }, { $eq: ['$status', 'completed'] }] },
                      '$amount',
                      0
                    ]
                  }
                },
                totalSpent: {
                  $sum: {
                    $cond: [
                      { $and: [{ $eq: ['$type', 'spent'] }, { $eq: ['$status', 'completed'] }] },
                      '$amount',
                      0
                    ]
                  }
                },
                averageAmount: { $avg: '$amount' }
              }
            }
          ],
          topUsers: [
            {
              $group: {
                _id: '$userId',
                transactionCount: { $sum: 1 },
                totalAmount: { $sum: '$amount' }
              }
            },
            { $sort: { transactionCount: -1 } },
            { $limit: 10 }
          ],
          topCategories: [
            {
              $group: {
                _id: '$category',
                count: { $sum: 1 },
                totalAmount: { $sum: '$amount' }
              }
            },
            { $sort: { count: -1 } }
          ],
          byCategory: [
            { $group: { _id: '$category', count: { $sum: 1 } } }
          ],
          byHour: [
            {
              $group: {
                _id: { $hour: '$createdAt' },
                count: { $sum: 1 }
              }
            }
          ],
          fraudStats: [
            {
              $group: {
                _id: null,
                flaggedTransactions: {
                  $sum: { $cond: [{ $gte: ['$validationChecks.fraudScore', 50] }, 1, 0] }
                },
                averageFraudScore: { $avg: '$validationChecks.fraudScore' },
                blockedTransactions: {
                  $sum: { $cond: [{ $gte: ['$validationChecks.fraudScore', 90] }, 1, 0] }
                }
              }
            }
          ]
        }
      }
    ]);

    const result = analytics[0];
    const overview = result.overview[0] || {};
    const fraudStats = result.fraudStats[0] || {};

    return {
      totalTransactions: overview.totalTransactions || 0,
      completedTransactions: overview.completedTransactions || 0,
      failedTransactions: overview.failedTransactions || 0,
      reversedTransactions: overview.reversedTransactions || 0,
      totalEarned: overview.totalEarned || 0,
      totalSpent: overview.totalSpent || 0,
      averageTransactionAmount: overview.averageAmount || 0,
      transactionsByCategory: this.arrayToObject(result.byCategory),
      transactionsByHour: this.arrayToObject(result.byHour),
      fraudDetectionStats: {
        flaggedTransactions: fraudStats.flaggedTransactions || 0,
        averageFraudScore: fraudStats.averageFraudScore || 0,
        blockedTransactions: fraudStats.blockedTransactions || 0
      },
      topUsers: result.topUsers.map((user: any) => ({
        userId: user._id.toString(),
        transactionCount: user.transactionCount,
        totalAmount: user.totalAmount
      })),
      topCategories: result.topCategories.map((cat: any) => ({
        category: cat._id,
        count: cat.count,
        totalAmount: cat.totalAmount
      }))
    };
  }

  /**
   * Create transaction snapshot
   */
  private createTransactionSnapshot(transaction: IPointTransaction): TransactionSnapshot {
    return {
      transactionId: transaction.transactionId,
      userId: transaction.userId,
      type: transaction.type,
      amount: transaction.amount,
      reason: transaction.reason,
      category: transaction.category,
      metadata: transaction.metadata || {},
      balanceBefore: transaction.balanceBefore,
      balanceAfter: transaction.balanceAfter,
      status: transaction.status,
      source: transaction.source || 'system',
      validationChecks: transaction.validationChecks || {},
      createdAt: transaction.createdAt,
      processedAt: transaction.processedAt,
      failedAt: transaction.failedAt,
      reversedAt: transaction.reversedAt
    };
  }

  /**
   * Save history entry
   */
  private async saveHistoryEntry(entry: TransactionHistoryEntry): Promise<void> {
    try {
      const historyDoc = new TransactionHistory(entry);
      await historyDoc.save();
    } catch (error) {
      console.error('Failed to save transaction history:', error);
      // Don't throw to avoid breaking main transaction flow
    }
  }

  /**
   * Convert aggregation array to object
   */
  private arrayToObject(arr: Array<{ _id: any; count: number }>): Record<string, number> {
    return arr.reduce((obj, item) => {
      obj[item._id?.toString() || 'unknown'] = item.count;
      return obj;
    }, {} as Record<string, number>);
  }

  /**
   * Export transaction history
   */
  async exportTransactionHistory(
    query: TransactionHistoryQuery,
    format: 'json' | 'csv' = 'json'
  ): Promise<string> {
    const { history } = await this.getTransactionHistory({ ...query, limit: 10000 });

    if (format === 'json') {
      return JSON.stringify(history, null, 2);
    } else {
      // CSV format
      const headers = [
        'Timestamp', 'Transaction ID', 'User ID', 'Change Type', 'Changed By',
        'Reason', 'Amount', 'Category', 'Status', 'IP Address'
      ];

      const rows = history.map(entry => [
        entry.timestamp.toISOString(),
        entry.transactionId,
        entry.userId.toString(),
        entry.changeType,
        entry.changedBy?.email || entry.changedBy?._id?.toString() || '',
        entry.changeReason || '',
        entry.snapshot.amount,
        entry.snapshot.category,
        entry.snapshot.status,
        entry.ipAddress || ''
      ]);

      return [headers, ...rows]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n');
    }
  }

  /**
   * Clean up old transaction history
   */
  async cleanupOldHistory(retentionDays: number = 730): Promise<number> {
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    
    const result = await TransactionHistory.deleteMany({
      timestamp: { $lt: cutoffDate },
      changeType: { $in: [ChangeType.METADATA_UPDATED, ChangeType.VALIDATION_UPDATED] }
    });

    return result.deletedCount || 0;
  }
}