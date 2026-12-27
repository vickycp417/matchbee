import { matchAnalyticsService, MatchPatternAnalysis, UserFeedback } from '../core/matching/matchAnalyticsService';
import { recommendationExplanationService,MatchExplanation } from '../ai/recommendation/recommendationExplanationService';
import { learningFeedbackService, MatchOutcome, UserInteraction, UserSatisfactionScore } from './learningFeedbackService';
import { logger } from '../../utils/logger';

/**
 * Integration service that coordinates analytics, learning, and explanation systems
 */
export class AnalyticsIntegrationService {
  /**
   * Initialize all analytics and learning systems
   */
  public async initialize(): Promise<void> {
    try {
      logger.info('Initializing Analytics Integration Service...');
      
      await Promise.all([
        learningFeedbackService.initialize(),
        recommendationExplanationService.initialize()
      ]);
      
      logger.info('Analytics Integration Service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Analytics Integration Service:', error);
      throw error;
    }
  }

  /**
   * Process a complete match recommendation with analytics, learning, and explanations
   */
  public async processMatchRecommendation(
    matchId: string,
    userId: string,
    targetUserId: string,
    mode: string,
    aiScoring: any,
    predictions: any,
    engagement?: any
  ): Promise<{
    analyticsRecord: any;
    explanation: MatchExplanation;
    learningInsights: any;
  }> {
    try {
      logger.info(`Processing complete match recommendation for ${matchId}`);

      // Create analytics record
      const analyticsRecord = await matchAnalyticsService.createAnalyticsRecord(
        matchId,
        userId,
        targetUserId,
        mode,
        aiScoring,
        predictions,
        engagement
      );

      // Generate explanation
      const explanation = await recommendationExplanationService.generateMatchExplanation(
        matchId,
        userId,
        targetUserId,
        aiScoring,
        predictions,
        mode
      );

      // Get learning insights
      const learningInsights = await learningFeedbackService.getLearningInsights(userId, mode);

      logger.info(`Match recommendation processing completed for ${matchId}`);

      return {
        analyticsRecord,
        explanation,
        learningInsights
      };

    } catch (error) {
      logger.error('Error processing match recommendation:', error);
      throw error;
    }
  }

  /**
   * Handle user interaction with comprehensive tracking and learning
   */
  public async handleUserInteraction(
    userId: string,
    targetUserId: string,
    interactionType: 'view' | 'like' | 'pass' | 'chat' | 'meet',
    mode: string,
    duration?: number,
    context?: any
  ): Promise<void> {
    try {
      const interaction: UserInteraction = {
        userId,
        targetUserId,
        interactionType,
        duration,
        context: {
          mode,
          timestamp: new Date(),
          deviceType: context?.deviceType,
          location: context?.location
        }
      };

      // Track interaction for learning
      await learningFeedbackService.trackUserInteraction(interaction);

      logger.info(`User interaction tracked: ${interactionType} for user ${userId}`);

    } catch (error) {
      logger.error('Error handling user interaction:', error);
      throw error;
    }
  }

  /**
   * Process match outcome with learning and analytics updates
   */
  public async processMatchOutcome(
    matchId: string,
    userId: string,
    targetUserId: string,
    outcome: 'successful_match' | 'chat_initiated' | 'meeting_arranged' | 'long_term_success',
    metadata?: any
  ): Promise<void> {
    try {
      const matchOutcome: MatchOutcome = {
        matchId,
        userId,
        targetUserId,
        outcome,
        timestamp: new Date(),
        metadata
      };

      // Process outcome for learning
      await learningFeedbackService.processMatchOutcome(matchOutcome);

      logger.info(`Match outcome processed: ${outcome} for match ${matchId}`);

    } catch (error) {
      logger.error('Error processing match outcome:', error);
      throw error;
    }
  }

  /**
   * Collect user feedback with comprehensive processing
   */
  public async collectUserFeedback(
    userId: string,
    targetUserId: string,
    matchId: string,
    feedbackType: 'match_quality' | 'recommendation_accuracy' | 'overall_satisfaction',
    rating: number,
    comments?: string
  ): Promise<void> {
    try {
      const feedback: UserFeedback = {
        userId,
        targetUserId,
        matchId,
        feedbackType,
        rating,
        comments,
        timestamp: new Date()
      };

      // Collect feedback for analytics
      await matchAnalyticsService.collectUserFeedback(feedback);

      // If it's satisfaction feedback, also process for learning
      if (feedbackType === 'overall_satisfaction') {
        const satisfactionScore: UserSatisfactionScore = {
          userId,
          mode: 'swipeSizzle', // Would be determined from context
          overallSatisfaction: rating,
          matchQuality: rating,
          recommendationAccuracy: rating,
          userExperience: rating,
          timestamp: new Date(),
          feedback: comments
        };

        await learningFeedbackService.collectSatisfactionFeedback(satisfactionScore);
      }

      logger.info(`User feedback collected: ${feedbackType} - Rating: ${rating}/5`);

    } catch (error) {
      logger.error('Error collecting user feedback:', error);
      throw error;
    }
  }

  /**
   * Get comprehensive analytics dashboard for a user
   */
  public async getAnalyticsDashboard(
    userId: string,
    mode?: string
  ): Promise<{
    analytics: any;
    patterns: MatchPatternAnalysis;
    accuracy: any;
    learningInsights: any;
  }> {
    try {
      const [analytics, patterns, accuracy, learningInsights] = await Promise.all([
        matchAnalyticsService.getAnalyticsDashboard(userId, mode),
        matchAnalyticsService.analyzeSuccessfulMatchPatterns(userId, mode),
        matchAnalyticsService.trackRecommendationAccuracy(userId, mode || 'swipeSizzle'),
        learningFeedbackService.getLearningInsights(userId, mode)
      ]);

      return {
        analytics,
        patterns,
        accuracy,
        learningInsights
      };

    } catch (error) {
      logger.error('Error getting analytics dashboard:', error);
      throw error;
    }
  }

  /**
   * Update explanation trust metrics based on user feedback
   */
  public async updateExplanationFeedback(
    userId: string,
    explanationId: string,
    feedback: 'helpful' | 'not_helpful',
    comments?: string
  ): Promise<void> {
    try {
      await recommendationExplanationService.updateTrustMetrics(
        userId,
        explanationId,
        feedback,
        comments
      );

      logger.info(`Explanation feedback updated for user ${userId}: ${feedback}`);

    } catch (error) {
      logger.error('Error updating explanation feedback:', error);
      throw error;
    }
  }

  /**
   * Get personalized explanation for a recommendation
   */
  public async getPersonalizedExplanation(
    userId: string,
    targetUserId: string,
    recommendationScore: number,
    factors: any
  ): Promise<string[]> {
    try {
      return await recommendationExplanationService.explainRecommendation(
        userId,
        targetUserId,
        recommendationScore,
        factors
      );

    } catch (error) {
      logger.error('Error getting personalized explanation:', error);
      return ['This recommendation is based on compatibility analysis'];
    }
  }

  /**
   * Run A/B test experiment for recommendations
   */
  public async runRecommendationExperiment(
    experimentName: string,
    variants: any[],
    targetMetric: string,
    sampleSize: number
  ): Promise<string> {
    try {
      const experiment = await learningFeedbackService.createExperiment({
        name: experimentName,
        description: `Testing ${experimentName} variants`,
        status: 'active',
        startDate: new Date(),
        variants,
        targetMetric: targetMetric as any,
        sampleSize,
        confidenceLevel: 0.95
      });

      logger.info(`A/B test experiment created: ${experimentName} (${experiment.id})`);
      return experiment.id;

    } catch (error) {
      logger.error('Error running recommendation experiment:', error);
      throw error;
    }
  }

  /**
   * Get experiment results and apply winning variant
   */
  public async finalizeExperiment(experimentId: string): Promise<any> {
    try {
      const results = await learningFeedbackService.getExperimentResults(experimentId);
      
      if (results && results.statisticalSignificance > 0.8) {
        await learningFeedbackService.applyWinningVariant(experimentId);
        logger.info(`Experiment ${experimentId} finalized and winning variant applied`);
      }

      return results;

    } catch (error) {
      logger.error('Error finalizing experiment:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const analyticsIntegrationService = new AnalyticsIntegrationService();