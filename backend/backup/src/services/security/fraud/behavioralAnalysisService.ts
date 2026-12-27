import mongoose from 'mongoose';
import PointTransaction from '../../../models/PointTransaction';
import User from '../../../models/User';
import { FraudFlag, FraudFlagType, TransactionValidationContext } from './fraudDetectionService';

export interface UserBehaviorProfile {
  userId: string;
  transactionPatterns: TransactionPattern[];
  timePatterns: TimePattern[];
  categoryPreferences: CategoryPreference[];
  riskProfile: RiskProfile;
  lastUpdated: Date;
}

export interface TransactionPattern {
  category: string;
  type: 'earned' | 'spent';
  averageAmount: number;
  frequency: number; // transactions per day
  variance: number;
  timeOfDay: number[]; // preferred hours
}

export interface TimePattern {
  dayOfWeek: number;
  hourOfDay: number;
  frequency: number;
  isTypical: boolean;
}

export interface CategoryPreference {
  category: string;
  frequency: number;
  averageAmount: number;
  lastUsed: Date;
}

export interface RiskProfile {
  overallRiskScore: number;
  volatilityScore: number;
  consistencyScore: number;
  anomalyHistory: AnomalyRecord[];
}

export interface AnomalyRecord {
  date: Date;
  type: string;
  severity: string;
  resolved: boolean;
}

export class BehavioralAnalysisService {
  private readonly ANALYSIS_WINDOW_DAYS = 30;
  private readonly MIN_TRANSACTIONS_FOR_PROFILE = 10;

  /**
   * Analyze a transaction against user's behavioral profile
   */
  async analyzeTransaction(context: TransactionValidationContext): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];

    try {
      // Get or create user behavior profile
      const profile = await this.getUserBehaviorProfile(context.userId);
      
      if (!profile) {
        // Not enough data for behavioral analysis
        return [];
      }

      // Analyze transaction patterns
      const patternFlags = await this.analyzeTransactionPatterns(context, profile);
      flags.push(...patternFlags);

      // Analyze time patterns
      const timeFlags = await this.analyzeTimePatterns(context, profile);
      flags.push(...timeFlags);

      // Analyze category usage patterns
      const categoryFlags = await this.analyzeCategoryPatterns(context, profile);
      flags.push(...categoryFlags);

      // Analyze amount patterns
      const amountFlags = await this.analyzeAmountPatterns(context, profile);
      flags.push(...amountFlags);

      return flags;

    } catch (error) {
      console.error('Error in behavioral analysis:', error);
      return [];
    }
  }

  /**
   * Get or build user behavior profile
   */
  async getUserBehaviorProfile(userId: string): Promise<UserBehaviorProfile | null> {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - this.ANALYSIS_WINDOW_DAYS * 24 * 60 * 60 * 1000);

    // Get user's transaction history
    const transactions = await PointTransaction.find({
      userId,
      status: 'completed',
      createdAt: { $gte: startDate, $lte: endDate }
    }).sort({ createdAt: -1 });

    if (transactions.length < this.MIN_TRANSACTIONS_FOR_PROFILE) {
      return null;
    }

    // Build behavior profile
    const transactionPatterns = this.buildTransactionPatterns(transactions);
    const timePatterns = this.buildTimePatterns(transactions);
    const categoryPreferences = this.buildCategoryPreferences(transactions);
    const riskProfile = this.buildRiskProfile(transactions);

    return {
      userId,
      transactionPatterns,
      timePatterns,
      categoryPreferences,
      riskProfile,
      lastUpdated: new Date()
    };
  }

  /**
   * Build transaction patterns from historical data
   */
  private buildTransactionPatterns(transactions: any[]): TransactionPattern[] {
    const patterns: Map<string, TransactionPattern> = new Map();

    // Group transactions by category and type
    const groups = transactions.reduce((acc, tx) => {
      const key = `${tx.category}_${tx.type}`;
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(tx);
      return acc;
    }, {} as Record<string, any[]>);

    // Calculate patterns for each group
    Object.entries(groups).forEach(([key, txs]) => {
      const [category, type] = key.split('_');
      const transactions = txs as any[];
      const amounts = transactions.map((tx: any) => tx.amount);
      const averageAmount = amounts.reduce((sum: number, amt: number) => sum + amt, 0) / amounts.length;
      const variance = this.calculateVariance(amounts, averageAmount);
      const frequency = transactions.length / this.ANALYSIS_WINDOW_DAYS;
      const timeOfDay = transactions.map((tx: any) => tx.createdAt.getHours());

      patterns.set(key, {
        category,
        type: type as 'earned' | 'spent',
        averageAmount,
        frequency,
        variance,
        timeOfDay: this.getTypicalHours(timeOfDay)
      });
    });

    return Array.from(patterns.values());
  }

  /**
   * Build time patterns from historical data
   */
  private buildTimePatterns(transactions: any[]): TimePattern[] {
    const timeMap: Map<string, number> = new Map();

    // Count transactions by day of week and hour
    transactions.forEach(tx => {
      const date = new Date(tx.createdAt);
      const dayOfWeek = date.getDay();
      const hourOfDay = date.getHours();
      const key = `${dayOfWeek}_${hourOfDay}`;
      
      timeMap.set(key, (timeMap.get(key) || 0) + 1);
    });

    // Convert to patterns
    const patterns: TimePattern[] = [];
    const totalTransactions = transactions.length;

    timeMap.forEach((frequency, key) => {
      const [dayOfWeek, hourOfDay] = key.split('_').map(Number);
      const relativeFrequency = frequency / totalTransactions;
      
      patterns.push({
        dayOfWeek,
        hourOfDay,
        frequency: relativeFrequency,
        isTypical: relativeFrequency > 0.05 // More than 5% of transactions
      });
    });

    return patterns.sort((a, b) => b.frequency - a.frequency);
  }

  /**
   * Build category preferences from historical data
   */
  private buildCategoryPreferences(transactions: any[]): CategoryPreference[] {
    const categoryMap: Map<string, { count: number; totalAmount: number; lastUsed: Date }> = new Map();

    transactions.forEach(tx => {
      const category = tx.category;
      const existing = categoryMap.get(category) || { count: 0, totalAmount: 0, lastUsed: new Date(0) };
      
      categoryMap.set(category, {
        count: existing.count + 1,
        totalAmount: existing.totalAmount + tx.amount,
        lastUsed: tx.createdAt > existing.lastUsed ? tx.createdAt : existing.lastUsed
      });
    });

    const preferences: CategoryPreference[] = [];
    const totalTransactions = transactions.length;

    categoryMap.forEach((data, category) => {
      preferences.push({
        category,
        frequency: data.count / totalTransactions,
        averageAmount: data.totalAmount / data.count,
        lastUsed: data.lastUsed
      });
    });

    return preferences.sort((a, b) => b.frequency - a.frequency);
  }

  /**
   * Build risk profile from historical data
   */
  private buildRiskProfile(transactions: any[]): RiskProfile {
    const amounts = transactions.map(tx => tx.amount);
    const avgAmount = amounts.reduce((sum, amt) => sum + amt, 0) / amounts.length;
    const variance = this.calculateVariance(amounts, avgAmount);
    
    // Calculate volatility score (0-100)
    const volatilityScore = Math.min(100, (variance / avgAmount) * 10);
    
    // Calculate consistency score (0-100, higher is more consistent)
    const consistencyScore = Math.max(0, 100 - volatilityScore);
    
    // Calculate overall risk score
    const overallRiskScore = this.calculateOverallRiskScore(transactions, volatilityScore);

    return {
      overallRiskScore,
      volatilityScore,
      consistencyScore,
      anomalyHistory: [] // Would be populated from stored anomaly records
    };
  }

  /**
   * Analyze transaction patterns for anomalies
   */
  private async analyzeTransactionPatterns(
    context: TransactionValidationContext, 
    profile: UserBehaviorProfile
  ): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];
    const key = `${context.category}_${context.type}`;
    
    const pattern = profile.transactionPatterns.find(p => 
      p.category === context.category && p.type === context.type
    );

    if (!pattern) {
      // New category/type combination for user
      flags.push({
        type: FraudFlagType.BEHAVIORAL_ANOMALY,
        severity: 'medium',
        description: `First time using ${context.category} ${context.type} transaction`,
        metadata: { category: context.category, type: context.type }
      });
      return flags;
    }

    // Check if amount deviates significantly from pattern
    const amountDeviation = Math.abs(context.amount - pattern.averageAmount) / pattern.averageAmount;
    if (amountDeviation > 2.0 && context.amount > pattern.averageAmount * 1.5) {
      flags.push({
        type: FraudFlagType.BEHAVIORAL_ANOMALY,
        severity: amountDeviation > 3.0 ? 'high' : 'medium',
        description: `Amount ${context.amount} deviates ${(amountDeviation * 100).toFixed(0)}% from typical ${pattern.averageAmount.toFixed(0)}`,
        metadata: { 
          amount: context.amount, 
          typical: pattern.averageAmount, 
          deviation: amountDeviation 
        }
      });
    }

    return flags;
  }

  /**
   * Analyze time patterns for anomalies
   */
  private async analyzeTimePatterns(
    context: TransactionValidationContext, 
    profile: UserBehaviorProfile
  ): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];
    const dayOfWeek = context.timestamp.getDay();
    const hourOfDay = context.timestamp.getHours();

    // Find matching time pattern
    const timePattern = profile.timePatterns.find(p => 
      p.dayOfWeek === dayOfWeek && p.hourOfDay === hourOfDay
    );

    if (!timePattern || !timePattern.isTypical) {
      // Check if this is completely outside user's normal hours
      const typicalHours = profile.timePatterns
        .filter(p => p.isTypical)
        .map(p => p.hourOfDay);

      if (typicalHours.length > 0 && !typicalHours.includes(hourOfDay)) {
        flags.push({
          type: FraudFlagType.BEHAVIORAL_ANOMALY,
          severity: 'medium',
          description: `Transaction at ${hourOfDay}:00 is outside typical hours (${typicalHours.join(', ')})`,
          metadata: { 
            hour: hourOfDay, 
            typicalHours,
            dayOfWeek 
          }
        });
      }
    }

    return flags;
  }

  /**
   * Analyze category usage patterns
   */
  private async analyzeCategoryPatterns(
    context: TransactionValidationContext, 
    profile: UserBehaviorProfile
  ): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];
    
    const categoryPref = profile.categoryPreferences.find(p => p.category === context.category);
    
    if (!categoryPref) {
      flags.push({
        type: FraudFlagType.BEHAVIORAL_ANOMALY,
        severity: 'low',
        description: `First time using category: ${context.category}`,
        metadata: { category: context.category }
      });
      return flags;
    }

    // Check if category hasn't been used recently
    const daysSinceLastUse = (context.timestamp.getTime() - categoryPref.lastUsed.getTime()) / (24 * 60 * 60 * 1000);
    
    if (daysSinceLastUse > 14 && categoryPref.frequency < 0.1) {
      flags.push({
        type: FraudFlagType.BEHAVIORAL_ANOMALY,
        severity: 'low',
        description: `Category ${context.category} not used for ${Math.round(daysSinceLastUse)} days`,
        metadata: { 
          category: context.category, 
          daysSinceLastUse: Math.round(daysSinceLastUse),
          frequency: categoryPref.frequency
        }
      });
    }

    return flags;
  }

  /**
   * Analyze amount patterns for anomalies
   */
  private async analyzeAmountPatterns(
    context: TransactionValidationContext, 
    profile: UserBehaviorProfile
  ): Promise<FraudFlag[]> {
    const flags: FraudFlag[] = [];
    
    // Find similar transactions in user's history
    const similarPattern = profile.transactionPatterns.find(p => 
      p.category === context.category && p.type === context.type
    );

    if (similarPattern) {
      const zScore = Math.abs(context.amount - similarPattern.averageAmount) / Math.sqrt(similarPattern.variance);
      
      if (zScore > 2.5) {
        flags.push({
          type: FraudFlagType.BEHAVIORAL_ANOMALY,
          severity: zScore > 3.5 ? 'high' : 'medium',
          description: `Amount ${context.amount} is ${zScore.toFixed(1)} standard deviations from user's pattern`,
          metadata: { 
            amount: context.amount,
            average: similarPattern.averageAmount,
            zScore: zScore.toFixed(2)
          }
        });
      }
    }

    return flags;
  }

  /**
   * Calculate variance of an array of numbers
   */
  private calculateVariance(values: number[], mean: number): number {
    if (values.length <= 1) return 0;
    
    const squaredDiffs = values.map(value => Math.pow(value - mean, 2));
    return squaredDiffs.reduce((sum, diff) => sum + diff, 0) / (values.length - 1);
  }

  /**
   * Get typical hours from hour array
   */
  private getTypicalHours(hours: number[]): number[] {
    const hourCounts: Map<number, number> = new Map();
    
    hours.forEach(hour => {
      hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
    });

    const threshold = Math.max(1, hours.length * 0.1); // At least 10% of transactions
    
    return Array.from(hourCounts.entries())
      .filter(([_, count]) => count >= threshold)
      .map(([hour, _]) => hour)
      .sort((a, b) => a - b);
  }

  /**
   * Calculate overall risk score
   */
  private calculateOverallRiskScore(transactions: any[], volatilityScore: number): number {
    let riskScore = 0;

    // Base risk from volatility
    riskScore += volatilityScore * 0.3;

    // Risk from high-value transactions
    const highValueTxs = transactions.filter(tx => tx.amount > 500).length;
    riskScore += Math.min(30, highValueTxs * 5);

    // Risk from failed transactions (if any)
    const failedTxs = transactions.filter(tx => tx.status === 'failed').length;
    riskScore += Math.min(20, failedTxs * 10);

    // Risk from emergency category usage
    const emergencyTxs = transactions.filter(tx => tx.category === 'emergency').length;
    riskScore += Math.min(15, emergencyTxs * 3);

    return Math.min(100, Math.max(0, riskScore));
  }

  /**
   * Update user behavior profile with new transaction
   */
  async updateBehaviorProfile(userId: string, transaction: any): Promise<void> {
    // This would update the stored behavior profile
    // For now, profiles are calculated on-demand
    // In production, you might want to cache profiles and update incrementally
  }

  /**
   * Get behavior insights for a user
   */
  async getBehaviorInsights(userId: string): Promise<{
    riskLevel: 'low' | 'medium' | 'high';
    primaryCategories: string[];
    typicalTransactionTime: string;
    averageTransactionAmount: number;
    consistencyScore: number;
  }> {
    const profile = await this.getUserBehaviorProfile(userId);
    
    if (!profile) {
      return {
        riskLevel: 'medium',
        primaryCategories: [],
        typicalTransactionTime: 'Unknown',
        averageTransactionAmount: 0,
        consistencyScore: 0
      };
    }

    const riskLevel = profile.riskProfile.overallRiskScore < 30 ? 'low' : 
                     profile.riskProfile.overallRiskScore < 70 ? 'medium' : 'high';

    const primaryCategories = profile.categoryPreferences
      .slice(0, 3)
      .map(p => p.category);

    const typicalHours = profile.timePatterns
      .filter(p => p.isTypical)
      .slice(0, 3)
      .map(p => `${p.hourOfDay}:00`);

    const averageAmount = profile.transactionPatterns
      .reduce((sum, p) => sum + p.averageAmount, 0) / profile.transactionPatterns.length || 0;

    return {
      riskLevel,
      primaryCategories,
      typicalTransactionTime: typicalHours.join(', ') || 'Various',
      averageTransactionAmount: Math.round(averageAmount),
      consistencyScore: Math.round(profile.riskProfile.consistencyScore)
    };
  }
}