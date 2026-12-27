/**
 * Risk scoring and decision engine for content filtering
 * Requirements: 1.4, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6 - Hybrid scoring and action recommendations
 */

import { 
  DetectedPattern, 
  FilterResult, 
  ActionRecommendation,
  UserProfile,
  ViolationRecord,
  ConversationContext
} from '../interfaces/DataInterfaces';
import { TierAnalysisResult } from './TierAnalyzer';

export interface RiskScoreComponents {
  patternScore: number;        // Score from pattern detection (0-100)
  mlScore: number;            // Score from ML prediction (0-100)
  contextScore: number;       // Score from conversation context (0-100)
  userHistoryScore: number;   // Score from user violation history (0-100)
  finalScore: number;         // Combined final score (0-100)
  confidence: number;         // Overall confidence (0-1)
}

export interface ActionThresholds {
  allow: { min: number; max: number };      // 0-20
  monitor: { min: number; max: number };    // 20-40
  warn: { min: number; max: number };       // 40-60
  block: { min: number; max: number };      // 60-80
  flag: { min: number; max: number };       // 80-100
}

export interface RiskFactors {
  intentDetected: boolean;
  contactShared: boolean;
  obfuscationUsed: boolean;
  bypassAttempt: boolean;
  rapidEscalation: boolean;
  repeatOffender: boolean;
  highConfidencePatterns: boolean;
  mlHighRisk: boolean;
}

export class RiskCalculator {
  private readonly actionThresholds: ActionThresholds = {
    allow: { min: 0, max: 20 },
    monitor: { min: 20, max: 40 },
    warn: { min: 40, max: 60 },
    block: { min: 60, max: 80 },
    flag: { min: 80, max: 100 }
  };

  // Scoring weights for hybrid system
  private readonly PATTERN_WEIGHT = 0.7;  // 70% pattern-based
  private readonly ML_WEIGHT = 0.3;       // 30% ML-based

  /**
   * Calculate comprehensive risk score and determine action
   * Requirements: 1.4, 6.1 - Risk score calculation and action recommendations
   */
  calculateRisk(
    tierResult: TierAnalysisResult,
    userProfile?: UserProfile,
    context?: ConversationContext
  ): FilterResult {
    const startTime = Date.now();
    
    // Calculate individual score components
    const scoreComponents = this.calculateScoreComponents(tierResult, userProfile, context);
    
    // Determine action based on final score
    const action = this.determineAction(scoreComponents.finalScore);
    
    // Generate action recommendation
    const recommendation = this.generateActionRecommendation(
      action,
      scoreComponents,
      tierResult.patterns,
      userProfile
    );
    
    // Build risk factors summary
    const riskFactors = this.analyzeRiskFactors(tierResult, userProfile, context);
    
    const processingTime = Date.now() - startTime;
    
    return {
      action,
      riskScore: scoreComponents.finalScore,
      confidence: scoreComponents.confidence,
      detectedPatterns: tierResult.patterns,
      recommendation,
      shouldBlock: action === 'BLOCK' || action === 'FLAG',
      processingTime: tierResult.processingTime + processingTime,
      tierUsed: tierResult.tierUsed
    };
  }

  /**
   * Calculate individual score components for hybrid scoring
   * Requirements: 6.1 - Hybrid scoring system (70% patterns + 30% ML)
   */
  private calculateScoreComponents(
    tierResult: TierAnalysisResult,
    userProfile?: UserProfile,
    context?: ConversationContext
  ): RiskScoreComponents {
    // Pattern-based score from tier analysis
    const patternScore = tierResult.riskScore;
    
    // ML-based score (convert 0-1 probability to 0-100 score)
    const mlScore = tierResult.mlPrediction ? tierResult.mlPrediction * 100 : 0;
    
    // Context-based score
    const contextScore = this.calculateContextScore(context, tierResult.patterns);
    
    // User history score
    const userHistoryScore = this.calculateUserHistoryScore(userProfile);
    
    // Combine scores using hybrid approach
    const baseScore = (patternScore * this.PATTERN_WEIGHT) + (mlScore * this.ML_WEIGHT);
    
    // Apply context and history modifiers
    const contextModifier = contextScore * 0.1; // 10% weight
    const historyModifier = userHistoryScore * 0.15; // 15% weight
    
    const finalScore = Math.min(100, Math.max(0, 
      baseScore + contextModifier + historyModifier
    ));
    
    // Calculate overall confidence
    const confidence = this.calculateOverallConfidence(
      tierResult.confidence,
      tierResult.mlPrediction,
      tierResult.patterns.length,
      userProfile
    );
    
    return {
      patternScore,
      mlScore,
      contextScore,
      userHistoryScore,
      finalScore: Math.round(finalScore),
      confidence
    };
  }

  /**
   * Determine action based on risk score thresholds
   * Requirements: 6.2, 6.3, 6.4, 6.5, 6.6 - Action determination based on score ranges
   */
  private determineAction(riskScore: number): 'ALLOW' | 'MONITOR' | 'WARN' | 'BLOCK' | 'FLAG' {
    if (riskScore >= this.actionThresholds.flag.min) {
      return 'FLAG';
    } else if (riskScore >= this.actionThresholds.block.min) {
      return 'BLOCK';
    } else if (riskScore >= this.actionThresholds.warn.min) {
      return 'WARN';
    } else if (riskScore >= this.actionThresholds.monitor.min) {
      return 'MONITOR';
    } else {
      return 'ALLOW';
    }
  }

  /**
   * Generate detailed action recommendation with reasoning
   * Requirements: 6.1 - Action recommendations with specific reasoning
   */
  private generateActionRecommendation(
    action: string,
    scoreComponents: RiskScoreComponents,
    patterns: DetectedPattern[],
    userProfile?: UserProfile
  ): ActionRecommendation {
    const reasoning = this.buildReasoningText(action, scoreComponents, patterns, userProfile);
    const alternatives = this.generateAlternatives(action, scoreComponents);
    const confidence = this.calculateRecommendationConfidence(scoreComponents, patterns);
    
    return {
      primaryAction: action,
      reasoning,
      alternatives,
      confidence
    };
  }

  /**
   * Build detailed reasoning text for the recommendation
   */
  private buildReasoningText(
    action: string,
    scoreComponents: RiskScoreComponents,
    patterns: DetectedPattern[],
    userProfile?: UserProfile
  ): string {
    const reasons: string[] = [];
    
    // Pattern-based reasoning
    if (scoreComponents.patternScore > 50) {
      const highRiskPatterns = patterns.filter(p => p.severity === 'HIGH');
      if (highRiskPatterns.length > 0) {
        reasons.push(`High-risk patterns detected: ${highRiskPatterns.map(p => p.type).join(', ')}`);
      }
      
      const contactPatterns = patterns.filter(p => p.type === 'CONTACT');
      if (contactPatterns.length > 0) {
        reasons.push(`Contact information sharing detected`);
      }
      
      const intentPatterns = patterns.filter(p => p.type === 'INTENT');
      if (intentPatterns.length > 0) {
        reasons.push(`Intent to share contact information detected`);
      }
    }
    
    // ML-based reasoning
    if (scoreComponents.mlScore > 70) {
      reasons.push(`AI analysis indicates high violation probability (${scoreComponents.mlScore.toFixed(0)}%)`);
    }
    
    // User history reasoning
    if (userProfile && userProfile.violationHistory.length > 0) {
      const recentViolations = userProfile.violationHistory.filter(v => 
        Date.now() - v.timestamp.getTime() < 7 * 24 * 60 * 60 * 1000
      ).length;
      
      if (recentViolations > 0) {
        reasons.push(`User has ${recentViolations} recent violation(s) in the past week`);
      }
      
      if (userProfile.violationHistory.length >= 3) {
        reasons.push(`Repeat offender with ${userProfile.violationHistory.length} total violations`);
      }
    }
    
    // Context-based reasoning
    if (scoreComponents.contextScore > 30) {
      reasons.push(`Conversation context indicates escalating risk behavior`);
    }
    
    // Action-specific reasoning
    switch (action) {
      case 'ALLOW':
        reasons.unshift(`Low risk score (${scoreComponents.finalScore}) indicates safe message`);
        break;
      case 'MONITOR':
        reasons.unshift(`Moderate risk score (${scoreComponents.finalScore}) requires monitoring`);
        break;
      case 'WARN':
        reasons.unshift(`Elevated risk score (${scoreComponents.finalScore}) warrants user warning`);
        break;
      case 'BLOCK':
        reasons.unshift(`High risk score (${scoreComponents.finalScore}) requires message blocking`);
        break;
      case 'FLAG':
        reasons.unshift(`Critical risk score (${scoreComponents.finalScore}) requires immediate review`);
        break;
    }
    
    return reasons.join('. ') + '.';
  }

  /**
   * Generate alternative actions based on score proximity to thresholds
   */
  private generateAlternatives(action: string, scoreComponents: RiskScoreComponents): string[] {
    const alternatives: string[] = [];
    const score = scoreComponents.finalScore;
    
    // Check proximity to other action thresholds (within 10 points)
    const proximityThreshold = 10;
    
    Object.entries(this.actionThresholds).forEach(([actionName, threshold]) => {
      if (actionName.toUpperCase() !== action) {
        if (Math.abs(score - threshold.min) <= proximityThreshold || 
            Math.abs(score - threshold.max) <= proximityThreshold) {
          alternatives.push(actionName.toUpperCase());
        }
      }
    });
    
    // Add confidence-based alternatives
    if (scoreComponents.confidence < 0.7) {
      if (action === 'BLOCK' || action === 'FLAG') {
        alternatives.push('WARN');
      } else if (action === 'WARN') {
        alternatives.push('MONITOR');
      }
    }
    
    return alternatives.slice(0, 3); // Limit to 3 alternatives
  }

  /**
   * Calculate context-based risk score
   */
  private calculateContextScore(
    context?: ConversationContext,
    patterns?: DetectedPattern[]
  ): number {
    if (!context) return 0;
    
    let contextScore = 0;
    
    // Conversation age factor
    const conversationAge = Date.now() - context.messageHistory[0]?.timestamp.getTime();
    const ageHours = conversationAge / (1000 * 60 * 60);
    
    if (ageHours < 1 && patterns && patterns.length > 0) {
      contextScore += 20; // Rapid escalation
    }
    
    // Message frequency
    const recentMessages = context.messageHistory.filter(m => 
      Date.now() - m.timestamp.getTime() < 60 * 60 * 1000 // Last hour
    );
    
    if (recentMessages.length > 15) {
      contextScore += 15; // High message frequency
    }
    
    // Conversation balance
    const totalMessages = context.messageHistory.length;
    const userMessages = context.messageHistory.filter(m => 
      m.userId === context.participants[0] // Assuming first participant is the sender
    ).length;
    
    const balance = userMessages / totalMessages;
    if (balance > 0.8) {
      contextScore += 10; // User dominating conversation
    }
    
    // Risk level escalation
    if (context.riskLevel === 'HIGH') {
      contextScore += 25;
    } else if (context.riskLevel === 'MEDIUM') {
      contextScore += 15;
    }
    
    return Math.min(50, contextScore); // Cap at 50
  }

  /**
   * Calculate user history-based risk score
   */
  private calculateUserHistoryScore(userProfile?: UserProfile): number {
    if (!userProfile || userProfile.violationHistory.length === 0) {
      return 0;
    }
    
    let historyScore = 0;
    
    // Base score from violation count
    const violationCount = userProfile.violationHistory.length;
    historyScore += Math.min(30, violationCount * 5); // 5 points per violation, max 30
    
    // Recent violations (last 7 days)
    const recentViolations = userProfile.violationHistory.filter(v => 
      Date.now() - v.timestamp.getTime() < 7 * 24 * 60 * 60 * 1000
    );
    
    historyScore += recentViolations.length * 10; // 10 points per recent violation
    
    // Severity of past violations
    const highSeverityViolations = userProfile.violationHistory.filter(v => 
      v.severity === 'HIGH'
    );
    
    historyScore += highSeverityViolations.length * 8; // 8 points per high severity
    
    // Account status penalty
    switch (userProfile.accountStatus) {
      case 'WARNED':
        historyScore += 15;
        break;
      case 'FLAGGED':
        historyScore += 25;
        break;
      case 'RESTRICTED':
        historyScore += 35;
        break;
      case 'BANNED':
        historyScore += 50;
        break;
    }
    
    // Recency factor - more recent violations are weighted higher
    const mostRecentViolation = userProfile.violationHistory
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())[0];
    
    if (mostRecentViolation) {
      const daysSinceLastViolation = (Date.now() - mostRecentViolation.timestamp.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceLastViolation < 1) {
        historyScore += 20; // Same day violation
      } else if (daysSinceLastViolation < 7) {
        historyScore += 15; // Within a week
      } else if (daysSinceLastViolation < 30) {
        historyScore += 10; // Within a month
      }
    }
    
    return Math.min(60, historyScore); // Cap at 60
  }

  /**
   * Calculate overall confidence score
   */
  private calculateOverallConfidence(
    tierConfidence: number,
    mlPrediction?: number,
    patternCount?: number,
    userProfile?: UserProfile
  ): number {
    let confidence = tierConfidence;
    
    // ML prediction confidence boost
    if (mlPrediction !== undefined) {
      // Higher confidence when ML prediction is more certain (closer to 0 or 1)
      const mlCertainty = Math.abs(mlPrediction - 0.5) * 2; // Convert to 0-1 scale
      confidence = (confidence + mlCertainty) / 2;
    }
    
    // Pattern count confidence boost
    if (patternCount && patternCount > 0) {
      const patternConfidenceBoost = Math.min(0.2, patternCount * 0.05);
      confidence += patternConfidenceBoost;
    }
    
    // User history confidence boost
    if (userProfile && userProfile.violationHistory.length > 0) {
      confidence += 0.1; // Historical data increases confidence
    }
    
    return Math.min(1.0, confidence);
  }

  /**
   * Calculate recommendation confidence
   */
  private calculateRecommendationConfidence(
    scoreComponents: RiskScoreComponents,
    patterns: DetectedPattern[]
  ): number {
    let confidence = scoreComponents.confidence;
    
    // Distance from threshold boundaries affects confidence
    const score = scoreComponents.finalScore;
    const thresholds = [20, 40, 60, 80];
    
    const minDistanceToThreshold = Math.min(
      ...thresholds.map(threshold => Math.abs(score - threshold))
    );
    
    // Higher confidence when further from thresholds
    const thresholdConfidence = Math.min(0.3, minDistanceToThreshold / 100);
    confidence += thresholdConfidence;
    
    // High severity patterns increase confidence
    const highSeverityPatterns = patterns.filter(p => p.severity === 'HIGH');
    if (highSeverityPatterns.length > 0) {
      confidence += 0.1;
    }
    
    return Math.min(1.0, confidence);
  }

  /**
   * Analyze risk factors for detailed reporting
   */
  private analyzeRiskFactors(
    tierResult: TierAnalysisResult,
    userProfile?: UserProfile,
    context?: ConversationContext
  ): RiskFactors {
    const patterns = tierResult.patterns;
    
    return {
      intentDetected: patterns.some(p => p.type === 'INTENT'),
      contactShared: patterns.some(p => p.type === 'CONTACT'),
      obfuscationUsed: patterns.some(p => p.type === 'OBFUSCATION'),
      bypassAttempt: patterns.some(p => p.type === 'BYPASS'),
      rapidEscalation: this.isRapidEscalation(context),
      repeatOffender: userProfile ? userProfile.violationHistory.length >= 3 : false,
      highConfidencePatterns: patterns.some(p => p.confidence > 0.8),
      mlHighRisk: tierResult.mlPrediction ? tierResult.mlPrediction > 0.7 : false
    };
  }

  /**
   * Check for rapid escalation in conversation
   */
  private isRapidEscalation(context?: ConversationContext): boolean {
    if (!context || context.messageHistory.length < 2) return false;
    
    const conversationAge = Date.now() - context.messageHistory[0].timestamp.getTime();
    const ageHours = conversationAge / (1000 * 60 * 60);
    
    return ageHours < 2 && context.messageHistory.length > 10;
  }

  /**
   * Update action thresholds (for admin configuration)
   */
  updateActionThresholds(newThresholds: Partial<ActionThresholds>): void {
    Object.assign(this.actionThresholds, newThresholds);
  }

  /**
   * Get current action thresholds
   */
  getActionThresholds(): ActionThresholds {
    return { ...this.actionThresholds };
  }

  /**
   * Get risk score breakdown for debugging
   */
  getScoreBreakdown(
    tierResult: TierAnalysisResult,
    userProfile?: UserProfile,
    context?: ConversationContext
  ): RiskScoreComponents {
    return this.calculateScoreComponents(tierResult, userProfile, context);
  }
}