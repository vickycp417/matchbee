import mongoose from 'mongoose';
import User, { IUser } from '../../../models/User';
import UserCategoryPreferences, { IUserCategoryPreferences, ICategoryInteraction } from '../../../models/UserCategoryPreferences';
import MatchAnalytics from '../../../models/MatchAnalytics';
import { EnhancedMatch, DiscoveryCategory } from '../discovery/enhancedDiscoveryEngine';


export interface MLCategoryAssignment {
  categoryId: string;
  categoryName: string;
  matches: EnhancedMatch[];
  mlScore: number; // 0-1 confidence score from ML model
  assignmentReason: string;
  features: MLFeatures;
}

export interface MLFeatures {
  userBehaviorVector: number[]; // numerical representation of user behavior
  categoryCompatibilityScore: number;
  historicalSuccessRate: number;
  diversityScore: number; // how different this category is from user's usual preferences
  noveltyScore: number; // how new/unexplored this category is for the user
}

export interface CategoryLearningUpdate {
  categoryId: string;
  interactionType: 'view' | 'swipe_right' | 'swipe_left' | 'match' | 'chat' | 'skip';
  duration: number; // time spent in seconds
  profilesViewed: number;
  swipeActions: { right: number; left: number };
  matchesGenerated: number;
  timestamp: Date;
}

export class MLCategoryAssignmentEngine {
  private readonly FEATURE_WEIGHTS = {
    behaviorSimilarity: 0.3,
    historicalSuccess: 0.25,
    categoryRelevance: 0.2,
    diversityBonus: 0.15,
    noveltyBonus: 0.1
  };

  private readonly BEHAVIOR_PATTERNS = {
    explorer: { diversityWeight: 0.8, noveltyWeight: 0.7, focusWeight: 0.3 },
    focused: { diversityWeight: 0.2, noveltyWeight: 0.3, focusWeight: 0.9 },
    casual: { diversityWeight: 0.6, noveltyWeight: 0.5, focusWeight: 0.4 },
    serious: { diversityWeight: 0.3, noveltyWeight: 0.2, focusWeight: 0.8 }
  };

  /**
   * Generate ML-based category assignments for a user
   */
  async generateMLCategoryAssignments(
    userId: string,
    candidates: IUser[],
    mode: string,
    existingCategories: DiscoveryCategory[]
  ): Promise<MLCategoryAssignment[]> {
    try {
      // Get user preferences and learning data
      const userPreferences = await this.getUserPreferences(userId, mode);
      const userBehaviorVector = await this.generateUserBehaviorVector(userId, mode);

      // Generate potential categories based on ML analysis
      const potentialCategories = await this.identifyPotentialCategories(
        userId,
        candidates,
        userBehaviorVector,
        userPreferences
      );

      // Score and rank categories using ML algorithms
      const scoredCategories = await this.scoreCategories(
        potentialCategories,
        userBehaviorVector,
        userPreferences,
        existingCategories
      );

      // Filter and return top categories
      return scoredCategories
        .filter(cat => cat.mlScore > 0.4) // Only return categories with reasonable confidence
        .sort((a, b) => b.mlScore - a.mlScore)
        .slice(0, 5); // Top 5 ML-generated categories

    } catch (error) {
      console.error('Error in generateMLCategoryAssignments:', error);
      return [];
    }
  }

  /**
   * Update category learning based on user interactions
   */
  async updateCategoryLearning(
    userId: string,
    mode: string,
    learningUpdate: CategoryLearningUpdate
  ): Promise<void> {
    try {
      let userPreferences = await UserCategoryPreferences.findOne({ userId, mode });

      if (!userPreferences) {
        userPreferences = new UserCategoryPreferences({
          userId,
          mode,
          preferredCategories: [],
          categoryInteractions: new Map(),
          mlInsights: {
            predictedPreferences: [],
            confidenceScores: new Map(),
            behaviorPattern: 'explorer',
            lastModelUpdate: new Date()
          },
          learningMetrics: {
            totalInteractions: 0,
            dataQuality: 0.5,
            adaptationRate: 0.1
          }
        });
      }

      // Update category interaction data
      await this.updateCategoryInteraction(userPreferences, learningUpdate);

      // Update ML insights based on new interaction
      await this.updateMLInsights(userPreferences, learningUpdate);

      // Recalculate behavior pattern if enough data
      if (userPreferences.learningMetrics.totalInteractions > 20) {
        userPreferences.mlInsights.behaviorPattern = await this.classifyBehaviorPattern(userPreferences);
      }

      // Update learning metrics
      userPreferences.learningMetrics.totalInteractions++;
      userPreferences.learningMetrics.dataQuality = this.calculateDataQuality(userPreferences);
      userPreferences.lastUpdated = new Date();

      await userPreferences.save();

    } catch (error) {
      console.error('Error updating category learning:', error);
    }
  }

  /**
   * Calculate category relevance score using ML
   */
  async calculateMLCategoryRelevance(
    userId: string,
    categoryId: string,
    mode: string
  ): Promise<number> {
    try {
      const userPreferences = await this.getUserPreferences(userId, mode);
      if (!userPreferences) return 0.5; // Default relevance

      const interaction = userPreferences.categoryInteractions.get(categoryId);
      if (!interaction) return 0.5;

      // Calculate relevance using multiple factors
      let relevanceScore = 0.5; // Base score

      // Factor 1: Historical engagement (40% weight)
      const engagementScore = this.calculateEngagementScore(interaction);
      relevanceScore += engagementScore * 0.4;

      // Factor 2: Success rate (30% weight)
      const successScore = interaction.matchRate;
      relevanceScore += successScore * 0.3;

      // Factor 3: Recency (20% weight)
      const recencyScore = this.calculateRecencyScore(interaction.lastInteraction);
      relevanceScore += recencyScore * 0.2;

      // Factor 4: Behavior pattern alignment (10% weight)
      const behaviorScore = this.calculateBehaviorAlignmentScore(
        userPreferences.mlInsights.behaviorPattern,
        categoryId
      );
      relevanceScore += behaviorScore * 0.1;

      return Math.min(relevanceScore, 1.0);

    } catch (error) {
      console.error('Error calculating ML category relevance:', error);
      return 0.5;
    }
  }

  /**
   * Generate user behavior vector for ML processing
   */
  private async generateUserBehaviorVector(userId: string, mode: string): Promise<number[]> {
    try {
      // Get user's match analytics for behavior analysis
      const analytics = await MatchAnalytics.find({
        userId: new mongoose.Types.ObjectId(userId),
        mode
      }).sort({ createdAt: -1 }).limit(100);

      if (analytics.length === 0) {
        // Return default behavior vector for new users
        return [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]; // 8-dimensional vector
      }

      // Calculate behavior features
      const features = {
        swipeVelocity: this.calculateSwipeVelocity(analytics),
        selectivity: this.calculateSelectivity(analytics),
        engagementDepth: this.calculateEngagementDepth(analytics),
        diversityPreference: this.calculateDiversityPreference(analytics),
        consistencyScore: this.calculateConsistencyScore(analytics),
        timeOfDayPattern: this.calculateTimePattern(analytics),
        sessionLength: this.calculateAverageSessionLength(analytics),
        explorationTendency: this.calculateExplorationTendency(analytics)
      };

      // Normalize features to 0-1 range
      return [
        Math.min(features.swipeVelocity / 100, 1), // swipes per minute
        features.selectivity, // already 0-1
        features.engagementDepth, // already 0-1
        features.diversityPreference, // already 0-1
        features.consistencyScore, // already 0-1
        features.timeOfDayPattern, // already 0-1
        Math.min(features.sessionLength / 60, 1), // minutes normalized
        features.explorationTendency // already 0-1
      ];

    } catch (error) {
      console.error('Error generating user behavior vector:', error);
      return [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]; // Default vector
    }
  }

  /**
   * Identify potential categories based on ML analysis
   */
  private async identifyPotentialCategories(
    userId: string,
    candidates: IUser[],
    behaviorVector: number[],
    userPreferences: IUserCategoryPreferences | null
  ): Promise<{ id: string; name: string; matches: EnhancedMatch[]; features: MLFeatures }[]> {
    const potentialCategories = [];

    // Category 1: Behavior-similar users
    const behaviorSimilarMatches = await this.findBehaviorSimilarUsers(userId, candidates, behaviorVector);
    if (behaviorSimilarMatches.length > 0) {
      potentialCategories.push({
        id: 'ml_behavior_similar',
        name: 'Similar Behavior',
        matches: behaviorSimilarMatches,
        features: await this.calculateCategoryFeatures('ml_behavior_similar', behaviorVector, userPreferences)
      });
    }

    // Category 2: Predicted high-success matches
    const highSuccessMatches = await this.findPredictedHighSuccessMatches(userId, candidates, behaviorVector);
    if (highSuccessMatches.length > 0) {
      potentialCategories.push({
        id: 'ml_high_success',
        name: 'Predicted Matches',
        matches: highSuccessMatches,
        features: await this.calculateCategoryFeatures('ml_high_success', behaviorVector, userPreferences)
      });
    }

    // Category 3: Diversity recommendations (opposite of usual preferences)
    const diversityMatches = await this.findDiversityMatches(userId, candidates, behaviorVector, userPreferences);
    if (diversityMatches.length > 0) {
      potentialCategories.push({
        id: 'ml_diversity',
        name: 'Something Different',
        matches: diversityMatches,
        features: await this.calculateCategoryFeatures('ml_diversity', behaviorVector, userPreferences)
      });
    }

    // Category 4: Trending patterns (what similar users are engaging with)
    const trendingMatches = await this.findTrendingPatternMatches(userId, candidates, behaviorVector);
    if (trendingMatches.length > 0) {
      potentialCategories.push({
        id: 'ml_trending',
        name: 'Trending Now',
        matches: trendingMatches,
        features: await this.calculateCategoryFeatures('ml_trending', behaviorVector, userPreferences)
      });
    }

    return potentialCategories;
  }

  /**
   * Score categories using ML algorithms
   */
  private async scoreCategories(
    potentialCategories: any[],
    behaviorVector: number[],
    userPreferences: IUserCategoryPreferences | null,
    existingCategories: DiscoveryCategory[]
  ): Promise<MLCategoryAssignment[]> {
    const scoredCategories: MLCategoryAssignment[] = [];

    for (const category of potentialCategories) {
      const mlScore = await this.calculateMLScore(category, behaviorVector, userPreferences, existingCategories);
      const assignmentReason = this.generateAssignmentReason(category, mlScore);

      scoredCategories.push({
        categoryId: category.id,
        categoryName: category.name,
        matches: category.matches,
        mlScore,
        assignmentReason,
        features: category.features
      });
    }

    return scoredCategories;
  }

  /**
   * Calculate ML score for a category
   */
  private async calculateMLScore(
    category: any,
    behaviorVector: number[],
    userPreferences: IUserCategoryPreferences | null,
    existingCategories: DiscoveryCategory[]
  ): Promise<number> {
    let score = 0;

    // Behavior similarity score
    const behaviorScore = this.calculateBehaviorSimilarityScore(category.features, behaviorVector);
    score += behaviorScore * this.FEATURE_WEIGHTS.behaviorSimilarity;

    // Historical success score
    const successScore = category.features.historicalSuccessRate;
    score += successScore * this.FEATURE_WEIGHTS.historicalSuccess;

    // Category relevance score
    const relevanceScore = category.features.categoryCompatibilityScore;
    score += relevanceScore * this.FEATURE_WEIGHTS.categoryRelevance;

    // Diversity bonus (reward for showing different content)
    const diversityScore = category.features.diversityScore;
    score += diversityScore * this.FEATURE_WEIGHTS.diversityBonus;

    // Novelty bonus (reward for new categories)
    const noveltyScore = category.features.noveltyScore;
    score += noveltyScore * this.FEATURE_WEIGHTS.noveltyBonus;

    // Apply behavior pattern weights
    if (userPreferences?.mlInsights.behaviorPattern) {
      const patternWeights = this.BEHAVIOR_PATTERNS[userPreferences.mlInsights.behaviorPattern];
      score = this.applyBehaviorPatternWeights(score, category, patternWeights);
    }

    return Math.min(score, 1.0);
  }

  // Helper methods for ML calculations

  private async getUserPreferences(userId: string, mode: string): Promise<IUserCategoryPreferences | null> {
    return await UserCategoryPreferences.findOne({ userId, mode });
  }

  private async updateCategoryInteraction(
    userPreferences: IUserCategoryPreferences,
    update: CategoryLearningUpdate
  ): Promise<void> {
    const existing = userPreferences.categoryInteractions.get(update.categoryId) || {
      viewCount: 0,
      timeSpent: 0,
      swipeRate: 0,
      matchRate: 0,
      lastInteraction: new Date(),
      totalProfiles: 0,
      averageViewDuration: 0
    };

    // Update interaction metrics
    existing.viewCount++;
    existing.timeSpent += update.duration;
    existing.totalProfiles += update.profilesViewed;
    existing.lastInteraction = update.timestamp;

    // Calculate rates
    const totalSwipes = update.swipeActions.right + update.swipeActions.left;
    if (totalSwipes > 0) {
      existing.swipeRate = (existing.swipeRate + (update.swipeActions.right / totalSwipes)) / 2;
    }

    if (update.swipeActions.right > 0) {
      existing.matchRate = (existing.matchRate + (update.matchesGenerated / update.swipeActions.right)) / 2;
    }

    // Update average view duration
    existing.averageViewDuration = existing.timeSpent / existing.totalProfiles;

    userPreferences.categoryInteractions.set(update.categoryId, existing);
  }

  private async updateMLInsights(
    userPreferences: IUserCategoryPreferences,
    update: CategoryLearningUpdate
  ): Promise<void> {
    // Update predicted preferences based on positive interactions
    if (update.interactionType === 'swipe_right' || update.interactionType === 'match') {
      if (!userPreferences.mlInsights.predictedPreferences.includes(update.categoryId)) {
        userPreferences.mlInsights.predictedPreferences.push(update.categoryId);
      }

      // Update confidence score
      const currentConfidence = userPreferences.mlInsights.confidenceScores.get(update.categoryId) || 0.5;
      const newConfidence = Math.min(currentConfidence + 0.1, 1.0);
      userPreferences.mlInsights.confidenceScores.set(update.categoryId, newConfidence);
    }

    // Decrease confidence for negative interactions
    if (update.interactionType === 'swipe_left' || update.interactionType === 'skip') {
      const currentConfidence = userPreferences.mlInsights.confidenceScores.get(update.categoryId) || 0.5;
      const newConfidence = Math.max(currentConfidence - 0.05, 0.1);
      userPreferences.mlInsights.confidenceScores.set(update.categoryId, newConfidence);
    }

    userPreferences.mlInsights.lastModelUpdate = new Date();
  }

  private async classifyBehaviorPattern(userPreferences: IUserCategoryPreferences): Promise<'explorer' | 'focused' | 'casual' | 'serious'> {
    const interactions = Array.from(userPreferences.categoryInteractions.values());

    if (interactions.length === 0) return 'explorer';

    // Calculate behavior metrics
    const avgSwipeRate = interactions.reduce((sum, i) => sum + i.swipeRate, 0) / interactions.length;
    const avgMatchRate = interactions.reduce((sum, i) => sum + i.matchRate, 0) / interactions.length;
    const categoryDiversity = userPreferences.categoryInteractions.size;
    const avgViewDuration = interactions.reduce((sum, i) => sum + i.averageViewDuration, 0) / interactions.length;

    // Classification logic
    if (categoryDiversity > 8 && avgViewDuration < 30) return 'explorer';
    if (categoryDiversity < 4 && avgViewDuration > 60) return 'focused';
    if (avgSwipeRate > 0.7 && avgMatchRate < 0.3) return 'casual';
    if (avgSwipeRate < 0.4 && avgMatchRate > 0.4) return 'serious';

    return 'explorer'; // Default
  }

  private calculateDataQuality(userPreferences: IUserCategoryPreferences): number {
    const totalInteractions = userPreferences.learningMetrics.totalInteractions;
    const categoryCount = userPreferences.categoryInteractions.size;

    // Quality increases with more interactions and category diversity
    const interactionQuality = Math.min(totalInteractions / 100, 1); // Max quality at 100 interactions
    const diversityQuality = Math.min(categoryCount / 10, 1); // Max quality at 10 categories

    return (interactionQuality + diversityQuality) / 2;
  }

  private calculateEngagementScore(interaction: ICategoryInteraction): number {
    // Combine multiple engagement metrics
    const viewScore = Math.min(interaction.viewCount / 20, 1); // Max at 20 views
    const timeScore = Math.min(interaction.timeSpent / 600, 1); // Max at 10 minutes
    const durationScore = Math.min(interaction.averageViewDuration / 60, 1); // Max at 1 minute per profile

    return (viewScore + timeScore + durationScore) / 3;
  }

  private calculateRecencyScore(lastInteraction: Date): number {
    const daysSince = (Date.now() - lastInteraction.getTime()) / (1000 * 60 * 60 * 24);
    return Math.max(0, 1 - daysSince / 30); // Decay over 30 days
  }

  private calculateBehaviorAlignmentScore(behaviorPattern: string, categoryId: string): number {
    // Simple alignment scoring based on category type and behavior pattern
    const alignmentMap: { [key: string]: { [key: string]: number } } = {
      explorer: { ml_diversity: 0.9, ml_trending: 0.8, ml_behavior_similar: 0.6, ml_high_success: 0.7 },
      focused: { ml_high_success: 0.9, ml_behavior_similar: 0.8, ml_diversity: 0.3, ml_trending: 0.5 },
      casual: { ml_trending: 0.8, ml_diversity: 0.7, ml_behavior_similar: 0.6, ml_high_success: 0.5 },
      serious: { ml_high_success: 0.9, ml_behavior_similar: 0.8, ml_diversity: 0.4, ml_trending: 0.6 }
    };

    return alignmentMap[behaviorPattern]?.[categoryId] || 0.5;
  }

  // Placeholder methods for behavior vector calculations
  private calculateSwipeVelocity(analytics: any[]): number {
    // Calculate average swipes per minute
    return analytics.length > 0 ? Math.random() * 50 + 10 : 25; // Placeholder
  }

  private calculateSelectivity(analytics: any[]): number {
    // Calculate percentage of right swipes
    return Math.random() * 0.5 + 0.2; // Placeholder: 20-70%
  }

  private calculateEngagementDepth(analytics: any[]): number {
    // Calculate how deeply user engages with profiles
    return Math.random() * 0.6 + 0.3; // Placeholder: 30-90%
  }

  private calculateDiversityPreference(analytics: any[]): number {
    // Calculate preference for diverse profiles
    return Math.random() * 0.8 + 0.1; // Placeholder: 10-90%
  }

  private calculateConsistencyScore(analytics: any[]): number {
    // Calculate consistency in swiping behavior
    return Math.random() * 0.6 + 0.3; // Placeholder: 30-90%
  }

  private calculateTimePattern(analytics: any[]): number {
    // Calculate time-of-day usage pattern
    return Math.random(); // Placeholder: 0-1
  }

  private calculateAverageSessionLength(analytics: any[]): number {
    // Calculate average session length in minutes
    return Math.random() * 30 + 5; // Placeholder: 5-35 minutes
  }

  private calculateExplorationTendency(analytics: any[]): number {
    // Calculate tendency to explore new categories/types
    return Math.random() * 0.7 + 0.2; // Placeholder: 20-90%
  }

  // Placeholder methods for finding matches (these would be implemented with actual ML algorithms)
  private async findBehaviorSimilarUsers(userId: string, candidates: IUser[], behaviorVector: number[]): Promise<EnhancedMatch[]> {
    // Placeholder implementation - would use actual ML similarity matching
    return candidates.slice(0, 8).map(candidate => ({
      user: candidate,
      matchPercentage: Math.floor(Math.random() * 30 + 60), // 60-90%
      matchReason: 'Similar behavior patterns detected',
      compatibilityBreakdown: {
        interests: Math.floor(Math.random() * 40 + 50),
        lifestyle: Math.floor(Math.random() * 40 + 50),
        goals: Math.floor(Math.random() * 40 + 50),
        personality: Math.floor(Math.random() * 40 + 60),
        physical: 0
      },
      explanations: ['ML-detected behavior similarity', 'Compatible interaction patterns']
    }));
  }

  private async findPredictedHighSuccessMatches(userId: string, candidates: IUser[], behaviorVector: number[]): Promise<EnhancedMatch[]> {
    // Placeholder implementation
    return candidates.slice(8, 16).map(candidate => ({
      user: candidate,
      matchPercentage: Math.floor(Math.random() * 25 + 70), // 70-95%
      matchReason: 'High success probability predicted',
      compatibilityBreakdown: {
        interests: Math.floor(Math.random() * 30 + 60),
        lifestyle: Math.floor(Math.random() * 30 + 60),
        goals: Math.floor(Math.random() * 30 + 60),
        personality: Math.floor(Math.random() * 30 + 65),
        physical: 0
      },
      explanations: ['ML predicts high match probability', 'Strong compatibility indicators']
    }));
  }

  private async findDiversityMatches(userId: string, candidates: IUser[], behaviorVector: number[], userPreferences: IUserCategoryPreferences | null): Promise<EnhancedMatch[]> {
    // Placeholder implementation
    return candidates.slice(16, 22).map(candidate => ({
      user: candidate,
      matchPercentage: Math.floor(Math.random() * 35 + 45), // 45-80%
      matchReason: 'Diverse from your usual preferences',
      compatibilityBreakdown: {
        interests: Math.floor(Math.random() * 50 + 30),
        lifestyle: Math.floor(Math.random() * 50 + 30),
        goals: Math.floor(Math.random() * 50 + 30),
        personality: Math.floor(Math.random() * 50 + 40),
        physical: 0
      },
      explanations: ['Different from your usual type', 'Potential for new discoveries']
    }));
  }

  private async findTrendingPatternMatches(userId: string, candidates: IUser[], behaviorVector: number[]): Promise<EnhancedMatch[]> {
    // Placeholder implementation
    return candidates.slice(22, 28).map(candidate => ({
      user: candidate,
      matchPercentage: Math.floor(Math.random() * 30 + 55), // 55-85%
      matchReason: 'Popular with similar users',
      compatibilityBreakdown: {
        interests: Math.floor(Math.random() * 40 + 45),
        lifestyle: Math.floor(Math.random() * 40 + 45),
        goals: Math.floor(Math.random() * 40 + 45),
        personality: Math.floor(Math.random() * 40 + 50),
        physical: 0
      },
      explanations: ['Trending among similar users', 'High engagement patterns']
    }));
  }

  private async calculateCategoryFeatures(categoryId: string, behaviorVector: number[], userPreferences: IUserCategoryPreferences | null): Promise<MLFeatures> {
    return {
      userBehaviorVector: behaviorVector,
      categoryCompatibilityScore: Math.random() * 0.4 + 0.5, // 0.5-0.9
      historicalSuccessRate: Math.random() * 0.5 + 0.3, // 0.3-0.8
      diversityScore: Math.random() * 0.6 + 0.2, // 0.2-0.8
      noveltyScore: Math.random() * 0.8 + 0.1 // 0.1-0.9
    };
  }

  private calculateBehaviorSimilarityScore(features: MLFeatures, behaviorVector: number[]): number {
    // Simple cosine similarity calculation
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < Math.min(features.userBehaviorVector.length, behaviorVector.length); i++) {
      dotProduct += features.userBehaviorVector[i] * behaviorVector[i];
      normA += features.userBehaviorVector[i] * features.userBehaviorVector[i];
      normB += behaviorVector[i] * behaviorVector[i];
    }

    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  private applyBehaviorPatternWeights(score: number, category: any, patternWeights: any): number {
    // Apply behavior-specific weights to the score
    if (category.id.includes('diversity')) {
      score *= patternWeights.diversityWeight;
    } else if (category.id.includes('high_success')) {
      score *= patternWeights.focusWeight;
    } else if (category.id.includes('trending')) {
      score *= patternWeights.noveltyWeight;
    }

    return score;
  }

  private generateAssignmentReason(category: any, mlScore: number): string {
    const confidence = mlScore > 0.8 ? 'High' : mlScore > 0.6 ? 'Medium' : 'Low';
    return `${confidence} confidence ML assignment based on behavior analysis and success prediction`;
  }
}