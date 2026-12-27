import mongoose from 'mongoose';
import { IPointTransaction } from '../../../models/PointTransaction';
import PointTransaction from '../../../models/PointTransaction';
import User from '../../../models/User';
import { BehavioralAnalysisService } from './behavioralAnalysisService';
import { FraudScoringService } from './fraudScoringService';

export interface FraudDetectionResult {
  isValid: boolean;
  riskScore: number;
  flags: FraudFlag[];
  recommendedAction: 'allow' | 'review' | 'block';
  reason?: string;
}

export interface FraudFlag {
  type: FraudFlagType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  metadata?: Record<string, any>;
}

export enum FraudFlagType {
  RAPID_TRANSACTIONS = 'rapid_transactions',
  UNUSUAL_AMOUNT = 'unusual_amount',
  SUSPICIOUS_PATTERN = 'suspicious_pattern',
  VELOCITY_ANOMALY = 'velocity_anomaly',
  DUPLICATE_TRANSACTION = 'duplicate_transaction',
  ACCOUNT_ANOMALY = 'account_anomaly',
  TIME_ANOMALY = 'time_anomaly',
  BEHAVIORAL_ANOMALY = 'behavioral_anomaly',
  AMOUNT_MANIPULATION = 'amount_manipulation',
  CATEGORY_ABUSE = 'category_abuse'
}

export interface TransactionValidationContext {
  userId: string;
  amount: number;
  category: string;
  type: 'earned' | 'spent';
  reason: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
}

export class FraudDetectionService {
  private behavioralAnalysis: BehavioralAnalysisService;
  private fraudScoring: FraudScoringService;

  constructor() {
    this.behavioralAnalysis = new BehavioralAnalysisService();
    this.fraudScoring = new FraudScoringService();
  }

  /**
   * Main fraud detection method for point transactions
   */
  async validateTransaction(context: TransactionValidationContext): Promise<FraudDetectionResult> {
    const flags: FraudFlag[] = [];
    let riskScore = 0;

    try {
      // 1. Check for rapid transactions
      const rapidTransactionFlags = await this.checkRapidTransactions(context);
      flags.push(...rapidTransactionFlags);

      // 2. Check for unusual amounts
      const amountFlags = await this.checkUnusualAmounts(context);
      flags.push(...amountFlags);

      // 3. Check for duplicate transactions
      const duplicateFlags = await this.checkDuplicateTransactions(context);
      flags.push(...duplicateFlags);

      // 4. Check for velocity anomalies
      const velocityFlags = await this.checkVelocityAnomalies(context);
      flags.push(...velocityFlags);

      // 5. Check for behavioral anomalies
      const behavioralFlags = await this.behavioralAnalysis.analyzeTransaction(context);
      flags.push(...behavioralFlags);

      // 6. Check for time-based anomalies
      const timeFlags = await this.checkTimeAnomalies(context);
      flags.push(...timeFlags);

      // 7. Check for category abuse
      const categoryFlags = await this.checkCategoryAbuse(context);
      flags.push(...categoryFlags);

      // Calculate overall risk score
      riskScore = this.fraudScoring.calculateRiskScore(flags, context);

      // Determine recommended action
      const recommendedAction = this.determineAction(riskScore, flags);

      return {
        isValid: recommendedAction === 'allow',
        riskScore,
        flags,
        recommendedAction,
        reason: this.generateReason(flags, riskScore)
      };

    } catch (error) {
      console.error('Error in fraud detection:', error);
      
      // In case of error, be conservative and flag for review
      return {
        isValid: false,
        riskScore: 100,
        flags: [{
          type: FraudFlagType.ACCOUNT_ANOMALY,
          severity: 'critical',
          description: 'Fraud detection system error - manual review required'
        }],
        recommendedAction: 'review',
        reason: 'System error during fraud detection'
      };
    }
  }

  /**
   * Check for rapid successive transactions
   */
  private async checkRapidTransactions(context: TransactionValidationContext): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];
    const timeWindow = 5 * 60 * 1000; // 5 minutes
    const maxTransactions = 10;

    const recentTransactions = await PointTransaction.find({
      userId: context.userId,
      createdAt: { $gte: new Date(context.timestamp.getTime() - timeWindow) },
      status: { $in: ['pending', 'completed'] }
    }).countDocuments();

    if (recentTransactions >= maxTransactions) {
      flags.push({
        type: FraudFlagType.RAPID_TRANSACTIONS,
        severity: 'high',
        description: `${recentTransactions} transactions in ${timeWindow / 60000} minutes`,
        metadata: { count: recentTransactions, timeWindow }
      });
    }

    // Check for burst patterns (many transactions in very short time)
    const burstWindow = 30 * 1000; // 30 seconds
    const burstTransactions = await PointTransaction.find({
      userId: context.userId,
      createdAt: { $gte: new Date(context.timestamp.getTime() - burstWindow) },
      status: { $in: ['pending', 'completed'] }
    }).countDocuments();

    if (burstTransactions >= 5) {
      flags.push({
        type: FraudFlagType.RAPID_TRANSACTIONS,
        severity: 'critical',
        description: `${burstTransactions} transactions in ${burstWindow / 1000} seconds`,
        metadata: { count: burstTransactions, timeWindow: burstWindow }
      });
    }

    return flags;
  }

  /**
   * Check for unusual transaction amounts
   */
  private async checkUnusualAmounts(context: TransactionValidationContext): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];

    // Get user's transaction history for baseline
    const userTransactions = await PointTransaction.find({
      userId: context.userId,
      category: context.category,
      type: context.type,
      status: 'completed',
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // Last 30 days
    }).select('amount').limit(100);

    if (userTransactions.length > 5) {
      const amounts = userTransactions.map(t => t.amount);
      const avgAmount = amounts.reduce((sum, amt) => sum + amt, 0) / amounts.length;
      const maxAmount = Math.max(...amounts);

      // Flag if amount is significantly higher than user's average
      if (context.amount > avgAmount * 3 && context.amount > 100) {
        flags.push({
          type: FraudFlagType.UNUSUAL_AMOUNT,
          severity: context.amount > avgAmount * 5 ? 'high' : 'medium',
          description: `Amount ${context.amount} is ${(context.amount / avgAmount).toFixed(1)}x user's average`,
          metadata: { amount: context.amount, avgAmount, ratio: context.amount / avgAmount }
        });
      }

      // Flag if amount is much higher than user's historical maximum
      if (context.amount > maxAmount * 2 && context.amount > 200) {
        flags.push({
          type: FraudFlagType.UNUSUAL_AMOUNT,
          severity: 'high',
          description: `Amount ${context.amount} exceeds historical maximum by ${((context.amount / maxAmount - 1) * 100).toFixed(0)}%`,
          metadata: { amount: context.amount, maxAmount, ratio: context.amount / maxAmount }
        });
      }
    }

    // Check for suspiciously round numbers in large amounts
    if (context.amount >= 500 && context.amount % 100 === 0) {
      flags.push({
        type: FraudFlagType.AMOUNT_MANIPULATION,
        severity: 'low',
        description: `Large round number amount: ${context.amount}`,
        metadata: { amount: context.amount }
      });
    }

    // Check for maximum limits per category
    const categoryLimits = {
      'daily_activity': 100,
      'challenge': 200,
      'quiz': 50,
      'content': 150,
      'emergency': 300,
      'bonus': 500,
      'admin_adjustment': 1000
    };

    const limit = categoryLimits[context.category as keyof typeof categoryLimits];
    if (limit && context.amount > limit) {
      flags.push({
        type: FraudFlagType.UNUSUAL_AMOUNT,
        severity: context.amount > limit * 2 ? 'critical' : 'high',
        description: `Amount ${context.amount} exceeds category limit of ${limit}`,
        metadata: { amount: context.amount, limit, category: context.category }
      });
    }

    return flags;
  }

  /**
   * Check for duplicate transactions
   */
  private async checkDuplicateTransactions(context: TransactionValidationContext): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];
    const timeWindow = 10 * 60 * 1000; // 10 minutes

    // Look for identical transactions
    const duplicates = await PointTransaction.find({
      userId: context.userId,
      amount: context.amount,
      category: context.category,
      type: context.type,
      reason: context.reason,
      createdAt: { $gte: new Date(context.timestamp.getTime() - timeWindow) },
      status: { $in: ['pending', 'completed'] }
    });

    if (duplicates.length > 0) {
      flags.push({
        type: FraudFlagType.DUPLICATE_TRANSACTION,
        severity: duplicates.length > 2 ? 'high' : 'medium',
        description: `${duplicates.length + 1} identical transactions in ${timeWindow / 60000} minutes`,
        metadata: { duplicateCount: duplicates.length, timeWindow }
      });
    }

    return flags;
  }

  /**
   * Check for velocity anomalies (earning/spending patterns)
   */
  private async checkVelocityAnomalies(context: TransactionValidationContext): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];
    const timeWindow = 24 * 60 * 60 * 1000; // 24 hours

    // Check daily earning velocity
    if (context.type === 'earned') {
      const dailyEarnings = await PointTransaction.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(context.userId),
            type: 'earned',
            status: 'completed',
            createdAt: { $gte: new Date(context.timestamp.getTime() - timeWindow) }
          }
        },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: '$amount' },
            transactionCount: { $sum: 1 }
          }
        }
      ]);

      const dailyTotal = dailyEarnings[0]?.totalAmount || 0;
      const projectedDaily = dailyTotal + context.amount;

      // Flag if daily earnings exceed reasonable limits
      if (projectedDaily > 1000) {
        flags.push({
          type: FraudFlagType.VELOCITY_ANOMALY,
          severity: projectedDaily > 2000 ? 'critical' : 'high',
          description: `Daily earnings of ${projectedDaily} points exceed normal limits`,
          metadata: { dailyTotal, projectedDaily, limit: 1000 }
        });
      }
    }

    // Check spending velocity
    if (context.type === 'spent') {
      const dailySpending = await PointTransaction.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(context.userId),
            type: 'spent',
            status: 'completed',
            createdAt: { $gte: new Date(context.timestamp.getTime() - timeWindow) }
          }
        },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: '$amount' },
            transactionCount: { $sum: 1 }
          }
        }
      ]);

      const dailySpent = dailySpending[0]?.totalAmount || 0;
      const projectedSpent = dailySpent + context.amount;

      // Flag if daily spending is unusually high
      if (projectedSpent > 800) {
        flags.push({
          type: FraudFlagType.VELOCITY_ANOMALY,
          severity: projectedSpent > 1500 ? 'high' : 'medium',
          description: `Daily spending of ${projectedSpent} points is unusually high`,
          metadata: { dailySpent, projectedSpent, limit: 800 }
        });
      }
    }

    return flags;
  }

  /**
   * Check for time-based anomalies
   */
  private async checkTimeAnomalies(context: TransactionValidationContext): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];
    const hour = context.timestamp.getHours();

    // Flag transactions during unusual hours (2 AM - 5 AM)
    if (hour >= 2 && hour <= 5) {
      // Get user's typical activity hours
      const recentTransactions = await PointTransaction.find({
        userId: context.userId,
        status: 'completed',
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Last 7 days
      }).select('createdAt').limit(50);

      const typicalHours = recentTransactions.map(t => t.createdAt.getHours());
      const nightTransactions = typicalHours.filter(h => h >= 2 && h <= 5).length;
      const nightPercentage = nightTransactions / typicalHours.length;

      // Flag if this is unusual for the user
      if (nightPercentage < 0.1 && typicalHours.length > 10) {
        flags.push({
          type: FraudFlagType.TIME_ANOMALY,
          severity: 'medium',
          description: `Transaction at ${hour}:00 is unusual for this user`,
          metadata: { hour, nightPercentage, typicalHours: typicalHours.length }
        });
      }
    }

    return flags;
  }

  /**
   * Check for category abuse patterns
   */
  private async checkCategoryAbuse(context: TransactionValidationContext): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];
    const timeWindow = 24 * 60 * 60 * 1000; // 24 hours

    // Check for excessive use of specific categories
    const categoryLimits = {
      'daily_activity': { maxTransactions: 10, maxAmount: 500 },
      'challenge': { maxTransactions: 5, maxAmount: 800 },
      'quiz': { maxTransactions: 3, maxAmount: 150 },
      'content': { maxTransactions: 8, maxAmount: 600 },
      'emergency': { maxTransactions: 2, maxAmount: 400 }
    };

    const limit = categoryLimits[context.category as keyof typeof categoryLimits];
    if (limit) {
      const categoryTransactions = await PointTransaction.find({
        userId: context.userId,
        category: context.category,
        type: context.type,
        status: { $in: ['pending', 'completed'] },
        createdAt: { $gte: new Date(context.timestamp.getTime() - timeWindow) }
      });

      const transactionCount = categoryTransactions.length + 1; // Including current
      const totalAmount = categoryTransactions.reduce((sum, t) => sum + t.amount, 0) + context.amount;

      if (transactionCount > limit.maxTransactions) {
        flags.push({
          type: FraudFlagType.CATEGORY_ABUSE,
          severity: 'high',
          description: `${transactionCount} ${context.category} transactions exceed daily limit of ${limit.maxTransactions}`,
          metadata: { category: context.category, count: transactionCount, limit: limit.maxTransactions }
        });
      }

      if (totalAmount > limit.maxAmount) {
        flags.push({
          type: FraudFlagType.CATEGORY_ABUSE,
          severity: 'high',
          description: `${context.category} total amount ${totalAmount} exceeds daily limit of ${limit.maxAmount}`,
          metadata: { category: context.category, amount: totalAmount, limit: limit.maxAmount }
        });
      }
    }

    return flags;
  }

  /**
   * Determine recommended action based on risk score and flags
   */
  private determineAction(riskScore: number, flags: FraudFlag[]): 'allow' | 'review' | 'block' {
    const criticalFlags = flags.filter(f => f.severity === 'critical');
    const highFlags = flags.filter(f => f.severity === 'high');

    if (criticalFlags.length > 0 || riskScore >= 90) {
      return 'block';
    }

    if (highFlags.length >= 2 || riskScore >= 70) {
      return 'review';
    }

    if (riskScore >= 50) {
      return 'review';
    }

    return 'allow';
  }

  /**
   * Generate human-readable reason for the decision
   */
  private generateReason(flags: FraudFlag[], riskScore: number): string {
    if (flags.length === 0) {
      return 'Transaction appears normal';
    }

    const criticalFlags = flags.filter(f => f.severity === 'critical');
    const highFlags = flags.filter(f => f.severity === 'high');

    if (criticalFlags.length > 0) {
      return `Critical fraud indicators: ${criticalFlags.map(f => f.description).join(', ')}`;
    }

    if (highFlags.length > 0) {
      return `High risk indicators: ${highFlags.map(f => f.description).join(', ')}`;
    }

    return `Moderate risk (score: ${riskScore}): ${flags.slice(0, 2).map(f => f.description).join(', ')}`;
  }

  /**
   * Get fraud statistics for a user
   */
  async getUserFraudStats(userId: string, days: number = 30): Promise<{
    totalTransactions: number;
    flaggedTransactions: number;
    averageRiskScore: number;
    commonFlags: string[];
  }> {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const transactions = await PointTransaction.find({
      userId,
      createdAt: { $gte: startDate },
      status: { $in: ['completed', 'pending'] }
    }).select('validationChecks');

    const totalTransactions = transactions.length;
    const flaggedTransactions = transactions.filter(t => 
      t.validationChecks?.fraudScore && t.validationChecks.fraudScore > 30
    ).length;

    const averageRiskScore = transactions.reduce((sum, t) => 
      sum + (t.validationChecks?.fraudScore || 0), 0
    ) / totalTransactions || 0;

    return {
      totalTransactions,
      flaggedTransactions,
      averageRiskScore: Math.round(averageRiskScore),
      commonFlags: [] // Would need to store flags in database to implement this
    };
  }
}