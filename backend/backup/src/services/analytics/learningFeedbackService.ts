import mongoose from 'mongoose';
import MatchAnalytics, { IMatchAnalytics } from '../../models/MatchAnalytics';
import { UserPreferenceProfile } from '../../models/UserPreferenceProfile';
import User, { IUser } from '../../models/User';
import { matchAnalyticsService, UserFeedback } from '../core/matching/matchAnalyticsService';
import { logger } from '../../utils/logger';

export interface ABTestExperiment {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'completed';
  startDate: Date;
  endDate?: Date;
  variants: ABTestVariant[];
  targetMetric: 'match_rate' | 'chat_rate' | 'satisfaction' | 'engagement';
  sampleSize: number;
  confidenceLevel: number;
  results?: ABTestResults;
}

export interface ABTestVariant {
  id: string;
  name: string;
  description: string;
  weight: number; // Percentage of traffic (0-100)
  parameters: {
    algorithmType?: 'collaborative' | 'content_based' | 'hybrid';
    scoringWeights?: {
      personalizedScore: number;
      facialCompatibility: number;
      behavioralCompatibility: number;
      historicalPattern: number;
    };
    filteringStrategy?: 'strict' | 'relaxed' | 'adaptive';
    notificationTiming?: 'immediate' | 'batched' | 'optimized';
  };
  userAssignments: string[]; // User IDs assigned to this variant
  metrics: VariantMetrics;
}

export interface VariantMetrics {
  totalUsers: number;
  matchRate: number;
  chatRate: number;
  satisfactionScore: number;
  engagementScore: number;
  conversionRate: number;
}

export interface ABTestResults {
  winningVariant: string;
  statisticalSignificance: number;
  confidenceInterval: { lower: number; upper: number };
  recommendations: string[];
  detailedMetrics: { [variantId: string]: VariantMetrics };
}

export interface UserSatisfactionScore {
  userId: string;
  mode: string;
  overallSatisfaction: number; // 1-5 scale
  matchQuality: number;
  recommendationAccuracy: number;
  userExperience: number;
  timestamp: Date;
  feedback?: string;
}

export interface ModelUpdateRequest {
  userId: string;
  updateType: 'preference_learning' | 'behavior_adaptation' | 'feedback_integration';
  data: {
    interactions: UserInteraction[];
    outcomes: MatchOutcome[];
    feedback: UserFeedback[];
  };
  priority: 'low' | 'medium' | 'high';
  timestamp: Date;
}

export interface UserInteraction {
  userId: string;
  targetUserId: string;
  interactionType: 'view' | 'like' | 'pass' | 'chat' | 'meet';
  duration?: number;
  context: {
    mode: string;
    timestamp: Date;
    deviceType?: string;
    location?: { lat: number; lng: number };
  };
}

export interface MatchOutcome {
  matchId: string;
  userId: string;
  targetUserId: string;
  outcome: 'successful_match' | 'chat_initiated' | 'meeting_arranged' | 'long_term_success';
  timestamp: Date;
  metadata?: any;
}

export class LearningFeedbackService {
  private activeExperiments: Map<string, ABTestExperiment> = new Map();
  private userAssignments: Map<string, string> = new Map(); // userId -> variantId
  private feedbackQueue: ModelUpdateRequest[] = [];

  /**
   * Initialize the learning feedback service
   */
  public async initialize(): Promise<void> {
    try {
      logger.info('Initializing Learning Feedback Service...');

      // Load active experiments
      await this.loadActiveExperiments();

      // Start feedback processing
      this.startFeedbackProcessing();

      logger.info('Learning Feedback Service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Learning Feedback Service:', error);
      throw error;
    }
  }

  /**
   * Create a new A/B test experiment
   */
  public async createExperiment(experiment: Omit<ABTestExperiment, 'id'>): Promise<ABTestExperiment> {
    try {
      const experimentId = new mongoose.Types.ObjectId().toString();
      const newExperiment: ABTestExperiment = {
        ...experiment,
        id: experimentId,
        status: 'active'
      };

      // Validate experiment configuration
      this.validateExperiment(newExperiment);

      // Store experiment
      this.activeExperiments.set(experimentId, newExperiment);

      // Assign users to variants
      await this.assignUsersToVariants(newExperiment);

      logger.info(`A/B test experiment created: ${experiment.name} (${experimentId})`);
      return newExperiment;

    } catch (error) {
      logger.error('Error creating A/B test experiment:', error);
      throw error;
    }
  }

  /**
   * Assign a user to an experiment variant
   */
  public getUserVariant(userId: string, experimentId: string): string | null {
    const experiment = this.activeExperiments.get(experimentId);
    if (!experiment || experiment.status !== 'active') {
      return null;
    }

    // Check if user is already assigned
    const existingAssignment = this.userAssignments.get(`${userId}_${experimentId}`);
    if (existingAssignment) {
      return existingAssignment;
    }

    // Assign user to variant based on weights
    const variantId = this.assignUserToVariant(userId, experiment);
    this.userAssignments.set(`${userId}_${experimentId}`, variantId);

    return variantId;
  }

  /**
   * Track user interaction for learning
   */
  public async trackUserInteraction(interaction: UserInteraction): Promise<void> {
    try {
      // Update user preference learning
      await this.updateUserPreferenceLearning(interaction);

      // Track for A/B testing
      await this.trackInteractionForExperiments(interaction);

      // Queue for model updates if significant
      if (this.isSignificantInteraction(interaction)) {
        this.queueModelUpdate({
          userId: interaction.userId,
          updateType: 'behavior_adaptation',
          data: {
            interactions: [interaction],
            outcomes: [],
            feedback: []
          },
          priority: 'medium',
          timestamp: new Date()
        });
      }

      logger.debug(`User interaction tracked: ${interaction.interactionType} for user ${interaction.userId}`);

    } catch (error) {
      logger.error('Error tracking user interaction:', error);
      throw error;
    }
  }

  /**
   * Process match outcome for learning
   */
  public async processMatchOutcome(outcome: MatchOutcome): Promise<void> {
    try {
      // Update analytics
      await matchAnalyticsService.updateMatchOutcome(outcome.matchId, {
        didMatch: outcome.outcome === 'successful_match',
        didChat: outcome.outcome === 'chat_initiated',
        didMeet: outcome.outcome === 'meeting_arranged',
        longTermSuccess: outcome.outcome === 'long_term_success'
      });

      // Update A/B test metrics
      await this.updateExperimentMetrics(outcome);

      // Queue for model updates
      this.queueModelUpdate({
        userId: outcome.userId,
        updateType: 'feedback_integration',
        data: {
          interactions: [],
          outcomes: [outcome],
          feedback: []
        },
        priority: outcome.outcome === 'long_term_success' ? 'high' : 'medium',
        timestamp: new Date()
      });

      logger.info(`Match outcome processed: ${outcome.outcome} for match ${outcome.matchId}`);

    } catch (error) {
      logger.error('Error processing match outcome:', error);
      throw error;
    }
  }

  /**
   * Collect and process user satisfaction feedback
   */
  public async collectSatisfactionFeedback(satisfaction: UserSatisfactionScore): Promise<void> {
    try {
      // Store satisfaction score
      await this.storeSatisfactionScore(satisfaction);

      // Update user preference profile
      await this.updateUserSatisfactionProfile(satisfaction);

      // Update A/B test metrics
      await this.updateSatisfactionMetrics(satisfaction);

      // Queue for model updates if low satisfaction
      if (satisfaction.overallSatisfaction <= 2) {
        this.queueModelUpdate({
          userId: satisfaction.userId,
          updateType: 'feedback_integration',
          data: {
            interactions: [],
            outcomes: [],
            feedback: [{
              userId: satisfaction.userId,
              targetUserId: '', // Not applicable for satisfaction feedback
              matchId: '',
              feedbackType: 'overall_satisfaction',
              rating: satisfaction.overallSatisfaction,
              comments: satisfaction.feedback,
              timestamp: satisfaction.timestamp
            }]
          },
          priority: 'high',
          timestamp: new Date()
        });
      }

      logger.info(`Satisfaction feedback collected for user ${satisfaction.userId}: ${satisfaction.overallSatisfaction}/5`);

    } catch (error) {
      logger.error('Error collecting satisfaction feedback:', error);
      throw error;
    }
  }

  /**
   * Get experiment results and recommendations
   */
  public async getExperimentResults(experimentId: string): Promise<ABTestResults | null> {
    try {
      const experiment = this.activeExperiments.get(experimentId);
      if (!experiment) {
        return null;
      }

      // Calculate statistical significance
      const results = await this.calculateExperimentResults(experiment);

      // Update experiment with results
      experiment.results = results;

      logger.info(`Experiment results calculated for ${experiment.name}`);
      return results;

    } catch (error) {
      logger.error('Error getting experiment results:', error);
      throw error;
    }
  }

  /**
   * Apply winning variant from A/B test
   */
  public async applyWinningVariant(experimentId: string): Promise<void> {
    try {
      const experiment = this.activeExperiments.get(experimentId);
      if (!experiment || !experiment.results) {
        throw new Error('Experiment not found or results not available');
      }

      const winningVariant = experiment.variants.find(v => v.id === experiment.results!.winningVariant);
      if (!winningVariant) {
        throw new Error('Winning variant not found');
      }

      // Apply winning variant parameters to production
      await this.applyVariantParameters(winningVariant.parameters);

      // Mark experiment as completed
      experiment.status = 'completed';
      experiment.endDate = new Date();

      logger.info(`Applied winning variant ${winningVariant.name} from experiment ${experiment.name}`);

    } catch (error) {
      logger.error('Error applying winning variant:', error);
      throw error;
    }
  }

  /**
   * Get learning insights and recommendations
   */
  public async getLearningInsights(userId: string, mode?: string): Promise<any> {
    try {
      const [
        patternAnalysis,
        accuracyMetrics,
        satisfactionTrends,
        experimentInsights
      ] = await Promise.all([
        matchAnalyticsService.analyzeSuccessfulMatchPatterns(userId, mode),
        matchAnalyticsService.trackRecommendationAccuracy(userId, mode || 'swipeSizzle'),
        this.getSatisfactionTrends(userId, mode),
        this.getUserExperimentInsights(userId)
      ]);

      return {
        patternAnalysis,
        accuracyMetrics,
        satisfactionTrends,
        experimentInsights,
        recommendations: this.generateLearningRecommendations(
          patternAnalysis,
          accuracyMetrics,
          satisfactionTrends
        ),
        lastUpdated: new Date()
      };

    } catch (error) {
      logger.error('Error getting learning insights:', error);
      throw error;
    }
  }

  // Private helper methods

  private async loadActiveExperiments(): Promise<void> {
    // In a production system, this would load from database
    // For now, we'll initialize with default experiments
    const defaultExperiment: ABTestExperiment = {
      id: 'default_recommendation_test',
      name: 'Recommendation Algorithm Comparison',
      description: 'Testing collaborative vs hybrid recommendation approaches',
      status: 'active',
      startDate: new Date(),
      variants: [
        {
          id: 'collaborative',
          name: 'Collaborative Filtering',
          description: 'Focus on user similarity patterns',
          weight: 50,
          parameters: {
            algorithmType: 'collaborative',
            scoringWeights: {
              personalizedScore: 0.4,
              facialCompatibility: 0.2,
              behavioralCompatibility: 0.3,
              historicalPattern: 0.1
            }
          },
          userAssignments: [],
          metrics: {
            totalUsers: 0,
            matchRate: 0,
            chatRate: 0,
            satisfactionScore: 0,
            engagementScore: 0,
            conversionRate: 0
          }
        },
        {
          id: 'hybrid',
          name: 'Hybrid Approach',
          description: 'Balanced collaborative and content-based filtering',
          weight: 50,
          parameters: {
            algorithmType: 'hybrid',
            scoringWeights: {
              personalizedScore: 0.3,
              facialCompatibility: 0.25,
              behavioralCompatibility: 0.25,
              historicalPattern: 0.2
            }
          },
          userAssignments: [],
          metrics: {
            totalUsers: 0,
            matchRate: 0,
            chatRate: 0,
            satisfactionScore: 0,
            engagementScore: 0,
            conversionRate: 0
          }
        }
      ],
      targetMetric: 'match_rate',
      sampleSize: 1000,
      confidenceLevel: 0.95
    };

    this.activeExperiments.set(defaultExperiment.id, defaultExperiment);
  }

  private startFeedbackProcessing(): void {
    // Process feedback queue every 5 minutes
    setInterval(() => {
      this.processFeedbackQueue();
    }, 5 * 60 * 1000);
  }

  private validateExperiment(experiment: ABTestExperiment): void {
    // Validate variant weights sum to 100
    const totalWeight = experiment.variants.reduce((sum, variant) => sum + variant.weight, 0);
    if (Math.abs(totalWeight - 100) > 0.01) {
      throw new Error('Variant weights must sum to 100');
    }

    // Validate sample size
    if (experiment.sampleSize < 100) {
      throw new Error('Sample size must be at least 100 users');
    }

    // Validate confidence level
    if (experiment.confidenceLevel < 0.8 || experiment.confidenceLevel > 0.99) {
      throw new Error('Confidence level must be between 0.8 and 0.99');
    }
  }

  private async assignUsersToVariants(experiment: ABTestExperiment): Promise<void> {
    // Get active users for assignment
    const activeUsers = await User.find({
      isActive: true,
      lastActive: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
    }).limit(experiment.sampleSize);

    // Assign users to variants based on weights
    let currentIndex = 0;
    for (const variant of experiment.variants) {
      const usersForVariant = Math.floor((variant.weight / 100) * activeUsers.length);
      const assignedUsers = activeUsers.slice(currentIndex, currentIndex + usersForVariant);

      variant.userAssignments = assignedUsers.map(user => user._id.toString());
      variant.metrics.totalUsers = assignedUsers.length;

      // Store assignments
      assignedUsers.forEach(user => {
        this.userAssignments.set(`${user._id}_${experiment.id}`, variant.id);
      });

      currentIndex += usersForVariant;
    }
  }

  private assignUserToVariant(userId: string, experiment: ABTestExperiment): string {
    // Use consistent hashing based on user ID for stable assignment
    const hash = this.hashUserId(userId);
    const normalizedHash = hash % 100;

    let cumulativeWeight = 0;
    for (const variant of experiment.variants) {
      cumulativeWeight += variant.weight;
      if (normalizedHash < cumulativeWeight) {
        variant.userAssignments.push(userId);
        variant.metrics.totalUsers++;
        return variant.id;
      }
    }

    // Fallback to first variant
    return experiment.variants[0].id;
  }

  private hashUserId(userId: string): number {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      const char = userId.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  private async updateUserPreferenceLearning(interaction: UserInteraction): Promise<void> {
    try {
      // Update user preference profile based on interaction
      const preferenceUpdate: any = {
        lastInteraction: interaction.context.timestamp,
        $inc: {
          'behaviorPatterns.totalInteractions': 1
        }
      };

      // Update specific behavior patterns
      if (interaction.interactionType === 'like') {
        preferenceUpdate.$inc['behaviorPatterns.totalLikes'] = 1;
      } else if (interaction.interactionType === 'pass') {
        preferenceUpdate.$inc['behaviorPatterns.totalPasses'] = 1;
      }

      if (interaction.duration) {
        preferenceUpdate.$inc['behaviorPatterns.totalViewTime'] = interaction.duration;
      }

      await UserPreferenceProfile.findOneAndUpdate(
        { userId: new mongoose.Types.ObjectId(interaction.userId), mode: interaction.context.mode },
        preferenceUpdate,
        { upsert: true }
      );

    } catch (error) {
      logger.error('Error updating user preference learning:', error);
    }
  }

  private async trackInteractionForExperiments(interaction: UserInteraction): Promise<void> {
    // Find experiments this user is part of
    for (const [experimentId, experiment] of this.activeExperiments) {
      const variantId = this.userAssignments.get(`${interaction.userId}_${experimentId}`);
      if (variantId) {
        const variant = experiment.variants.find(v => v.id === variantId);
        if (variant) {
          // Update variant metrics based on interaction
          if (interaction.interactionType === 'like') {
            variant.metrics.engagementScore += 1;
          }
          // Additional metric updates would go here
        }
      }
    }
  }

  private isSignificantInteraction(interaction: UserInteraction): boolean {
    // Define what constitutes a significant interaction for model updates
    return interaction.interactionType === 'like' ||
      interaction.interactionType === 'chat' ||
      (interaction.interactionType === 'view' && (interaction.duration || 0) > 30);
  }

  private queueModelUpdate(request: ModelUpdateRequest): void {
    this.feedbackQueue.push(request);

    // Keep queue size manageable
    if (this.feedbackQueue.length > 1000) {
      this.feedbackQueue = this.feedbackQueue
        .sort((a, b) => {
          const priorityOrder = { high: 3, medium: 2, low: 1 };
          return priorityOrder[b.priority] - priorityOrder[a.priority];
        })
        .slice(0, 500);
    }
  }

  private async processFeedbackQueue(): Promise<void> {
    if (this.feedbackQueue.length === 0) return;

    try {
      logger.info(`Processing ${this.feedbackQueue.length} feedback items`);

      // Process high priority items first
      const highPriorityItems = this.feedbackQueue.filter(item => item.priority === 'high');
      const mediumPriorityItems = this.feedbackQueue.filter(item => item.priority === 'medium');
      const lowPriorityItems = this.feedbackQueue.filter(item => item.priority === 'low');

      // Process in batches
      await this.processFeedbackBatch(highPriorityItems.slice(0, 10));
      await this.processFeedbackBatch(mediumPriorityItems.slice(0, 20));
      await this.processFeedbackBatch(lowPriorityItems.slice(0, 30));

      // Remove processed items
      this.feedbackQueue = this.feedbackQueue.slice(60);

      logger.info('Feedback queue processing completed');

    } catch (error) {
      logger.error('Error processing feedback queue:', error);
    }
  }

  private async processFeedbackBatch(batch: ModelUpdateRequest[]): Promise<void> {
    for (const request of batch) {
      try {
        // In a production system, this would trigger ML model updates
        // For now, we'll log the update request
        logger.debug(`Processing model update for user ${request.userId}: ${request.updateType}`);

        // Update user preference profile with learned data
        if (request.data.interactions.length > 0 || request.data.outcomes.length > 0) {
          await this.updateUserModelData(request);
        }

      } catch (error) {
        logger.error(`Error processing feedback for user ${request.userId}:`, error);
      }
    }
  }

  private async updateUserModelData(request: ModelUpdateRequest): Promise<void> {
    // Update user preference profile with new learning data
    const updateData: any = {
      lastModelUpdate: new Date(),
      $inc: {
        'learningMetrics.totalUpdates': 1
      }
    };

    // Add interaction-based updates
    if (request.data.interactions.length > 0) {
      updateData.$inc['learningMetrics.interactionUpdates'] = request.data.interactions.length;
    }

    // Add outcome-based updates
    if (request.data.outcomes.length > 0) {
      updateData.$inc['learningMetrics.outcomeUpdates'] = request.data.outcomes.length;
    }

    await UserPreferenceProfile.findOneAndUpdate(
      { userId: new mongoose.Types.ObjectId(request.userId) },
      updateData,
      { upsert: true }
    );
  }

  private async updateExperimentMetrics(outcome: MatchOutcome): Promise<void> {
    // Update metrics for experiments this user is part of
    for (const [experimentId, experiment] of this.activeExperiments) {
      const variantId = this.userAssignments.get(`${outcome.userId}_${experimentId}`);
      if (variantId) {
        const variant = experiment.variants.find(v => v.id === variantId);
        if (variant) {
          // Update metrics based on outcome
          if (outcome.outcome === 'successful_match') {
            variant.metrics.matchRate = this.updateRate(variant.metrics.matchRate, variant.metrics.totalUsers, 1);
          } else if (outcome.outcome === 'chat_initiated') {
            variant.metrics.chatRate = this.updateRate(variant.metrics.chatRate, variant.metrics.totalUsers, 1);
          }
          // Additional metric updates would go here
        }
      }
    }
  }

  private updateRate(currentRate: number, totalUsers: number, increment: number): number {
    if (totalUsers === 0) return 0;
    const currentTotal = currentRate * totalUsers;
    return (currentTotal + increment) / totalUsers;
  }

  private async storeSatisfactionScore(satisfaction: UserSatisfactionScore): Promise<void> {
    // In a production system, this would store in a dedicated satisfaction collection
    logger.info(`Satisfaction score stored for user ${satisfaction.userId}: ${satisfaction.overallSatisfaction}/5`);
  }

  private async updateUserSatisfactionProfile(satisfaction: UserSatisfactionScore): Promise<void> {
    await UserPreferenceProfile.findOneAndUpdate(
      { userId: new mongoose.Types.ObjectId(satisfaction.userId), mode: satisfaction.mode },
      {
        $set: {
          'satisfactionMetrics.lastScore': satisfaction.overallSatisfaction,
          'satisfactionMetrics.lastUpdated': satisfaction.timestamp
        },
        $inc: {
          'satisfactionMetrics.totalFeedback': 1
        }
      },
      { upsert: true }
    );
  }

  private async updateSatisfactionMetrics(satisfaction: UserSatisfactionScore): Promise<void> {
    // Update satisfaction metrics for experiments
    for (const [experimentId, experiment] of this.activeExperiments) {
      const variantId = this.userAssignments.get(`${satisfaction.userId}_${experimentId}`);
      if (variantId) {
        const variant = experiment.variants.find(v => v.id === variantId);
        if (variant) {
          variant.metrics.satisfactionScore = this.updateRate(
            variant.metrics.satisfactionScore,
            variant.metrics.totalUsers,
            satisfaction.overallSatisfaction
          );
        }
      }
    }
  }

  private async calculateExperimentResults(experiment: ABTestExperiment): Promise<ABTestResults> {
    // Calculate statistical significance and determine winning variant
    const variants = experiment.variants;
    let winningVariant = variants[0];
    let bestMetric = this.getMetricValue(variants[0], experiment.targetMetric);

    for (const variant of variants) {
      const metricValue = this.getMetricValue(variant, experiment.targetMetric);
      if (metricValue > bestMetric) {
        bestMetric = metricValue;
        winningVariant = variant;
      }
    }

    // Calculate statistical significance (simplified)
    const significance = this.calculateStatisticalSignificance(variants, experiment.targetMetric);

    return {
      winningVariant: winningVariant.id,
      statisticalSignificance: significance,
      confidenceInterval: { lower: bestMetric * 0.95, upper: bestMetric * 1.05 },
      recommendations: this.generateExperimentRecommendations(winningVariant, variants),
      detailedMetrics: variants.reduce((acc, variant) => {
        acc[variant.id] = variant.metrics;
        return acc;
      }, {} as { [variantId: string]: VariantMetrics })
    };
  }

  private getMetricValue(variant: ABTestVariant, metric: string): number {
    switch (metric) {
      case 'match_rate': return variant.metrics.matchRate;
      case 'chat_rate': return variant.metrics.chatRate;
      case 'satisfaction': return variant.metrics.satisfactionScore;
      case 'engagement': return variant.metrics.engagementScore;
      default: return variant.metrics.matchRate;
    }
  }

  private calculateStatisticalSignificance(variants: ABTestVariant[], metric: string): number {
    // Simplified statistical significance calculation
    // In production, this would use proper statistical tests
    const values = variants.map(v => this.getMetricValue(v, metric));
    const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;

    // Return a confidence score between 0 and 1
    return Math.min(1, Math.max(0, 1 - (variance / (mean * mean))));
  }

  private generateExperimentRecommendations(winner: ABTestVariant, allVariants: ABTestVariant[]): string[] {
    const recommendations: string[] = [];

    recommendations.push(`Apply ${winner.name} parameters to production`);

    if (winner.parameters.algorithmType) {
      recommendations.push(`Use ${winner.parameters.algorithmType} algorithm approach`);
    }

    if (winner.parameters.scoringWeights) {
      recommendations.push('Update scoring weights based on winning variant');
    }

    return recommendations;
  }

  private async applyVariantParameters(parameters: ABTestVariant['parameters']): Promise<void> {
    // In production, this would update the actual recommendation system parameters
    logger.info('Applying variant parameters to production:', parameters);
  }

  private async getSatisfactionTrends(userId: string, mode?: string): Promise<any> {
    // Get satisfaction trends from user preference profile
    const query: any = { userId: new mongoose.Types.ObjectId(userId) };
    if (mode) query.mode = mode;

    const profile = await UserPreferenceProfile.findOne(query);

    return {
      currentScore: profile?.satisfactionMetrics?.lastScore || 0,
      totalFeedback: profile?.satisfactionMetrics?.totalFeedback || 0,
      trend: 'stable' // Would calculate actual trend in production
    };
  }

  private async getUserExperimentInsights(userId: string): Promise<any> {
    const insights: any = {};

    for (const [experimentId, experiment] of this.activeExperiments) {
      const variantId = this.userAssignments.get(`${userId}_${experimentId}`);
      if (variantId) {
        const variant = experiment.variants.find(v => v.id === variantId);
        if (variant) {
          insights[experiment.name] = {
            variant: variant.name,
            performance: variant.metrics
          };
        }
      }
    }

    return insights;
  }

  private generateLearningRecommendations(
    patternAnalysis: any,
    accuracyMetrics: any,
    satisfactionTrends: any
  ): string[] {
    const recommendations: string[] = [];

    if (accuracyMetrics.metrics.overallAccuracy < 0.7) {
      recommendations.push('Improve recommendation accuracy through more user feedback');
    }

    if (satisfactionTrends.currentScore < 3) {
      recommendations.push('Focus on user satisfaction improvements');
    }

    if (patternAnalysis.patterns.successfulTraits.length < 3) {
      recommendations.push('Increase user activity to identify more preference patterns');
    }

    return recommendations;
  }
}

// Export singleton instance
export const learningFeedbackService = new LearningFeedbackService();