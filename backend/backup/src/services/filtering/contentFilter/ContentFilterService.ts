/**
 * Main Content Filter Service - Central orchestrator for message filtering
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5 - Integration with existing chat service
 */

import { TierAnalyzer, TierAnalysisResult } from './analyzers/TierAnalyzer';
import { RiskCalculator, RiskScoreComponents } from './analyzers/RiskCalculator';
import { UserBehaviorTracker, UserRiskProfile, ViolationData } from './tracking/UserBehaviorTracker';
import { ShadowDeliverySystem } from './shadow/ShadowDeliverySystem';
import { CacheManager } from './utils/CacheManager';
import { PerformanceHandler, PerformanceResult } from './utils/PerformanceHandler';
import { FailureRecoveryHandler } from './utils/FailureRecoveryHandler';
import FilterLog from './models/FilterLog';
import MonitoringService from './monitoring/MonitoringService';
import AlertingSystem from './monitoring/AlertingSystem';
import {
  MessageAnalysisRequest,
  FilterResult,
  UserProfile,
  ConversationContext,
  DetectedPattern,
  ActionRecommendation,
  ShadowResponse
} from './interfaces/DataInterfaces';

export interface ContentFilterConfig {
  enableShadowDelivery: boolean;
  enableMLAnalysis: boolean;
  enableCaching: boolean;
  performanceMode: 'fast' | 'balanced' | 'thorough';
  modeSpecificRules: {
    [mode: string]: {
      riskMultiplier: number;
      enabledFeatures: string[];
      customThresholds?: any;
      specialRules?: any;
    };
  };
}

export interface ContentFilterServiceInterface {
  analyzeMessage(messageData: MessageAnalysisRequest): Promise<FilterResult>;
  updateUserBehavior(userId: string, violation: ViolationData): Promise<void>;
  getUserRiskProfile(userId: string): Promise<UserRiskProfile>;
  processFilterResult(result: FilterResult, messageData: MessageAnalysisRequest): Promise<void>;
  isServiceHealthy(): Promise<boolean>;
}

export class ContentFilterService implements ContentFilterServiceInterface {
  private tierAnalyzer!: TierAnalyzer;
  private riskCalculator!: RiskCalculator;
  private behaviorTracker!: UserBehaviorTracker;
  private shadowDelivery!: ShadowDeliverySystem;
  private cacheManager!: CacheManager;
  private performanceHandler!: PerformanceHandler;
  private failureRecoveryHandler!: FailureRecoveryHandler;
  private monitoringService!: MonitoringService;
  private alertingSystem!: AlertingSystem;
  private config: ContentFilterConfig;

  constructor(config?: Partial<ContentFilterConfig>) {
    this.config = {
      enableShadowDelivery: true,
      enableMLAnalysis: true,
      enableCaching: true,
      performanceMode: 'balanced',
      modeSpecificRules: {
        swipeSizzle: {
          riskMultiplier: 1.0,
          enabledFeatures: ['patterns', 'ml', 'shadow'],
          customThresholds: {
            allow: { min: 0, max: 20 },
            monitor: { min: 20, max: 40 },
            warn: { min: 40, max: 60 },
            block: { min: 60, max: 80 },
            flag: { min: 80, max: 100 }
          },
          specialRules: {
            contactSharingPenalty: 50,
            intentDetectionPenalty: 30,
            obfuscationPenalty: 20
          }
        },
        ninja: {
          riskMultiplier: 1.2, // Higher risk due to anonymity
          enabledFeatures: ['patterns', 'ml', 'shadow', 'enhanced-obfuscation'],
          customThresholds: {
            allow: { min: 0, max: 15 }, // Stricter thresholds
            monitor: { min: 15, max: 35 },
            warn: { min: 35, max: 55 },
            block: { min: 55, max: 75 },
            flag: { min: 75, max: 100 }
          },
          specialRules: {
            contactSharingPenalty: 60, // Higher penalty in anonymous mode
            intentDetectionPenalty: 40,
            obfuscationPenalty: 30,
            anonymityBypassPenalty: 50 // Extra penalty for trying to break anonymity
          }
        },
        backdoor: {
          riskMultiplier: 1.5, // Highest risk due to privacy expectations
          enabledFeatures: ['patterns', 'ml', 'shadow', 'enhanced-obfuscation', 'strict-monitoring'],
          customThresholds: {
            allow: { min: 0, max: 10 }, // Very strict thresholds
            monitor: { min: 10, max: 30 },
            warn: { min: 30, max: 50 },
            block: { min: 50, max: 70 },
            flag: { min: 70, max: 100 }
          },
          specialRules: {
            contactSharingPenalty: 70, // Highest penalty
            intentDetectionPenalty: 50,
            obfuscationPenalty: 40,
            privacyViolationPenalty: 60, // Extra penalty for privacy violations
            screenshotMentionPenalty: 30 // Penalty for mentioning screenshots
          }
        },
        roam: {
          riskMultiplier: 0.8, // Lower risk for activity-based matching
          enabledFeatures: ['patterns', 'ml'],
          customThresholds: {
            allow: { min: 0, max: 25 }, // More lenient thresholds
            monitor: { min: 25, max: 45 },
            warn: { min: 45, max: 65 },
            block: { min: 65, max: 85 },
            flag: { min: 85, max: 100 }
          },
          specialRules: {
            contactSharingPenalty: 40, // Lower penalty for activity coordination
            intentDetectionPenalty: 25,
            obfuscationPenalty: 15,
            activityCoordinationAllowance: -10 // Slight reduction for legitimate activity planning
          }
        }
      },
      ...config
    };

    this.initializeComponents();
  }

  private initializeComponents(): void {
    this.tierAnalyzer = new TierAnalyzer();
    this.riskCalculator = new RiskCalculator();
    this.behaviorTracker = new UserBehaviorTracker();
    this.shadowDelivery = new ShadowDeliverySystem();
    this.cacheManager = new CacheManager();
    this.performanceHandler = new PerformanceHandler();
    this.failureRecoveryHandler = new FailureRecoveryHandler();
    this.monitoringService = new MonitoringService();
    this.alertingSystem = new AlertingSystem();

    // Connect alerting system to monitoring service
    this.monitoringService.on('alertCreated', (alert) => {
      this.alertingSystem.sendAlert(alert);
    });
  }

  /**
   * Main message analysis method - orchestrates the entire filtering process
   * Requirements: 7.1, 7.2, 7.3, 8.8 - Enhanced with performance handling and graceful degradation
   */
  public async analyzeMessage(messageData: MessageAnalysisRequest): Promise<FilterResult> {
    try {
      console.log(`[ContentFilterService] Analyzing message in ${messageData.context?.riskLevel || 'unknown'} risk context`);

      // Use performance handler for graceful degradation and timeout handling
      const performanceResult = await this.performanceHandler.handleGracefulDegradation(
        messageData,
        async () => {
          // Step 1: Get user risk profile (with failure recovery)
          const userProfile = await this.getUserRiskProfileWithRecovery(messageData.userId);

          // Step 2: Apply mode-specific adjustments
          const modeConfig = this.getModeConfig(messageData.context);

          // Step 3: Perform tier-based analysis
          const convertedProfile = this.convertUserRiskProfileToUserProfile(userProfile);
          const analysisResult = await this.tierAnalyzer.analyzeMessage(
            messageData,
            convertedProfile,
            modeConfig
          );

          // Step 4: Calculate final risk score
          const filterResult = this.riskCalculator.calculateRisk(
            analysisResult,
            convertedProfile,
            messageData.context
          );

          // Step 5: Apply mode-specific adjustments to the filter result
          filterResult.riskScore = Math.min(100, filterResult.riskScore * modeConfig.riskMultiplier);

          return filterResult;
        }
      );

      const filterResult = performanceResult.result;

      // Step 6: Record monitoring metrics (with failure recovery)
      await this.recordMonitoringMetricsWithRecovery(
        messageData,
        filterResult,
        performanceResult.actualProcessingTime || filterResult.processingTime,
        performanceResult.degradationLevel || 'none',
        performanceResult.fallbackUsed || false
      );

      // Step 7: Log the analysis (with failure recovery)
      await this.logFilterAnalysisWithRecovery(messageData, filterResult, performanceResult.actualProcessingTime || filterResult.processingTime);

      console.log(`[ContentFilterService] Analysis complete: ${filterResult.action} (score: ${filterResult.riskScore}, degradation: ${performanceResult.degradationLevel})`);

      return filterResult;

    } catch (error) {
      console.error('[ContentFilterService] Analysis failed:', error);

      // Return safe fallback result
      return this.createFallbackResult(messageData, error as Error);
    }
  }

  /**
   * Process the filter result and execute appropriate actions
   * Requirements: 7.4, 7.5
   */
  public async processFilterResult(
    result: FilterResult,
    messageData: MessageAnalysisRequest
  ): Promise<void> {
    try {
      // Update user behavior if violation detected
      if (result.shouldBlock || result.action === 'FLAG') {
        const violationData: ViolationData = {
          conversationId: messageData.conversationId,
          type: this.determineViolationType(result.detectedPatterns),
          severity: this.determineSeverity(result.riskScore),
          riskScore: result.riskScore,
          patterns: result.detectedPatterns,
          timestamp: new Date()
        };

        await this.updateUserBehavior(messageData.userId, violationData);
      }

      // Execute shadow delivery if needed
      if (result.shouldBlock && result.shadowResponse && this.config.enableShadowDelivery) {
        const shadowResponse = await this.shadowDelivery.createFakeDelivery({
          conversationId: messageData.conversationId,
          userId: messageData.userId,
          message: messageData.message,
          timestamp: messageData.timestamp,
          messageType: messageData.messageType
        });
      }

      // Update cache
      if (this.config.enableCaching) {
        // Cache is handled automatically by getUserRiskProfile method
        // No direct updateUserRiskCache method available
      }

    } catch (error) {
      console.error('[ContentFilterService] Failed to process filter result:', error);
      // Don't throw - the analysis was successful, just processing failed
    }
  }

  /**
   * Update user behavior profile
   * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5
   */
  public async updateUserBehavior(userId: string, violation: ViolationData): Promise<void> {
    try {
      await this.behaviorTracker.recordViolation(userId, violation);

      // Invalidate cache after behavior update
      if (this.config.enableCaching) {
        this.cacheManager.invalidateUserProfile(userId);
      }
    } catch (error) {
      console.error('[ContentFilterService] Failed to update user behavior:', error);
      throw error;
    }
  }

  /**
   * Update user behavior profile with failure recovery
   * Requirements: 8.6, 8.9 - Enhanced with failure recovery mechanisms
   */
  public async updateUserBehaviorWithRecovery(userId: string, violation: ViolationData): Promise<void> {
    try {
      // Try to store with failure recovery
      await this.failureRecoveryHandler.storeViolationData(userId, violation);

      // Invalidate cache after behavior update
      if (this.config.enableCaching) {
        this.cacheManager.invalidateUserProfile(userId);
      }
    } catch (error) {
      console.error('[ContentFilterService] Failed to update user behavior with recovery:', error);
      // Don't throw - use fallback behavior
    }
  }

  /**
   * Get user risk profile with caching
   * Requirements: 4.1, 4.2, 4.3
   */
  public async getUserRiskProfile(userId: string): Promise<UserRiskProfile> {
    try {
      // Try cache first
      if (this.config.enableCaching) {
        const cached = this.cacheManager.getCachedUserProfile(userId);
        if (cached) {
          return this.convertUserProfileToUserRiskProfile(cached);
        }
      }

      // Get from behavior tracker
      const profile = await this.behaviorTracker.getUserRiskProfile(userId);

      // Cache the result (convert to UserProfile for caching)
      if (this.config.enableCaching) {
        const userProfileForCache = this.convertUserRiskProfileToUserProfile(profile);
        this.cacheManager.cacheUserProfile(userId, userProfileForCache);
      }

      return profile;
    } catch (error) {
      console.error('[ContentFilterService] Failed to get user risk profile:', error);

      // Return default profile
      return {
        userId,
        currentRiskLevel: 'NONE' as const,
        accountStatus: 'ACTIVE' as const,
        violationCount: 0,
        warningCount: 0,
        behaviorMetrics: {
          averageMessagesPerConversation: 0,
          averageConversationDuration: 0,
          intentPatternCount: 0,
          contactSharingAttempts: 0,
          obfuscationAttempts: 0,
          escalationSpeed: 'normal'
        }
      };
    }
  }

  /**
   * Get user risk profile with failure recovery
   * Requirements: 8.6, 8.9 - Enhanced with failure recovery mechanisms
   */
  private async getUserRiskProfileWithRecovery(userId: string): Promise<UserRiskProfile> {
    try {
      // Use the regular method with retry mechanism
      return await this.failureRecoveryHandler.executeWithRetry(
        async () => {
          return await this.getUserRiskProfile(userId);
        },
        'getUserRiskProfile',
        'medium',
        { userId }
      );

    } catch (error) {
      console.error('[ContentFilterService] Failed to get user risk profile with recovery:', error);

      // Return default profile
      return {
        userId,
        currentRiskLevel: 'NONE' as const,
        accountStatus: 'ACTIVE' as const,
        violationCount: 0,
        warningCount: 0,
        behaviorMetrics: {
          averageMessagesPerConversation: 0,
          averageConversationDuration: 0,
          intentPatternCount: 0,
          contactSharingAttempts: 0,
          obfuscationAttempts: 0,
          escalationSpeed: 'normal'
        }
      };
    }
  }

  /**
   * Real-time message filtering for WebSocket integration
   * Requirements: 8.6, 8.8
   */
  public async filterMessageRealTime(
    messageData: MessageAnalysisRequest,
    socketCallback?: (result: FilterResult) => void
  ): Promise<FilterResult> {
    try {
      // Use faster analysis for real-time processing
      const fastConfig = {
        ...this.config,
        performanceMode: 'fast' as const
      };

      const tempService = new ContentFilterService(fastConfig);
      const result = await tempService.analyzeMessage(messageData);

      // Execute callback for real-time updates
      if (socketCallback) {
        socketCallback(result);
      }

      return result;
    } catch (error) {
      console.error('[ContentFilterService] Real-time filtering failed:', error);

      // Return safe fallback for real-time processing
      const fallbackResult = this.createFallbackResult(messageData, error as Error);

      if (socketCallback) {
        socketCallback(fallbackResult);
      }

      return fallbackResult;
    }
  }

  /**
   * Process messages in queue for high-volume scenarios
   * Requirements: 8.6, 8.8
   */
  public async processMessageQueue(messages: MessageAnalysisRequest[]): Promise<FilterResult[]> {
    try {
      console.log(`[ContentFilterService] Processing message queue with ${messages.length} messages`);

      // Process messages in batches to avoid overwhelming the system
      const batchSize = 10;
      const results: FilterResult[] = [];

      for (let i = 0; i < messages.length; i += batchSize) {
        const batch = messages.slice(i, i + batchSize);

        // Process batch concurrently
        const batchPromises = batch.map(msg => this.analyzeMessage(msg));
        const batchResults = await Promise.allSettled(batchPromises);

        // Handle results and errors
        batchResults.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            results.push(result.value);
          } else {
            console.error(`[ContentFilterService] Batch processing failed for message ${i + index}:`, result.reason);
            results.push(this.createFallbackResult(batch[index], new Error(result.reason)));
          }
        });

        // Small delay between batches to prevent overwhelming
        if (i + batchSize < messages.length) {
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }

      console.log(`[ContentFilterService] Queue processing complete: ${results.length} results`);
      return results;

    } catch (error) {
      console.error('[ContentFilterService] Queue processing failed:', error);

      // Return fallback results for all messages
      return messages.map(msg => this.createFallbackResult(msg, error as Error));
    }
  }

  /**
   * Fallback mechanism for service unavailability
   * Requirements: 8.6, 8.8
   */
  public async analyzeMessageWithFallback(messageData: MessageAnalysisRequest): Promise<FilterResult> {
    try {
      // Check service health first
      const isHealthy = await this.isServiceHealthy();

      if (!isHealthy) {
        console.warn('[ContentFilterService] Service unhealthy, using basic fallback filtering');
        return this.performBasicFallbackFiltering(messageData);
      }

      // Try normal analysis with timeout
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Analysis timeout')), 5000); // 5 second timeout
      });

      const analysisPromise = this.analyzeMessage(messageData);

      return await Promise.race([analysisPromise, timeoutPromise]);

    } catch (error) {
      console.error('[ContentFilterService] Analysis failed, using fallback:', error);
      return this.performBasicFallbackFiltering(messageData);
    }
  }

  /**
   * Basic fallback filtering when main service is unavailable
   */
  private async performBasicFallbackFiltering(messageData: MessageAnalysisRequest): Promise<FilterResult> {
    try {
      // Use only pattern detection without ML or complex analysis
      const patternDetector = new (await import('./detectors/PatternDetector')).PatternDetector();

      const patterns: any[] = [];
      let riskScore = 0;

      // Basic intent detection
      const intentResult = patternDetector.checkIntent(messageData.message);
      if (intentResult.detected) {
        patterns.push({
          type: 'INTENT',
          pattern: intentResult.patterns.join(', '),
          matches: intentResult.patterns,
          confidence: intentResult.confidence,
          severity: 'MEDIUM'
        });
        riskScore += 30;
      }

      // Basic contact detection
      const contactResults = patternDetector.checkContact(messageData.message);
      for (const contact of contactResults) {
        patterns.push({
          type: 'CONTACT',
          pattern: contact.pattern,
          matches: contact.matches,
          confidence: contact.confidence,
          severity: 'HIGH'
        });
        riskScore += 50;
      }

      // Determine action based on basic scoring
      let action: string;
      if (riskScore >= 80) action = 'FLAG';
      else if (riskScore >= 60) action = 'BLOCK';
      else if (riskScore >= 40) action = 'WARN';
      else if (riskScore >= 20) action = 'MONITOR';
      else action = 'ALLOW';

      return {
        action: action as any,
        riskScore,
        confidence: 0.5, // Lower confidence for fallback
        detectedPatterns: patterns,
        recommendation: {
          primaryAction: action,
          reasoning: 'Basic fallback filtering due to service unavailability',
          alternatives: [],
          confidence: 0.5
        },
        shouldBlock: action === 'BLOCK' || action === 'FLAG',
        processingTime: 0,
        tierUsed: 1
      };

    } catch (error) {
      console.error('[ContentFilterService] Even fallback filtering failed:', error);

      // Ultimate fallback - allow message
      return this.createFallbackResult(messageData, error as Error);
    }
  }

  /**
   * Check if the service is healthy and operational
   */
  public async isServiceHealthy(): Promise<boolean> {
    try {
      // Check database connectivity
      const dbHealthy = await FilterLog.countDocuments({}).limit(1);

      // Check ML model availability
      const mlHealthy = this.config.enableMLAnalysis ?
        await this.tierAnalyzer.isMLModelLoaded() : true;

      // Check cache connectivity (basic check)
      const cacheHealthy = this.config.enableCaching ?
        this.cacheManager !== null && this.cacheManager !== undefined : true;

      return dbHealthy !== undefined && mlHealthy && cacheHealthy;
    } catch (error) {
      console.error('[ContentFilterService] Health check failed:', error);
      return false;
    }
  }

  // Private helper methods

  /**
   * Convert UserRiskProfile to UserProfile for TierAnalyzer compatibility
   */
  private convertUserRiskProfileToUserProfile(userRiskProfile: UserRiskProfile): UserProfile {
    // Calculate a basic risk score from the risk level
    const riskScoreMap = {
      'NONE': 0,
      'LOW': 25,
      'MEDIUM': 50,
      'HIGH': 75
    };

    return {
      userId: userRiskProfile.userId,
      totalConversations: userRiskProfile.behaviorMetrics.averageMessagesPerConversation > 0 ?
        Math.ceil(userRiskProfile.behaviorMetrics.averageMessagesPerConversation / 10) : 0,
      totalMessages: userRiskProfile.behaviorMetrics.averageMessagesPerConversation > 0 ?
        Math.ceil(userRiskProfile.behaviorMetrics.averageMessagesPerConversation * 5) : 0,
      violationHistory: [], // We don't have detailed violation history in UserRiskProfile
      riskScore: riskScoreMap[userRiskProfile.currentRiskLevel],
      accountStatus: userRiskProfile.accountStatus,
      lastAnalyzed: new Date() // Current time as we're analyzing now
    };
  }

  /**
   * Convert UserProfile to UserRiskProfile for consistency
   */
  private convertUserProfileToUserRiskProfile(userProfile: UserProfile): UserRiskProfile {
    // Map risk score back to risk level
    let currentRiskLevel: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' = 'NONE';
    if (userProfile.riskScore >= 75) currentRiskLevel = 'HIGH';
    else if (userProfile.riskScore >= 50) currentRiskLevel = 'MEDIUM';
    else if (userProfile.riskScore >= 25) currentRiskLevel = 'LOW';

    return {
      userId: userProfile.userId,
      currentRiskLevel,
      accountStatus: userProfile.accountStatus,
      violationCount: userProfile.violationHistory.length,
      lastViolation: userProfile.violationHistory.length > 0 ?
        userProfile.violationHistory[userProfile.violationHistory.length - 1].timestamp : undefined,
      warningCount: userProfile.violationHistory.filter(v => v.action === 'WARN').length,
      behaviorMetrics: {
        averageMessagesPerConversation: userProfile.totalConversations > 0 ?
          userProfile.totalMessages / userProfile.totalConversations : 0,
        averageConversationDuration: 0, // Not available in UserProfile
        intentPatternCount: userProfile.violationHistory.filter(v => v.violationType === 'INTENT').length,
        contactSharingAttempts: userProfile.violationHistory.filter(v => v.violationType === 'CONTACT_SHARE').length,
        obfuscationAttempts: userProfile.violationHistory.filter(v => v.violationType === 'OBFUSCATION').length,
        escalationSpeed: 'normal' // Default value
      }
    };
  }

  private getModeConfig(context?: ConversationContext): any {
    const mode = this.extractModeFromContext(context) || 'swipeSizzle';
    return this.config.modeSpecificRules[mode] || this.config.modeSpecificRules.swipeSizzle;
  }

  private extractModeFromContext(context?: ConversationContext): string | null {
    // Extract mode from conversation context
    if (context?.mode) {
      return context.mode;
    }
    return null;
  }









  private determineViolationType(patterns: DetectedPattern[]): string {
    if (patterns.some(p => p.type === 'CONTACT')) return 'CONTACT_SHARE';
    if (patterns.some(p => p.type === 'INTENT')) return 'INTENT';
    if (patterns.some(p => p.type === 'OBFUSCATION')) return 'OBFUSCATION';
    if (patterns.some(p => p.type === 'BYPASS')) return 'BYPASS';
    return 'UNKNOWN';
  }

  private determineSeverity(riskScore: number): 'low' | 'medium' | 'high' {
    if (riskScore >= 80) return 'high';
    if (riskScore >= 40) return 'medium';
    return 'low';
  }

  private async logFilterAnalysis(
    messageData: MessageAnalysisRequest,
    result: FilterResult,
    processingTime: number
  ): Promise<void> {
    try {
      // Extract mode information for mode-aware logging
      const mode = messageData.context?.mode || 'swipeSizzle';
      const modeConfig = this.getModeConfig(messageData.context);

      const log = new FilterLog({
        timestamp: new Date(),
        userId: messageData.userId,
        conversationId: messageData.conversationId,
        action: result.action,
        riskScore: result.riskScore,
        detectedPatterns: result.detectedPatterns.map(p => p.type),
        processingTime,
        tierUsed: result.tierUsed,
        mlPrediction: result.detectedPatterns.some(p => p.type === 'ML_PREDICTION') ?
          result.riskScore / 100 : undefined,
        shadowDelivery: result.shadowResponse ? {
          method: result.shadowResponse.showAsDelivered ? 'fake_delivery' : 'immediate_block',
          delayTime: result.shadowResponse.delayBeforeFailure || 0,
          fakeResponse: result.shadowResponse.aiResponse || ''
        } : undefined,
        // Mode-aware logging fields
        mode: mode,
        modeSpecificData: {
          riskMultiplier: modeConfig.riskMultiplier,
          enabledFeatures: modeConfig.enabledFeatures,
          customThresholds: modeConfig.customThresholds,
          specialRules: modeConfig.specialRules,
          modeContext: messageData.context?.modeSpecificData
        },
        // Analytics data for mode-specific reporting
        analyticsData: {
          messageType: messageData.messageType,
          conversationAge: this.calculateConversationAge(messageData.context),
          participantCount: messageData.context?.participants?.length || 2,
          messageCount: messageData.context?.timeline?.totalMessages || 0,
          userMessageRatio: this.calculateUserMessageRatio(messageData.context),
          escalationSpeed: this.calculateEscalationSpeed(messageData.context)
        }
      });

      await log.save();

      console.log(`[ContentFilterService] Mode-aware log created for ${mode} mode: ${result.action} (${result.riskScore})`);
    } catch (error) {
      console.error('[ContentFilterService] Failed to log analysis:', error);
      // Don't throw - logging failure shouldn't break the main flow
    }
  }

  // Helper methods for mode-aware analytics
  private calculateConversationAge(context?: any): number {
    if (!context?.timeline?.startTime) return 0;
    return Math.floor((Date.now() - new Date(context.timeline.startTime).getTime()) / (1000 * 60 * 60)); // hours
  }

  private calculateUserMessageRatio(context?: any): number {
    if (!context?.timeline) return 0.5;
    const total = context.timeline.totalMessages || 1;
    const user = context.timeline.userMessages || 0;
    return user / total;
  }

  private calculateEscalationSpeed(context?: any): string {
    const age = this.calculateConversationAge(context);
    const messages = context?.timeline?.totalMessages || 0;

    if (age === 0) return 'immediate';

    const messagesPerHour = messages / age;
    if (messagesPerHour > 20) return 'very_fast';
    if (messagesPerHour > 10) return 'fast';
    if (messagesPerHour > 5) return 'moderate';
    return 'slow';
  }

  /**
   * Record monitoring metrics for analysis
   */
  private async recordMonitoringMetrics(
    messageData: MessageAnalysisRequest,
    filterResult: FilterResult,
    analysisResult: TierAnalysisResult,
    processingTime: number
  ): Promise<void> {
    try {
      await this.monitoringService.recordMessageAnalysis({
        userId: messageData.userId,
        riskScore: filterResult.riskScore,
        processingTime,
        tier: analysisResult.tierUsed,
        blocked: filterResult.shouldBlock,
        patterns: filterResult.detectedPatterns.map(p => p.type),
        error: undefined
      });
    } catch (error) {
      console.error('[ContentFilterService] Failed to record monitoring metrics:', error);
      // Don't throw - monitoring failure shouldn't break the main flow
    }
  }

  /**
   * Record monitoring metrics with failure recovery
   * Requirements: 8.6, 8.9 - Enhanced monitoring with failure recovery
   */
  private async recordMonitoringMetricsWithRecovery(
    messageData: MessageAnalysisRequest,
    filterResult: FilterResult,
    processingTime: number,
    degradationLevel: string,
    fallbackUsed: boolean
  ): Promise<void> {
    try {
      const metricsData = {
        userId: messageData.userId,
        riskScore: filterResult.riskScore,
        processingTime,
        tier: filterResult.tierUsed,
        blocked: filterResult.shouldBlock,
        patterns: filterResult.detectedPatterns.map(p => p.type),
        degradationLevel,
        fallbackUsed,
        error: undefined
      };

      // Try to record with retry mechanism
      await this.failureRecoveryHandler.executeWithRetry(
        async () => {
          await this.monitoringService.recordMessageAnalysis(metricsData);
        },
        'recordMonitoringMetrics',
        'medium',
        metricsData
      );

    } catch (error) {
      console.error('[ContentFilterService] Failed to record monitoring metrics with recovery:', error);
      // Don't throw - monitoring failure shouldn't break the main flow
    }
  }

  /**
   * Log filter analysis with failure recovery
   * Requirements: 8.6, 8.9 - Enhanced logging with failure recovery
   */
  private async logFilterAnalysisWithRecovery(
    messageData: MessageAnalysisRequest,
    result: FilterResult,
    processingTime: number
  ): Promise<void> {
    try {
      // Extract mode information for mode-aware logging
      const mode = messageData.context?.mode || 'swipeSizzle';
      const modeConfig = this.getModeConfig(messageData.context);

      const logData = {
        timestamp: new Date(),
        userId: messageData.userId,
        conversationId: messageData.conversationId,
        action: result.action,
        riskScore: result.riskScore,
        detectedPatterns: result.detectedPatterns.map(p => p.type),
        processingTime,
        tierUsed: result.tierUsed,
        mlPrediction: result.detectedPatterns.some(p => p.type === 'ML_PREDICTION') ?
          result.riskScore / 100 : undefined,
        shadowDelivery: result.shadowResponse ? {
          method: result.shadowResponse.showAsDelivered ? 'fake_delivery' : 'immediate_block',
          delayTime: result.shadowResponse.delayBeforeFailure || 0,
          fakeResponse: result.shadowResponse.aiResponse || ''
        } : undefined,
        // Mode-aware logging fields
        mode: mode,
        modeSpecificData: {
          riskMultiplier: modeConfig.riskMultiplier,
          enabledFeatures: modeConfig.enabledFeatures,
          customThresholds: modeConfig.customThresholds,
          specialRules: modeConfig.specialRules,
          modeContext: messageData.context?.modeSpecificData
        },
        // Analytics data for mode-specific reporting
        analyticsData: {
          messageType: messageData.messageType,
          conversationAge: this.calculateConversationAge(messageData.context),
          participantCount: messageData.context?.participants?.length || 2,
          messageCount: messageData.context?.timeline?.totalMessages || 0,
          userMessageRatio: this.calculateUserMessageRatio(messageData.context),
          escalationSpeed: this.calculateEscalationSpeed(messageData.context)
        }
      };

      // Try to store with failure recovery
      await this.failureRecoveryHandler.storeFilterLog(logData);

      console.log(`[ContentFilterService] Mode-aware log created for ${mode} mode: ${result.action} (${result.riskScore})`);

    } catch (error) {
      console.error('[ContentFilterService] Failed to log analysis with recovery:', error);
      // Don't throw - logging failure shouldn't break the main flow
    }
  }

  /**
   * Get monitoring service instance for external access
   */
  public getMonitoringService(): MonitoringService {
    return this.monitoringService;
  }

  /**
   * Get alerting system instance for external access
   */
  public getAlertingSystem(): AlertingSystem {
    return this.alertingSystem;
  }

  /**
   * Update alert thresholds
   */
  public updateAlertThresholds(thresholds: any): void {
    this.monitoringService.updateAlertThresholds(thresholds);
  }

  /**
   * Get system performance metrics
   */
  public async getSystemMetrics(hours: number = 24): Promise<any> {
    return await this.monitoringService.getPerformanceMetrics(hours);
  }

  /**
   * Get dashboard data for admin interface
   */
  public async getDashboardData(): Promise<any> {
    return await this.monitoringService.getDashboardData();
  }

  /**
   * Get performance handler instance for external access
   * Requirements: 8.8 - Access to performance handling capabilities
   */
  public getPerformanceHandler(): PerformanceHandler {
    return this.performanceHandler;
  }

  /**
   * Get failure recovery handler instance for external access
   * Requirements: 8.6, 8.9 - Access to failure recovery capabilities
   */
  public getFailureRecoveryHandler(): FailureRecoveryHandler {
    return this.failureRecoveryHandler;
  }

  /**
   * Get comprehensive system health status
   * Requirements: 8.6, 8.8, 8.9 - System health monitoring
   */
  public async getSystemHealth(): Promise<{
    overall: boolean;
    database: boolean;
    cache: boolean;
    ml: boolean;
    performance: any;
    failureRecovery: any;
  }> {
    try {
      const serviceHealth = this.failureRecoveryHandler.getServiceHealth();
      const performanceStats = this.performanceHandler.getPerformanceStats();
      const cacheStats = this.failureRecoveryHandler.getCacheStats();
      const retryStats = this.failureRecoveryHandler.getRetryStats();

      return {
        overall: serviceHealth.overall,
        database: serviceHealth.database,
        cache: serviceHealth.cache,
        ml: serviceHealth.ml,
        performance: {
          ...performanceStats,
          loadMetrics: this.performanceHandler.getLoadMetrics()
        },
        failureRecovery: {
          cacheStats,
          retryStats,
          lastHealthCheck: serviceHealth.lastCheck,
          failureCount: serviceHealth.failureCount
        }
      };
    } catch (error) {
      console.error('[ContentFilterService] Failed to get system health:', error);
      return {
        overall: false,
        database: false,
        cache: false,
        ml: false,
        performance: { error: error instanceof Error ? error.message : String(error) },
        failureRecovery: { error: error instanceof Error ? error.message : String(error) }
      };
    }
  }

  /**
   * Perform data consistency check and repair
   * Requirements: 8.6, 8.9 - Data consistency management
   */
  public async performDataConsistencyCheck(): Promise<{
    inconsistencies: number;
    repaired: number;
    errors: string[];
  }> {
    try {
      return await this.failureRecoveryHandler.performConsistencyCheck();
    } catch (error) {
      console.error('[ContentFilterService] Data consistency check failed:', error);
      return {
        inconsistencies: 0,
        repaired: 0,
        errors: [`Consistency check failed: ${error instanceof Error ? error.message : String(error)}`]
      };
    }
  }

  private createFallbackResult(messageData: MessageAnalysisRequest, error: Error): FilterResult {
    console.warn('[ContentFilterService] Using fallback result due to error:', error.message);

    // Record error in monitoring
    this.monitoringService.recordMessageAnalysis({
      userId: messageData.userId,
      riskScore: 0,
      processingTime: 0,
      tier: 1,
      blocked: false,
      patterns: [],
      error: error.message
    }).catch(err => console.error('Failed to record error metrics:', err));

    return {
      action: 'ALLOW', // Safe default - allow message when filtering fails
      riskScore: 0,
      confidence: 0,
      detectedPatterns: [],
      recommendation: {
        primaryAction: 'ALLOW',
        reasoning: 'Filtering service unavailable - defaulting to allow',
        alternatives: ['MONITOR'],
        confidence: 0
      },
      shouldBlock: false,
      processingTime: 0,
      tierUsed: 1
    };
  }
}

// Export singleton instance for easy use
export const contentFilterService = new ContentFilterService();