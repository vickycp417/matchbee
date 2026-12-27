import mongoose from 'mongoose';
import User from '../../../models/User';
import PointTransaction from '../../../models/PointTransaction';
import FraudScore from '../../../models/security/FraudScore';
import { AuditLogService } from '../audit/auditLogService';

export interface AccountSuspension {
  userId: mongoose.Types.ObjectId;
  reason: string;
  suspendedBy: mongoose.Types.ObjectId;
  suspendedAt: Date;
  suspendedUntil?: Date;
  isActive: boolean;
  fraudScore?: number;
  relatedTransactions?: string[];
  reviewNotes?: string;
}

export interface AccountReview {
  userId: mongoose.Types.ObjectId;
  reviewType: 'fraud_investigation' | 'pattern_analysis' | 'manual_review' | 'appeal';
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'pending' | 'in_progress' | 'completed' | 'escalated';
  assignedTo?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  findings?: string;
  recommendation?: 'no_action' | 'warning' | 'temporary_suspension' | 'permanent_ban' | 'account_closure';
  actionTaken?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RiskAssessment {
  userId: string;
  overallRiskScore: number;
  riskFactors: RiskFactor[];
  recommendations: string[];
  lastAssessment: Date;
  nextReviewDue: Date;
}

export interface RiskFactor {
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  evidence: string[];
  weight: number;
}

export class AccountManagementService {
  private auditService: AuditLogService;

  constructor() {
    this.auditService = new AuditLogService();
  }

  /**
   * Suspend user account due to fraud
   */
  async suspendAccount(
    userId: string,
    reason: string,
    suspendedBy: string,
    duration?: number, // hours
    fraudScore?: number,
    relatedTransactions?: string[]
  ): Promise<AccountSuspension> {
    const suspendedUntil = duration ? 
      new Date(Date.now() + duration * 60 * 60 * 1000) : 
      undefined;

    // Update user status - add custom suspension fields
    await User.findByIdAndUpdate(userId, {
      $set: {
        suspensionReason: reason,
        suspendedAt: new Date(),
        suspendedUntil,
        profileStatus: 'pending' // Temporarily set to pending during suspension
      }
    });

    // Create suspension record
    const suspension: AccountSuspension = {
      userId: new mongoose.Types.ObjectId(userId),
      reason,
      suspendedBy: new mongoose.Types.ObjectId(suspendedBy),
      suspendedAt: new Date(),
      suspendedUntil,
      isActive: true,
      fraudScore,
      relatedTransactions,
      reviewNotes: `Account suspended: ${reason}`
    };

    // Log the suspension
    await this.auditService.logAdminAction(
      suspendedBy,
      'suspend' as any,
      'user' as any,
      userId,
      {
        description: `Account suspended: ${reason}`,
        outcome: 'success',
        newValues: {
          isActive: false,
          suspendedUntil,
          reason
        }
      },
      {
        source: 'admin' as any,
        severity: 'high' as any,
        category: 'account_management'
      }
    );

    return suspension;
  }

  /**
   * Restore suspended account
   */
  async restoreAccount(
    userId: string,
    restoredBy: string,
    reason: string
  ): Promise<void> {
    // Update user status
    await User.findByIdAndUpdate(userId, {
      $unset: {
        suspensionReason: 1,
        suspendedAt: 1,
        suspendedUntil: 1
      }
    });

    // Log the restoration
    await this.auditService.logAdminAction(
      restoredBy,
      'restore' as any,
      'user' as any,
      userId,
      {
        description: `Account restored: ${reason}`,
        outcome: 'success',
        newValues: {
          isActive: true,
          restored: true
        }
      },
      {
        source: 'admin' as any,
        severity: 'medium' as any,
        category: 'account_management'
      }
    );
  }

  /**
   * Create account review
   */
  async createAccountReview(
    userId: string,
    reviewType: AccountReview['reviewType'],
    priority: AccountReview['priority'],
    createdBy: string,
    reason?: string
  ): Promise<AccountReview> {
    const review: AccountReview = {
      userId: new mongoose.Types.ObjectId(userId),
      reviewType,
      priority,
      status: 'pending',
      createdBy: new mongoose.Types.ObjectId(createdBy),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Log review creation
    await this.auditService.logAdminAction(
      createdBy,
      'create' as any,
      'user' as any,
      userId,
      {
        description: `Account review created: ${reviewType}`,
        outcome: 'success',
        reason
      },
      {
        source: 'admin' as any,
        severity: priority === 'critical' ? 'critical' : 'medium' as any,
        category: 'account_review'
      }
    );

    return review;
  }

  /**
   * Assess account risk
   */
  async assessAccountRisk(userId: string): Promise<RiskAssessment> {
    const riskFactors: RiskFactor[] = [];
    let overallRiskScore = 0;

    // Get user's recent fraud scores
    const recentFraudScores = await FraudScore.find({
      userId: new mongoose.Types.ObjectId(userId),
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    }).sort({ createdAt: -1 }).limit(10);

    if (recentFraudScores.length > 0) {
      const avgFraudScore = recentFraudScores.reduce((sum, score) => sum + score.overallScore, 0) / recentFraudScores.length;
      const highRiskCount = recentFraudScores.filter(score => score.overallScore >= 70).length;

      if (avgFraudScore >= 50) {
        riskFactors.push({
          type: 'high_fraud_score',
          severity: avgFraudScore >= 70 ? 'high' : 'medium',
          description: `Average fraud score: ${avgFraudScore.toFixed(1)}`,
          evidence: [`${recentFraudScores.length} recent transactions analyzed`],
          weight: avgFraudScore >= 70 ? 30 : 20
        });
        overallRiskScore += avgFraudScore >= 70 ? 30 : 20;
      }

      if (highRiskCount >= 3) {
        riskFactors.push({
          type: 'frequent_high_risk',
          severity: 'high',
          description: `${highRiskCount} high-risk transactions in 30 days`,
          evidence: [`High-risk transaction count: ${highRiskCount}`],
          weight: 25
        });
        overallRiskScore += 25;
      }
    }

    // Check transaction patterns
    const transactionStats = await this.getTransactionStats(userId);
    
    if (transactionStats.rapidTransactionDays >= 3) {
      riskFactors.push({
        type: 'rapid_transaction_pattern',
        severity: 'medium',
        description: `Rapid transactions on ${transactionStats.rapidTransactionDays} days`,
        evidence: [`Days with >20 transactions: ${transactionStats.rapidTransactionDays}`],
        weight: 15
      });
      overallRiskScore += 15;
    }

    if (transactionStats.emergencyTransactionCount >= 5) {
      riskFactors.push({
        type: 'excessive_emergency_usage',
        severity: 'medium',
        description: `${transactionStats.emergencyTransactionCount} emergency transactions`,
        evidence: [`Emergency category usage: ${transactionStats.emergencyTransactionCount}`],
        weight: 10
      });
      overallRiskScore += 10;
    }

    // Check account age and activity
    const user = await User.findById(userId).select('createdAt gamification');
    if (user) {
      const accountAge = (Date.now() - user.createdAt.getTime()) / (24 * 60 * 60 * 1000);
      
      if (accountAge < 7 && transactionStats.totalTransactions > 50) {
        riskFactors.push({
          type: 'new_account_high_activity',
          severity: 'high',
          description: `New account (${accountAge.toFixed(0)} days) with high activity`,
          evidence: [`Account age: ${accountAge.toFixed(0)} days`, `Transactions: ${transactionStats.totalTransactions}`],
          weight: 20
        });
        overallRiskScore += 20;
      }
    }

    // Generate recommendations
    const recommendations = this.generateRecommendations(riskFactors, overallRiskScore);

    return {
      userId,
      overallRiskScore: Math.min(100, overallRiskScore),
      riskFactors,
      recommendations,
      lastAssessment: new Date(),
      nextReviewDue: new Date(Date.now() + (overallRiskScore >= 70 ? 7 : 30) * 24 * 60 * 60 * 1000)
    };
  }

  /**
   * Get accounts pending review
   */
  async getAccountsPendingReview(
    priority?: AccountReview['priority'],
    reviewType?: AccountReview['reviewType'],
    limit: number = 50
  ): Promise<AccountReview[]> {
    const query: any = { status: 'pending' };
    
    if (priority) query.priority = priority;
    if (reviewType) query.reviewType = reviewType;

    // This would query a reviews collection
    // For now, return empty array
    return [];
  }

  /**
   * Get high-risk accounts
   */
  async getHighRiskAccounts(
    riskThreshold: number = 70,
    limit: number = 100
  ): Promise<Array<{
    userId: string;
    riskScore: number;
    riskFactors: string[];
    lastActivity: Date;
  }>> {
    // Get recent high fraud scores
    const highRiskScores = await FraudScore.find({
      overallScore: { $gte: riskThreshold },
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
    })
    .populate('userId', 'email username')
    .sort({ overallScore: -1 })
    .limit(limit);

    return highRiskScores.map(score => ({
      userId: score.userId.toString(),
      riskScore: score.overallScore,
      riskFactors: score.flags.map(flag => flag.type),
      lastActivity: score.createdAt
    }));
  }

  /**
   * Bulk account action
   */
  async bulkAccountAction(
    userIds: string[],
    action: 'suspend' | 'restore' | 'review',
    actionBy: string,
    reason: string,
    options?: {
      suspensionDuration?: number;
      reviewPriority?: AccountReview['priority'];
    }
  ): Promise<{
    successful: string[];
    failed: Array<{ userId: string; error: string }>;
  }> {
    const successful: string[] = [];
    const failed: Array<{ userId: string; error: string }> = [];

    for (const userId of userIds) {
      try {
        switch (action) {
          case 'suspend':
            await this.suspendAccount(
              userId,
              reason,
              actionBy,
              options?.suspensionDuration
            );
            break;
          case 'restore':
            await this.restoreAccount(userId, actionBy, reason);
            break;
          case 'review':
            await this.createAccountReview(
              userId,
              'manual_review',
              options?.reviewPriority || 'medium',
              actionBy,
              reason
            );
            break;
        }
        successful.push(userId);
      } catch (error) {
        failed.push({
          userId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    return { successful, failed };
  }

  /**
   * Get account management statistics
   */
  async getAccountManagementStats(days: number = 30): Promise<{
    totalSuspensions: number;
    totalRestorations: number;
    totalReviews: number;
    suspensionsByReason: Record<string, number>;
    averageReviewTime: number;
    highRiskAccountCount: number;
  }> {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // Get suspension count from audit logs
    const suspensions = await this.auditService.searchAuditLogs({
      action: 'suspend' as any,
      startDate,
      limit: 1000
    });

    const restorations = await this.auditService.searchAuditLogs({
      action: 'restore' as any,
      startDate,
      limit: 1000
    });

    const highRiskAccounts = await this.getHighRiskAccounts(70, 1000);

    return {
      totalSuspensions: suspensions.total,
      totalRestorations: restorations.total,
      totalReviews: 0, // Would come from reviews collection
      suspensionsByReason: {}, // Would aggregate from audit logs
      averageReviewTime: 0, // Would calculate from reviews
      highRiskAccountCount: highRiskAccounts.length
    };
  }

  /**
   * Get transaction statistics for risk assessment
   */
  private async getTransactionStats(userId: string): Promise<{
    totalTransactions: number;
    rapidTransactionDays: number;
    emergencyTransactionCount: number;
    failedTransactionCount: number;
  }> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [totalStats, emergencyStats, failedStats] = await Promise.all([
      PointTransaction.countDocuments({
        userId,
        createdAt: { $gte: thirtyDaysAgo }
      }),
      PointTransaction.countDocuments({
        userId,
        category: 'emergency',
        createdAt: { $gte: thirtyDaysAgo }
      }),
      PointTransaction.countDocuments({
        userId,
        status: 'failed',
        createdAt: { $gte: thirtyDaysAgo }
      })
    ]);

    // Check for rapid transaction days
    const dailyTransactions = await PointTransaction.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      {
        $match: { count: { $gte: 20 } }
      }
    ]);

    return {
      totalTransactions: totalStats,
      rapidTransactionDays: dailyTransactions.length,
      emergencyTransactionCount: emergencyStats,
      failedTransactionCount: failedStats
    };
  }

  /**
   * Generate recommendations based on risk factors
   */
  private generateRecommendations(riskFactors: RiskFactor[], overallRiskScore: number): string[] {
    const recommendations: string[] = [];

    if (overallRiskScore >= 80) {
      recommendations.push('Consider immediate account suspension');
      recommendations.push('Conduct thorough fraud investigation');
    } else if (overallRiskScore >= 60) {
      recommendations.push('Place account under enhanced monitoring');
      recommendations.push('Require additional verification for high-value transactions');
    } else if (overallRiskScore >= 40) {
      recommendations.push('Monitor account activity closely');
      recommendations.push('Consider implementing transaction limits');
    }

    // Specific recommendations based on risk factors
    riskFactors.forEach(factor => {
      switch (factor.type) {
        case 'rapid_transaction_pattern':
          recommendations.push('Implement stricter rate limiting');
          break;
        case 'excessive_emergency_usage':
          recommendations.push('Review emergency transaction eligibility');
          break;
        case 'new_account_high_activity':
          recommendations.push('Require identity verification');
          break;
        case 'high_fraud_score':
          recommendations.push('Review recent transactions for patterns');
          break;
      }
    });

    return [...new Set(recommendations)]; // Remove duplicates
  }
}