/**
 * Multi-tier message analysis system for content filtering
 * Requirements: 8.2, 8.3, 8.4 - Tier-based processing with performance optimization
 */

import { PatternDetector } from '../detectors/PatternDetector';
import { ObfuscationDetector } from '../detectors/ObfuscationDetector';
import { MLAnalyzer } from '../ml/MLAnalyzer';
import { 
  MessageAnalysisRequest, 
  FilterResult, 
  DetectedPattern, 
  UserProfile,
  ConversationContext,
  Message,
  Timeline
} from '../interfaces/DataInterfaces';
import { ConversationFeatures } from '../interfaces/MLInterfaces';

export interface TierAnalysisResult {
  tierUsed: 1 | 2 | 3;
  processingTime: number;
  patterns: DetectedPattern[];
  mlPrediction?: number;
  riskScore: number;
  confidence: number;
  shouldEscalate: boolean;
}

export interface TierDecisionCriteria {
  hasViolationHistory: boolean;
  userRiskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  recentViolations: number;
  basicPatternsDetected: boolean;
  conversationAge: number; // hours
  messageCount: number;
}

export class TierAnalyzer {
  private patternDetector: PatternDetector;
  private obfuscationDetector: ObfuscationDetector;
  private mlAnalyzer: MLAnalyzer;

  // Performance thresholds (milliseconds)
  private readonly TIER_1_THRESHOLD = 10;
  private readonly TIER_2_THRESHOLD = 50;
  private readonly TIER_3_THRESHOLD = 200;

  constructor() {
    this.patternDetector = new PatternDetector();
    this.obfuscationDetector = new ObfuscationDetector();
    this.mlAnalyzer = new MLAnalyzer();
    
    // Initialize ML model
    this.initializeMLModel();
  }

  /**
   * Initialize ML model asynchronously
   */
  private async initializeMLModel(): Promise<void> {
    try {
      await this.mlAnalyzer.loadModel();
      console.log('TierAnalyzer: ML model loaded successfully');
    } catch (error) {
      console.warn('TierAnalyzer: ML model loading failed, will use fallback scoring');
    }
  }

  /**
   * Check if ML model is loaded and ready
   */
  public async isMLModelLoaded(): Promise<boolean> {
    try {
      return this.mlAnalyzer.getModelInfo().loaded;
    } catch (error) {
      return false;
    }
  }

  /**
   * Analyze message using appropriate tier based on user profile and context
   * Requirements: 8.2, 8.3, 8.4 - Multi-tier analysis with performance optimization
   */
  async analyzeMessage(
    request: MessageAnalysisRequest,
    userProfile?: UserProfile,
    context?: ConversationContext
  ): Promise<TierAnalysisResult> {
    const startTime = Date.now();
    
    // Determine which tier to use
    const criteria = this.buildDecisionCriteria(request, userProfile, context);
    const tierToUse = this.selectTier(criteria);
    
    let result: TierAnalysisResult;
    
    try {
      switch (tierToUse) {
        case 1:
          result = await this.performTier1Analysis(request, criteria);
          break;
        case 2:
          result = await this.performTier2Analysis(request, criteria, context);
          break;
        case 3:
          result = await this.performTier3Analysis(request, criteria, context);
          break;
        default:
          throw new Error(`Invalid tier: ${tierToUse}`);
      }
      
      result.processingTime = Date.now() - startTime;
      result.tierUsed = tierToUse;
      
      // Check if we exceeded time threshold and should escalate
      if (this.shouldEscalateToNextTier(result, tierToUse)) {
        console.warn(`Tier ${tierToUse} exceeded threshold, escalating analysis`);
        result.shouldEscalate = true;
      }
      
      return result;
      
    } catch (error) {
      console.error(`Tier ${tierToUse} analysis failed:`, error);
      
      // Fallback to basic analysis
      return this.performFallbackAnalysis(request, startTime);
    }
  }

  /**
   * Tier 1: Fast pattern matching for clean users (<10ms)
   * Requirements: 8.2 - Lightweight pattern matching for users with no violation history
   */
  private async performTier1Analysis(
    request: MessageAnalysisRequest,
    criteria: TierDecisionCriteria
  ): Promise<TierAnalysisResult> {
    const patterns: DetectedPattern[] = [];
    let riskScore = 0;
    
    // Quick intent detection
    const intentResult = this.patternDetector.checkIntent(request.message);
    if (intentResult.detected) {
      patterns.push({
        type: 'INTENT',
        pattern: intentResult.patterns.join(', '),
        matches: intentResult.patterns,
        confidence: intentResult.confidence,
        severity: this.mapConfidenceToSeverity(intentResult.confidence)
      });
      riskScore += 30;
    }
    
    // Quick contact detection
    const contactResults = this.patternDetector.checkContact(request.message);
    for (const contact of contactResults) {
      patterns.push({
        type: 'CONTACT',
        pattern: contact.pattern,
        matches: contact.matches,
        confidence: contact.confidence,
        severity: this.mapConfidenceToSeverity(contact.confidence)
      });
      riskScore += contact.type === 'phone' ? 50 : 40;
    }
    
    // Basic obfuscation check
    const obfuscationResult = this.obfuscationDetector.comprehensiveObfuscationAnalysis(request.message);
    if (obfuscationResult.detected) {
      patterns.push({
        type: 'OBFUSCATION',
        pattern: obfuscationResult.type,
        matches: obfuscationResult.patterns,
        confidence: obfuscationResult.confidence,
        severity: this.mapConfidenceToSeverity(obfuscationResult.confidence)
      });
      riskScore += 20;
    }
    
    return {
      tierUsed: 1,
      processingTime: 0, // Will be set by caller
      patterns,
      riskScore: Math.min(100, riskScore),
      confidence: this.calculateConfidence(patterns),
      shouldEscalate: riskScore > 40 || patterns.length > 2
    };
  }

  /**
   * Tier 2: Deep analysis for users with history (<50ms)
   * Requirements: 8.3 - Deeper analysis for users with violation history
   */
  private async performTier2Analysis(
    request: MessageAnalysisRequest,
    criteria: TierDecisionCriteria,
    context?: ConversationContext
  ): Promise<TierAnalysisResult> {
    // Start with Tier 1 analysis
    const tier1Result = await this.performTier1Analysis(request, criteria);
    
    // Add deeper pattern analysis
    const metadata = this.patternDetector.analyzeMessageMetadata(request.message);
    
    // Enhanced obfuscation detection
    const advancedObfuscation = this.obfuscationDetector.comprehensiveObfuscationAnalysis(request.message);
    if (advancedObfuscation.detected && advancedObfuscation.confidence > 0.7) {
      tier1Result.patterns.push({
        type: 'OBFUSCATION',
        pattern: `Advanced: ${advancedObfuscation.type}`,
        matches: advancedObfuscation.patterns,
        confidence: advancedObfuscation.confidence,
        severity: 'HIGH'
      });
      tier1Result.riskScore += 30;
    }
    
    // Context-based analysis if available
    if (context) {
      const contextualRisk = this.analyzeContextualRisk(request, context);
      tier1Result.riskScore += contextualRisk;
      
      // Check for split message patterns
      const previousMessages = context.messageHistory.slice(-5).map(m => m.message); // Last 5 messages
      const splitAnalysis = this.obfuscationDetector.analyzeSplitMessage(
        request.message,
        previousMessages
      );
      
      if (splitAnalysis.hasSplitPattern) {
        tier1Result.patterns.push({
          type: 'BYPASS',
          pattern: 'Split message contact sharing',
          matches: [splitAnalysis.reconstructedMessage || request.message],
          confidence: splitAnalysis.confidence,
          severity: 'HIGH'
        });
        tier1Result.riskScore += 40;
      }
    }
    
    // Adjust for user history
    if (criteria.hasViolationHistory) {
      tier1Result.riskScore *= 1.2; // 20% increase for repeat offenders
    }
    
    tier1Result.riskScore = Math.min(100, tier1Result.riskScore);
    tier1Result.confidence = this.calculateConfidence(tier1Result.patterns);
    tier1Result.shouldEscalate = tier1Result.riskScore > 60 || 
                                 tier1Result.patterns.some(p => p.severity === 'HIGH');
    
    return tier1Result;
  }

  /**
   * Tier 3: Full AI analysis for high-risk cases (<200ms)
   * Requirements: 8.4 - Full ML analysis for high-risk patterns
   */
  private async performTier3Analysis(
    request: MessageAnalysisRequest,
    criteria: TierDecisionCriteria,
    context?: ConversationContext
  ): Promise<TierAnalysisResult> {
    // Start with Tier 2 analysis
    const tier2Result = await this.performTier2Analysis(request, criteria, context);
    
    // Add ML prediction if context is available
    if (context && context.messageHistory.length > 0) {
      try {
        // Extract features for ML analysis
        const timeline: Timeline = {
          conversationId: context.conversationId,
          userId: request.userId,
          startTime: new Date(context.messageHistory[0].timestamp),
          endTime: new Date(request.timestamp),
          totalMessages: context.messageHistory.length + 1,
          userMessages: context.messageHistory.filter(m => m.userId === request.userId).length + 1,
          escalationEvents: [] // Would be populated from violation history
        };
        
        const features = this.mlAnalyzer.extractFeatures(
          [...context.messageHistory, {
            conversationId: request.conversationId,
            userId: request.userId,
            message: request.message,
            timestamp: request.timestamp,
            messageType: request.messageType
          }],
          timeline
        );
        
        const mlPrediction = await this.mlAnalyzer.predict(features);
        tier2Result.mlPrediction = mlPrediction;
        
        // Combine pattern-based score (70%) with ML prediction (30%)
        const patternScore = tier2Result.riskScore;
        const mlScore = mlPrediction * 100;
        tier2Result.riskScore = Math.round(patternScore * 0.7 + mlScore * 0.3);
        
        // Increase confidence if ML and patterns agree
        if ((mlPrediction > 0.5 && patternScore > 50) || (mlPrediction <= 0.5 && patternScore <= 50)) {
          tier2Result.confidence = Math.min(1.0, tier2Result.confidence * 1.2);
        }
        
      } catch (error) {
        console.warn('ML prediction failed in Tier 3 analysis:', error);
        // Continue with pattern-based analysis only
      }
    }
    
    // Advanced bypass detection
    const bypassPatterns = this.detectBypassAttempts(request, context);
    tier2Result.patterns.push(...bypassPatterns);
    
    // Final risk adjustment
    tier2Result.riskScore = Math.min(100, tier2Result.riskScore);
    tier2Result.confidence = this.calculateConfidence(tier2Result.patterns);
    tier2Result.shouldEscalate = false; // Tier 3 is the highest tier
    
    return tier2Result;
  }

  /**
   * Build decision criteria for tier selection
   */
  private buildDecisionCriteria(
    request: MessageAnalysisRequest,
    userProfile?: UserProfile,
    context?: ConversationContext
  ): TierDecisionCriteria {
    const hasViolationHistory = userProfile ? userProfile.violationHistory.length > 0 : false;
    const userRiskLevel = userProfile ? this.getUserRiskLevel(userProfile) : 'LOW';
    const recentViolations = userProfile ? 
      userProfile.violationHistory.filter(v => 
        Date.now() - v.timestamp.getTime() < 7 * 24 * 60 * 60 * 1000 // Last 7 days
      ).length : 0;
    
    // Quick pattern check for basic patterns
    const basicPatternsDetected = this.hasBasicPatterns(request.message);
    
    const conversationAge = context ? 
      (Date.now() - context.messageHistory[0]?.timestamp.getTime()) / (1000 * 60 * 60) : 0;
    
    const messageCount = context ? context.messageHistory.length : 0;
    
    return {
      hasViolationHistory,
      userRiskLevel,
      recentViolations,
      basicPatternsDetected,
      conversationAge,
      messageCount
    };
  }

  /**
   * Select appropriate tier based on criteria
   * Requirements: 8.2, 8.3, 8.4 - Tier selection logic
   */
  private selectTier(criteria: TierDecisionCriteria): 1 | 2 | 3 {
    // Tier 3: High-risk cases requiring full AI analysis
    if (criteria.userRiskLevel === 'HIGH' || 
        criteria.recentViolations >= 3 ||
        (criteria.basicPatternsDetected && criteria.hasViolationHistory)) {
      return 3;
    }
    
    // Tier 2: Users with history or detected patterns
    if (criteria.hasViolationHistory || 
        criteria.basicPatternsDetected ||
        criteria.userRiskLevel === 'MEDIUM' ||
        criteria.recentViolations > 0) {
      return 2;
    }
    
    // Tier 1: Clean users with no history
    return 1;
  }

  /**
   * Check if analysis should escalate to next tier due to performance issues
   */
  private shouldEscalateToNextTier(result: TierAnalysisResult, currentTier: number): boolean {
    const thresholds = {
      1: this.TIER_1_THRESHOLD,
      2: this.TIER_2_THRESHOLD,
      3: this.TIER_3_THRESHOLD
    };
    
    return result.processingTime > thresholds[currentTier as keyof typeof thresholds];
  }

  /**
   * Fallback analysis when all tiers fail
   */
  private performFallbackAnalysis(
    request: MessageAnalysisRequest,
    startTime: number
  ): TierAnalysisResult {
    const patterns: DetectedPattern[] = [];
    let riskScore = 0;
    
    // Basic regex patterns as last resort
    if (/\b\d{10,15}\b/.test(request.message)) {
      patterns.push({
        type: 'CONTACT',
        pattern: 'Phone number detected',
        matches: request.message.match(/\b\d{10,15}\b/) || [],
        confidence: 0.8,
        severity: 'MEDIUM'
      });
      riskScore = 60;
    }
    
    if (/(number|phone|contact|email|insta|snap)/i.test(request.message)) {
      patterns.push({
        type: 'INTENT',
        pattern: 'Contact intent detected',
        matches: [],
        confidence: 0.6,
        severity: 'LOW'
      });
      riskScore = Math.max(riskScore, 30);
    }
    
    return {
      tierUsed: 1,
      processingTime: Date.now() - startTime,
      patterns,
      riskScore,
      confidence: 0.5, // Low confidence for fallback
      shouldEscalate: false
    };
  }

  /**
   * Helper methods
   */
  private getUserRiskLevel(userProfile: UserProfile): 'LOW' | 'MEDIUM' | 'HIGH' {
    if (userProfile.riskScore >= 70) return 'HIGH';
    if (userProfile.riskScore >= 40) return 'MEDIUM';
    return 'LOW';
  }

  private hasBasicPatterns(message: string): boolean {
    const basicPatterns = [
      /\b\d{10,15}\b/, // Phone numbers
      /(number|phone|contact|email|insta|snap)/i, // Intent keywords
      /@[A-Za-z0-9._]+/, // Social handles
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/i // Email
    ];
    
    return basicPatterns.some(pattern => pattern.test(message));
  }

  private mapConfidenceToSeverity(confidence: number): 'LOW' | 'MEDIUM' | 'HIGH' {
    if (confidence >= 0.8) return 'HIGH';
    if (confidence >= 0.6) return 'MEDIUM';
    return 'LOW';
  }

  private calculateConfidence(patterns: DetectedPattern[]): number {
    if (patterns.length === 0) return 0;
    
    const avgConfidence = patterns.reduce((sum, p) => sum + p.confidence, 0) / patterns.length;
    const severityBonus = patterns.some(p => p.severity === 'HIGH') ? 0.1 : 0;
    
    return Math.min(1.0, avgConfidence + severityBonus);
  }

  private analyzeContextualRisk(request: MessageAnalysisRequest, context: ConversationContext): number {
    let contextualRisk = 0;
    
    // Recent message frequency
    const recentMessages = context.messageHistory.filter(m => 
      Date.now() - m.timestamp.getTime() < 60 * 60 * 1000 // Last hour
    );
    
    if (recentMessages.length > 10) {
      contextualRisk += 10; // Rapid messaging
    }
    
    // Conversation escalation
    const userMessages = context.messageHistory.filter(m => m.userId === request.userId);
    const otherMessages = context.messageHistory.filter(m => m.userId !== request.userId);
    
    if (userMessages.length > otherMessages.length * 2) {
      contextualRisk += 15; // User dominating conversation
    }
    
    return contextualRisk;
  }

  private detectBypassAttempts(
    request: MessageAnalysisRequest,
    context?: ConversationContext
  ): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];
    
    // Check for evolution in obfuscation techniques
    if (context) {
      const previousObfuscation = context.messageHistory.some(m => 
        this.obfuscationDetector.comprehensiveObfuscationAnalysis(m.message).detected
      );
      
      const currentObfuscation = this.obfuscationDetector.comprehensiveObfuscationAnalysis(request.message);
      
      if (previousObfuscation && currentObfuscation.detected) {
        patterns.push({
          type: 'BYPASS',
          pattern: 'Evolving obfuscation techniques',
          matches: currentObfuscation.patterns,
          confidence: 0.9,
          severity: 'HIGH'
        });
      }
    }
    
    // Check for reverse psychology patterns
    if (/don'?t\s+(call|text|contact|message)/i.test(request.message) && 
        /\b\d{10,15}\b/.test(request.message)) {
      patterns.push({
        type: 'BYPASS',
        pattern: 'Reverse psychology contact sharing',
        matches: request.message.match(/\b\d{10,15}\b/) || [],
        confidence: 0.85,
        severity: 'HIGH'
      });
    }
    
    return patterns;
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats(): {
    tier1Threshold: number;
    tier2Threshold: number;
    tier3Threshold: number;
    mlModelLoaded: boolean;
  } {
    return {
      tier1Threshold: this.TIER_1_THRESHOLD,
      tier2Threshold: this.TIER_2_THRESHOLD,
      tier3Threshold: this.TIER_3_THRESHOLD,
      mlModelLoaded: this.mlAnalyzer.getModelInfo().loaded
    };
  }
}