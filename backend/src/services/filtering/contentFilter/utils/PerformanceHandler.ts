/**
 * Performance Degradation Handler
 * Requirements: 8.8 - Handle performance degradation gracefully
 */

import { MessageAnalysisRequest, FilterResult } from '../interfaces/DataInterfaces';
import { PatternDetector } from '../detectors/PatternDetector';
import { TierAnalyzer } from '../analyzers/TierAnalyzer';
import { RiskCalculator } from '../analyzers/RiskCalculator';

export interface PerformanceConfig {
  analysisTimeout: number; // 200ms default
  fallbackTimeout: number; // 50ms for fallback analysis
  maxConcurrentAnalyses: number; // Limit concurrent processing
  enableGracefulDegradation: boolean;
  loadThresholds: {
    light: number; // 0-30% CPU
    moderate: number; // 30-70% CPU
    heavy: number; // 70-90% CPU
    critical: number; // 90%+ CPU
  };
}

export interface SystemLoadMetrics {
  cpuUsage: number;
  memoryUsage: number;
  activeAnalyses: number;
  queueLength: number;
  averageResponseTime: number;
}

export interface PerformanceResult {
  result: FilterResult;
  degradationLevel: 'none' | 'light' | 'moderate' | 'heavy';
  actualProcessingTime: number;
  fallbackUsed: boolean;
  loadMetrics: SystemLoadMetrics;
}

export class PerformanceHandler {
  private config: PerformanceConfig;
  private patternDetector: PatternDetector;
  private activeAnalyses: Set<string> = new Set();
  private loadMetrics: SystemLoadMetrics;
  private responseTimeHistory: number[] = [];
  private maxHistorySize = 100;

  constructor(config?: Partial<PerformanceConfig>) {
    this.config = {
      analysisTimeout: 200, // 200ms limit as per requirements
      fallbackTimeout: 50,
      maxConcurrentAnalyses: 50,
      enableGracefulDegradation: true,
      loadThresholds: {
        light: 30,
        moderate: 70,
        heavy: 90,
        critical: 95
      },
      ...config
    };

    this.patternDetector = new PatternDetector();
    this.loadMetrics = this.initializeLoadMetrics();

    // Start load monitoring
    this.startLoadMonitoring();
  }

  /**
   * Handle message analysis with timeout and fallback mechanisms
   * Requirements: 8.8 - Timeout mechanisms for slow analysis (200ms limit)
   */
  public async handleAnalysisWithTimeout(
    messageData: MessageAnalysisRequest,
    analysisFunction: () => Promise<FilterResult>
  ): Promise<PerformanceResult> {
    const startTime = Date.now();
    const analysisId = this.generateAnalysisId(messageData);

    try {
      // Check if we're at capacity
      if (this.activeAnalyses.size >= this.config.maxConcurrentAnalyses) {
        console.warn('[PerformanceHandler] At capacity, using immediate fallback');
        return await this.performImmediateFallback(messageData, startTime);
      }

      // Add to active analyses
      this.activeAnalyses.add(analysisId);

      // Update load metrics
      this.updateLoadMetrics();

      // Determine timeout based on current load
      const timeout = this.calculateDynamicTimeout();

      // Create timeout promise
      const timeoutPromise = this.createTimeoutPromise(timeout);

      // Race between analysis and timeout
      const result = await Promise.race([
        analysisFunction(),
        timeoutPromise
      ]);

      const processingTime = Date.now() - startTime;
      this.recordResponseTime(processingTime);

      return {
        result,
        degradationLevel: this.calculateDegradationLevel(),
        actualProcessingTime: processingTime,
        fallbackUsed: false,
        loadMetrics: { ...this.loadMetrics }
      };

    } catch (error) {
      const processingTime = Date.now() - startTime;

      if (error instanceof TimeoutError) {
        console.warn(`[PerformanceHandler] Analysis timeout after ${processingTime}ms, using fallback`);
        return await this.performTimeoutFallback(messageData, startTime);
      } else {
        console.error('[PerformanceHandler] Analysis failed:', error);
        return await this.performErrorFallback(messageData, startTime, error as Error);
      }
    } finally {
      // Remove from active analyses
      this.activeAnalyses.delete(analysisId);
      this.updateLoadMetrics();
    }
  }

  /**
   * Fallback to rule-based filtering when ML fails
   * Requirements: 8.8 - Create fallback to rule-based filtering when ML fails
   */
  public async performRuleBasedFallback(messageData: MessageAnalysisRequest): Promise<FilterResult> {
    const startTime = Date.now();

    try {
      console.log('[PerformanceHandler] Performing rule-based fallback analysis');

      const patterns: any[] = [];
      let riskScore = 0;

      // Fast intent detection
      const intentResult = this.patternDetector.checkIntent(messageData.message);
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

      // Fast contact detection
      const contactResults = this.patternDetector.checkContact(messageData.message);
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

      // Fast obfuscation detection
      const obfuscationResult = this.patternDetector.checkObfuscation(messageData.message);
      if (obfuscationResult.detected) {
        patterns.push({
          type: 'OBFUSCATION',
          pattern: obfuscationResult.patterns.join(', '),
          matches: obfuscationResult.patterns,
          confidence: obfuscationResult.confidence,
          severity: 'MEDIUM'
        });
        riskScore += 20;
      }

      // Simple action determination
      const action = this.determineActionFromScore(riskScore);
      const processingTime = Date.now() - startTime;

      return {
        action,
        riskScore,
        confidence: 0.7, // Good confidence for rule-based
        detectedPatterns: patterns,
        recommendation: {
          primaryAction: action,
          reasoning: `Rule-based fallback analysis (${processingTime}ms)`,
          alternatives: this.getActionAlternatives(action),
          confidence: 0.7
        },
        shouldBlock: action === 'BLOCK' || action === 'FLAG',
        processingTime,
        tierUsed: 1
      };

    } catch (error) {
      console.error('[PerformanceHandler] Rule-based fallback failed:', error);
      return this.createUltimateFallback(messageData);
    }
  }

  /**
   * Handle graceful degradation during high system load
   * Requirements: 8.8 - Add graceful degradation during high system load
   */
  public async handleGracefulDegradation(
    messageData: MessageAnalysisRequest,
    analysisFunction: () => Promise<FilterResult>
  ): Promise<PerformanceResult> {
    if (!this.config.enableGracefulDegradation) {
      // No degradation, run normal analysis
      return await this.handleAnalysisWithTimeout(messageData, analysisFunction);
    }

    const degradationLevel = this.calculateDegradationLevel();

    switch (degradationLevel) {
      case 'none':
      case 'light':
        // Normal processing
        return await this.handleAnalysisWithTimeout(messageData, analysisFunction);

      case 'moderate':
        // Skip ML analysis, use pattern-only
        console.log('[PerformanceHandler] Moderate load - using pattern-only analysis');
        return await this.performPatternOnlyAnalysis(messageData);

      case 'heavy':
        // Use only fast pattern matching
        console.log('[PerformanceHandler] Heavy load - using fast pattern matching only');
        return await this.performFastPatternAnalysis(messageData);

      default:
        // Critical load - minimal processing
        console.warn('[PerformanceHandler] Critical load - using minimal processing');
        return await this.performMinimalAnalysis(messageData);
    }
  }

  /**
   * Pattern-only analysis for moderate load
   */
  private async performPatternOnlyAnalysis(messageData: MessageAnalysisRequest): Promise<PerformanceResult> {
    const startTime = Date.now();

    try {
      // Use timeout for pattern analysis too
      const timeoutPromise = this.createTimeoutPromise(this.config.fallbackTimeout);

      const analysisPromise = this.performRuleBasedFallback(messageData);

      const result = await Promise.race([analysisPromise, timeoutPromise]);
      const processingTime = Date.now() - startTime;

      return {
        result,
        degradationLevel: 'moderate',
        actualProcessingTime: processingTime,
        fallbackUsed: true,
        loadMetrics: { ...this.loadMetrics }
      };

    } catch (error) {
      return await this.performErrorFallback(messageData, startTime, error as Error);
    }
  }

  /**
   * Fast pattern analysis for heavy load
   */
  private async performFastPatternAnalysis(messageData: MessageAnalysisRequest): Promise<PerformanceResult> {
    const startTime = Date.now();

    try {
      // Only check for obvious contact information
      const message = messageData.message.toLowerCase();
      let riskScore = 0;
      const patterns: any[] = [];

      // Quick phone number check
      if (/\d{10,}/.test(message)) {
        riskScore += 60;
        patterns.push({
          type: 'CONTACT',
          pattern: 'phone_number',
          matches: ['phone'],
          confidence: 0.8,
          severity: 'HIGH'
        });
      }

      // Quick email check
      if (/@/.test(message) && /\./.test(message)) {
        riskScore += 50;
        patterns.push({
          type: 'CONTACT',
          pattern: 'email',
          matches: ['email'],
          confidence: 0.7,
          severity: 'HIGH'
        });
      }

      // Quick intent keywords
      const intentKeywords = ['number', 'phone', 'call', 'text', 'whatsapp', 'instagram', 'snap'];
      if (intentKeywords.some(keyword => message.includes(keyword))) {
        riskScore += 25;
        patterns.push({
          type: 'INTENT',
          pattern: 'contact_intent',
          matches: ['intent'],
          confidence: 0.6,
          severity: 'MEDIUM'
        });
      }

      const action = this.determineActionFromScore(riskScore);
      const processingTime = Date.now() - startTime;

      const result: FilterResult = {
        action,
        riskScore,
        confidence: 0.5, // Lower confidence for fast analysis
        detectedPatterns: patterns,
        recommendation: {
          primaryAction: action,
          reasoning: `Fast pattern analysis due to heavy load (${processingTime}ms)`,
          alternatives: [],
          confidence: 0.5
        },
        shouldBlock: action === 'BLOCK' || action === 'FLAG',
        processingTime,
        tierUsed: 1
      };

      return {
        result,
        degradationLevel: 'heavy',
        actualProcessingTime: processingTime,
        fallbackUsed: true,
        loadMetrics: { ...this.loadMetrics }
      };

    } catch (error) {
      return await this.performErrorFallback(messageData, startTime, error as Error);
    }
  }

  /**
   * Minimal analysis for critical load
   */
  private async performMinimalAnalysis(messageData: MessageAnalysisRequest): Promise<PerformanceResult> {
    const startTime = Date.now();

    // Absolute minimal check - just look for obvious phone numbers
    const hasObviousPhone = /\d{10,}/.test(messageData.message);
    const riskScore = hasObviousPhone ? 70 : 0;
    const action = hasObviousPhone ? 'BLOCK' : 'ALLOW';

    const result: FilterResult = {
      action,
      riskScore,
      confidence: 0.3, // Very low confidence
      detectedPatterns: hasObviousPhone ? [{
        type: 'CONTACT',
        pattern: 'obvious_phone',
        matches: ['phone'],
        confidence: 0.8,
        severity: 'HIGH'
      }] : [],
      recommendation: {
        primaryAction: action,
        reasoning: 'Minimal analysis due to critical system load',
        alternatives: [],
        confidence: 0.3
      },
      shouldBlock: hasObviousPhone,
      processingTime: Date.now() - startTime,
      tierUsed: 1
    };

    return {
      result,
      degradationLevel: 'heavy',
      actualProcessingTime: Date.now() - startTime,
      fallbackUsed: true,
      loadMetrics: { ...this.loadMetrics }
    };
  }

  // Private helper methods

  private generateAnalysisId(messageData: MessageAnalysisRequest): string {
    return `${messageData.userId}-${messageData.conversationId}-${Date.now()}`;
  }

  private calculateDynamicTimeout(): number {
    const degradationLevel = this.calculateDegradationLevel();

    switch (degradationLevel) {
      case 'none':
      case 'light':
        return this.config.analysisTimeout;
      case 'moderate':
        return this.config.analysisTimeout * 0.75; // 150ms
      case 'heavy':
        return this.config.fallbackTimeout; // 50ms
      default:
        return this.config.fallbackTimeout * 0.5; // 25ms
    }
  }

  private createTimeoutPromise(timeout: number): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new TimeoutError(`Analysis timeout after ${timeout}ms`)), timeout);
    });
  }

  private async performTimeoutFallback(
    messageData: MessageAnalysisRequest,
    startTime: number
  ): Promise<PerformanceResult> {
    try {
      const result = await this.performRuleBasedFallback(messageData);

      return {
        result,
        degradationLevel: this.calculateDegradationLevel(),
        actualProcessingTime: Date.now() - startTime,
        fallbackUsed: true,
        loadMetrics: { ...this.loadMetrics }
      };
    } catch (error) {
      return await this.performErrorFallback(messageData, startTime, error as Error);
    }
  }

  private async performImmediateFallback(
    messageData: MessageAnalysisRequest,
    startTime: number
  ): Promise<PerformanceResult> {
    const result = await this.performFastPatternAnalysis(messageData);
    return result;
  }

  private async performErrorFallback(
    messageData: MessageAnalysisRequest,
    startTime: number,
    error: Error
  ): Promise<PerformanceResult> {
    console.error('[PerformanceHandler] All fallbacks failed, using ultimate fallback:', error);

    const result = this.createUltimateFallback(messageData);

    return {
      result,
      degradationLevel: 'heavy',
      actualProcessingTime: Date.now() - startTime,
      fallbackUsed: true,
      loadMetrics: { ...this.loadMetrics }
    };
  }

  private createUltimateFallback(messageData: MessageAnalysisRequest): FilterResult {
    // Ultimate safe fallback - allow message
    return {
      action: 'ALLOW',
      riskScore: 0,
      confidence: 0,
      detectedPatterns: [],
      recommendation: {
        primaryAction: 'ALLOW',
        reasoning: 'Ultimate fallback - all analysis methods failed',
        alternatives: [],
        confidence: 0
      },
      shouldBlock: false,
      processingTime: 0,
      tierUsed: 1
    };
  }

  private determineActionFromScore(riskScore: number): 'ALLOW' | 'MONITOR' | 'WARN' | 'BLOCK' | 'FLAG' {
    if (riskScore >= 80) return 'FLAG';
    if (riskScore >= 60) return 'BLOCK';
    if (riskScore >= 40) return 'WARN';
    if (riskScore >= 20) return 'MONITOR';
    return 'ALLOW';
  }

  private getActionAlternatives(action: 'ALLOW' | 'MONITOR' | 'WARN' | 'BLOCK' | 'FLAG'): ('ALLOW' | 'MONITOR' | 'WARN' | 'BLOCK' | 'FLAG')[] {
    const alternatives: { [key in 'ALLOW' | 'MONITOR' | 'WARN' | 'BLOCK' | 'FLAG']: ('ALLOW' | 'MONITOR' | 'WARN' | 'BLOCK' | 'FLAG')[] } = {
      'ALLOW': ['MONITOR'],
      'MONITOR': ['ALLOW', 'WARN'],
      'WARN': ['MONITOR', 'BLOCK'],
      'BLOCK': ['WARN', 'FLAG'],
      'FLAG': ['BLOCK']
    };

    return alternatives[action] || [];
  }

  private calculateDegradationLevel(): 'none' | 'light' | 'moderate' | 'heavy' {
    const cpuUsage = this.loadMetrics.cpuUsage;

    if (cpuUsage >= this.config.loadThresholds.critical) return 'heavy';
    if (cpuUsage >= this.config.loadThresholds.heavy) return 'heavy';
    if (cpuUsage >= this.config.loadThresholds.moderate) return 'moderate';
    if (cpuUsage >= this.config.loadThresholds.light) return 'light';
    return 'none';
  }

  private initializeLoadMetrics(): SystemLoadMetrics {
    return {
      cpuUsage: 0,
      memoryUsage: 0,
      activeAnalyses: 0,
      queueLength: 0,
      averageResponseTime: 0
    };
  }

  private updateLoadMetrics(): void {
    this.loadMetrics.activeAnalyses = this.activeAnalyses.size;
    this.loadMetrics.averageResponseTime = this.calculateAverageResponseTime();

    // Simulate CPU/memory usage based on active analyses
    // In a real implementation, you'd use actual system metrics
    this.loadMetrics.cpuUsage = Math.min(95, this.activeAnalyses.size * 2);
    this.loadMetrics.memoryUsage = Math.min(90, this.activeAnalyses.size * 1.5);
  }

  private calculateAverageResponseTime(): number {
    if (this.responseTimeHistory.length === 0) return 0;

    const sum = this.responseTimeHistory.reduce((a, b) => a + b, 0);
    return sum / this.responseTimeHistory.length;
  }

  private recordResponseTime(time: number): void {
    this.responseTimeHistory.push(time);

    // Keep only recent history
    if (this.responseTimeHistory.length > this.maxHistorySize) {
      this.responseTimeHistory.shift();
    }
  }

  private startLoadMonitoring(): void {
    // Update load metrics every 5 seconds
    setInterval(() => {
      this.updateLoadMetrics();
    }, 5000);
  }

  /**
   * Get current system load metrics
   */
  public getLoadMetrics(): SystemLoadMetrics {
    return { ...this.loadMetrics };
  }

  /**
   * Get performance statistics
   */
  public getPerformanceStats(): {
    averageResponseTime: number;
    timeoutRate: number;
    fallbackRate: number;
    currentLoad: string;
  } {
    return {
      averageResponseTime: this.calculateAverageResponseTime(),
      timeoutRate: 0, // Would track this in real implementation
      fallbackRate: 0, // Would track this in real implementation
      currentLoad: this.calculateDegradationLevel()
    };
  }
}

// Custom timeout error class
class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimeoutError';
  }
}

export { TimeoutError };