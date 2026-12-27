import { FraudFlag, FraudFlagType, TransactionValidationContext } from './fraudDetectionService';

export interface ScoringWeights {
  flagTypeWeights: Record<FraudFlagType, number>;
  severityMultipliers: Record<string, number>;
  contextFactors: ContextFactors;
}

export interface ContextFactors {
  amountThresholds: AmountThreshold[];
  categoryRiskLevels: Record<string, number>;
  timeFactors: TimeFactor[];
  userFactors: UserFactor[];
}

export interface AmountThreshold {
  min: number;
  max: number;
  multiplier: number;
}

export interface TimeFactor {
  startHour: number;
  endHour: number;
  multiplier: number;
  description: string;
}

export interface UserFactor {
  condition: string;
  multiplier: number;
  description: string;
}

export class FraudScoringService {
  private readonly scoringWeights: ScoringWeights;

  constructor() {
    this.scoringWeights = this.initializeScoringWeights();
  }

  /**
   * Calculate overall risk score for a transaction
   */
  calculateRiskScore(flags: FraudFlag[], context: TransactionValidationContext): number {
    let baseScore = 0;
    let maxSeverityScore = 0;

    // Calculate base score from flags
    flags.forEach(flag => {
      const flagWeight = this.scoringWeights.flagTypeWeights[flag.type] || 10;
      const severityMultiplier = this.scoringWeights.severityMultipliers[flag.severity] || 1;
      
      const flagScore = flagWeight * severityMultiplier;
      baseScore += flagScore;
      
      // Track highest individual flag score
      maxSeverityScore = Math.max(maxSeverityScore, flagScore);
    });

    // Apply context factors
    const contextMultiplier = this.calculateContextMultiplier(context);
    let finalScore = baseScore * contextMultiplier;

    // Apply diminishing returns for multiple flags
    if (flags.length > 1) {
      const diminishingFactor = this.calculateDiminishingFactor(flags.length);
      finalScore = finalScore * diminishingFactor;
    }

    // Ensure critical flags always result in high scores
    if (flags.some(f => f.severity === 'critical')) {
      finalScore = Math.max(finalScore, 85);
    }

    // Cap the score at 100
    return Math.min(100, Math.max(0, Math.round(finalScore)));
  }

  /**
   * Calculate context-based multiplier
   */
  private calculateContextMultiplier(context: TransactionValidationContext): number {
    let multiplier = 1.0;

    // Amount-based factors
    const amountFactor = this.getAmountFactor(context.amount);
    multiplier *= amountFactor;

    // Category-based factors
    const categoryRisk = this.scoringWeights.contextFactors.categoryRiskLevels[context.category] || 1.0;
    multiplier *= categoryRisk;

    // Time-based factors
    const timeFactor = this.getTimeFactor(context.timestamp);
    multiplier *= timeFactor;

    return multiplier;
  }

  /**
   * Get amount-based risk factor
   */
  private getAmountFactor(amount: number): number {
    const thresholds = this.scoringWeights.contextFactors.amountThresholds;
    
    for (const threshold of thresholds) {
      if (amount >= threshold.min && amount < threshold.max) {
        return threshold.multiplier;
      }
    }

    // Default for very high amounts
    if (amount >= 1000) {
      return 1.5;
    }

    return 1.0;
  }

  /**
   * Get time-based risk factor
   */
  private getTimeFactor(timestamp: Date): number {
    const hour = timestamp.getHours();
    const timeFactors = this.scoringWeights.contextFactors.timeFactors;

    for (const factor of timeFactors) {
      if (hour >= factor.startHour && hour <= factor.endHour) {
        return factor.multiplier;
      }
    }

    return 1.0;
  }

  /**
   * Calculate diminishing returns factor for multiple flags
   */
  private calculateDiminishingFactor(flagCount: number): number {
    // Diminishing returns: each additional flag contributes less
    if (flagCount <= 1) return 1.0;
    if (flagCount === 2) return 0.9;
    if (flagCount === 3) return 0.8;
    if (flagCount === 4) return 0.75;
    return 0.7; // Maximum diminishing for 5+ flags
  }

  /**
   * Initialize scoring weights and factors
   */
  private initializeScoringWeights(): ScoringWeights {
    return {
      flagTypeWeights: {
        [FraudFlagType.RAPID_TRANSACTIONS]: 25,
        [FraudFlagType.UNUSUAL_AMOUNT]: 20,
        [FraudFlagType.SUSPICIOUS_PATTERN]: 30,
        [FraudFlagType.VELOCITY_ANOMALY]: 25,
        [FraudFlagType.DUPLICATE_TRANSACTION]: 15,
        [FraudFlagType.ACCOUNT_ANOMALY]: 35,
        [FraudFlagType.TIME_ANOMALY]: 10,
        [FraudFlagType.BEHAVIORAL_ANOMALY]: 15,
        [FraudFlagType.AMOUNT_MANIPULATION]: 20,
        [FraudFlagType.CATEGORY_ABUSE]: 25
      },
      
      severityMultipliers: {
        'low': 0.5,
        'medium': 1.0,
        'high': 1.8,
        'critical': 2.5
      },
      
      contextFactors: {
        amountThresholds: [
          { min: 0, max: 50, multiplier: 0.8 },
          { min: 50, max: 200, multiplier: 1.0 },
          { min: 200, max: 500, multiplier: 1.2 },
          { min: 500, max: 1000, multiplier: 1.4 },
          { min: 1000, max: Infinity, multiplier: 1.6 }
        ],
        
        categoryRiskLevels: {
          'daily_activity': 0.8,
          'challenge': 1.0,
          'quiz': 0.9,
          'content': 1.1,
          'swipe_purchase': 1.0,
          'emergency': 1.3,
          'bonus': 1.2,
          'weekly_milestone': 0.9,
          'streak_bonus': 0.9,
          'admin_adjustment': 1.4
        },
        
        timeFactors: [
          { startHour: 2, endHour: 5, multiplier: 1.3, description: 'Late night hours' },
          { startHour: 6, endHour: 8, multiplier: 0.9, description: 'Early morning' },
          { startHour: 9, endHour: 17, multiplier: 0.8, description: 'Business hours' },
          { startHour: 18, endHour: 22, multiplier: 0.9, description: 'Evening hours' },
          { startHour: 23, endHour: 1, multiplier: 1.1, description: 'Late evening' }
        ],
        
        userFactors: [
          { condition: 'new_user', multiplier: 1.2, description: 'Account less than 7 days old' },
          { condition: 'high_activity', multiplier: 0.9, description: 'Consistently active user' },
          { condition: 'verified_user', multiplier: 0.8, description: 'Verified account' },
          { condition: 'premium_user', multiplier: 0.7, description: 'Premium subscription' }
        ]
      }
    };
  }

  /**
   * Get detailed scoring breakdown
   */
  getScoreBreakdown(flags: FraudFlag[], context: TransactionValidationContext): {
    baseScore: number;
    contextMultiplier: number;
    finalScore: number;
    flagContributions: Array<{
      type: FraudFlagType;
      severity: string;
      baseWeight: number;
      severityMultiplier: number;
      contribution: number;
    }>;
    contextFactors: {
      amountFactor: number;
      categoryFactor: number;
      timeFactor: number;
    };
  } {
    let baseScore = 0;
    const flagContributions: Array<{
      type: FraudFlagType;
      severity: string;
      baseWeight: number;
      severityMultiplier: number;
      contribution: number;
    }> = [];

    // Calculate flag contributions
    flags.forEach(flag => {
      const baseWeight = this.scoringWeights.flagTypeWeights[flag.type] || 10;
      const severityMultiplier = this.scoringWeights.severityMultipliers[flag.severity] || 1;
      const contribution = baseWeight * severityMultiplier;
      
      baseScore += contribution;
      flagContributions.push({
        type: flag.type,
        severity: flag.severity,
        baseWeight,
        severityMultiplier,
        contribution
      });
    });

    // Calculate context factors
    const amountFactor = this.getAmountFactor(context.amount);
    const categoryFactor = this.scoringWeights.contextFactors.categoryRiskLevels[context.category] || 1.0;
    const timeFactor = this.getTimeFactor(context.timestamp);
    const contextMultiplier = amountFactor * categoryFactor * timeFactor;

    // Apply diminishing returns
    const diminishingFactor = this.calculateDiminishingFactor(flags.length);
    let finalScore = baseScore * contextMultiplier * diminishingFactor;

    // Apply critical flag minimum
    if (flags.some(f => f.severity === 'critical')) {
      finalScore = Math.max(finalScore, 85);
    }

    finalScore = Math.min(100, Math.max(0, Math.round(finalScore)));

    return {
      baseScore: Math.round(baseScore),
      contextMultiplier: Math.round(contextMultiplier * 100) / 100,
      finalScore,
      flagContributions,
      contextFactors: {
        amountFactor: Math.round(amountFactor * 100) / 100,
        categoryFactor: Math.round(categoryFactor * 100) / 100,
        timeFactor: Math.round(timeFactor * 100) / 100
      }
    };
  }

  /**
   * Update scoring weights based on feedback
   */
  updateScoringWeights(
    flagType: FraudFlagType, 
    newWeight: number, 
    reason: string
  ): void {
    const oldWeight = this.scoringWeights.flagTypeWeights[flagType];
    this.scoringWeights.flagTypeWeights[flagType] = newWeight;
    
    console.log(`Updated scoring weight for ${flagType}: ${oldWeight} -> ${newWeight}. Reason: ${reason}`);
  }

  /**
   * Get risk level description
   */
  getRiskLevelDescription(score: number): {
    level: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    recommendedAction: string;
  } {
    if (score < 25) {
      return {
        level: 'low',
        description: 'Transaction appears normal with minimal risk indicators',
        recommendedAction: 'Allow transaction to proceed'
      };
    } else if (score < 50) {
      return {
        level: 'medium',
        description: 'Some risk indicators present but within acceptable range',
        recommendedAction: 'Allow with enhanced monitoring'
      };
    } else if (score < 75) {
      return {
        level: 'high',
        description: 'Multiple risk indicators or significant anomalies detected',
        recommendedAction: 'Hold for manual review'
      };
    } else {
      return {
        level: 'critical',
        description: 'High-risk transaction with multiple critical indicators',
        recommendedAction: 'Block transaction and investigate'
      };
    }
  }

  /**
   * Calculate confidence score for the fraud detection
   */
  calculateConfidenceScore(flags: FraudFlag[], context: TransactionValidationContext): number {
    let confidence = 50; // Base confidence

    // Increase confidence with more flags
    confidence += Math.min(30, flags.length * 8);

    // Increase confidence with higher severity flags
    const criticalFlags = flags.filter(f => f.severity === 'critical').length;
    const highFlags = flags.filter(f => f.severity === 'high').length;
    
    confidence += criticalFlags * 15;
    confidence += highFlags * 10;

    // Decrease confidence for behavioral anomalies (less certain)
    const behavioralFlags = flags.filter(f => f.type === FraudFlagType.BEHAVIORAL_ANOMALY).length;
    confidence -= behavioralFlags * 5;

    // Increase confidence for clear technical violations
    const technicalFlags = flags.filter(f => 
      f.type === FraudFlagType.RAPID_TRANSACTIONS || 
      f.type === FraudFlagType.DUPLICATE_TRANSACTION ||
      f.type === FraudFlagType.VELOCITY_ANOMALY
    ).length;
    confidence += technicalFlags * 12;

    return Math.min(100, Math.max(0, confidence));
  }

  /**
   * Get scoring statistics
   */
  getScoringStatistics(): {
    flagTypeWeights: Record<FraudFlagType, number>;
    averageScoreByCategory: Record<string, number>;
    mostCommonFlags: FraudFlagType[];
  } {
    return {
      flagTypeWeights: { ...this.scoringWeights.flagTypeWeights },
      averageScoreByCategory: { ...this.scoringWeights.contextFactors.categoryRiskLevels },
      mostCommonFlags: Object.keys(this.scoringWeights.flagTypeWeights) as FraudFlagType[]
    };
  }
}