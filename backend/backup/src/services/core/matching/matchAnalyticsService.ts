import mongoose from 'mongoose';
import MatchAnalytics, { IMatchAnalytics } from '../../../models/MatchAnalytics';
import Match, { IMatch } from '../../../models/Match';
import User, { IUser } from '../../../models/User';
import Chat from '../../../models/Chat';
import { logger } from '../../../utils/logger';

export interface MatchPatternAnalysis {
  userId: string;
  mode: string;
  patterns: {
    successfulTraits: { trait: string; weight: number; confidence: number }[];
    preferredAgeRange: { min: number; max: number; confidence: number };
    preferredInterests: { interest: string; weight: number }[];
    behavioralPatterns: {
      averageViewDuration: number;
      chatInitiationRate: number;
      meetupSuccessRate: number;
    };
  };
  recommendations: {
    improvementAreas: string[];
    suggestedFilters: any;
    confidenceScore: number;
  };
}

export interface UserFeedback {
  userId: string;
  targetUserId: string;
  matchId: string;
  feedbackType: 'match_quality' | 'recommendation_accuracy' | 'overall_satisfaction';
  rating: number; // 1-5 scale
  comments?: string;
  timestamp: Date;
}

export interface RecommendationAccuracy {
  userId: string;
  mode: string;
  period: 'daily' | 'weekly' | 'monthly';
  metrics: {
    matchPredictionAccuracy: number;
    chatPredictionAccuracy: number;
    meetPredictionAccuracy: number;
    overallAccuracy: number;
    totalPredictions: number;
    correctPredictions: number;
  };
  trends: {
    improvementRate: number;
    consistencyScore: number;
  };
}

export class MatchAnalyticsService {
  /**
   * Analyze successful match patterns for a user
   */
  public async analyzeSuccessfulMatchPatterns(
    userId: string,
    mode?: string,
    timeframe: number = 30 // days
  ): Promise<MatchPatternAnalysis> {
    try {
      logger.info(`Analyzing match patterns for user ${userId} in ${mode || 'all'} modes`);

      const query: any = {
        userId: new mongoose.Types.ObjectId(userId),
        'actualOutcomes.didMatch': true,
        createdAt: { $gte: new Date(Date.now() - timeframe * 24 * 60 * 60 * 1000) }
      };

      if (mode) {
        query.mode = mode;
      }

      const successfulMatches = await MatchAnalytics.find(query)
        .populate('targetUserId', 'age interests lifestyle physicalTraits')
        .sort({ createdAt: -1 })
        .limit(100);

      if (successfulMatches.length === 0) {
        logger.warn(`No successful matches found for user ${userId}`);
        return this.getDefaultPatternAnalysis(userId, mode || 'unknown');
      }

      // Analyze successful traits
      const successfulTraits = await this.extractSuccessfulTraits(successfulMatches);
      
      // Analyze age preferences
      const preferredAgeRange = this.analyzeAgePreferences(successfulMatches);
      
      // Analyze interest preferences
      const preferredInterests = this.analyzeInterestPreferences(successfulMatches);
      
      // Analyze behavioral patterns
      const behavioralPatterns = this.analyzeBehavioralPatterns(successfulMatches);
      
      // Generate recommendations
      const recommendations = await this.generateImprovementRecommendations(
        userId,
        successfulMatches,
        mode
      );

      const analysis: MatchPatternAnalysis = {
        userId,
        mode: mode || 'all',
        patterns: {
          successfulTraits,
          preferredAgeRange,
          preferredInterests,
          behavioralPatterns
        },
        recommendations
      };

      logger.info(`Pattern analysis completed for user ${userId}: ${successfulTraits.length} traits identified`);
      return analysis;

    } catch (error) {
      logger.error('Error analyzing successful match patterns:', error);
      throw error;
    }
  }

  /**
   * Collect user feedback for recommendation improvement
   */
  public async collectUserFeedback(feedback: UserFeedback): Promise<void> {
    try {
      logger.info(`Collecting feedback from user ${feedback.userId} for match ${feedback.matchId}`);

      // Update the match analytics with feedback
      await MatchAnalytics.findOneAndUpdate(
        { matchId: new mongoose.Types.ObjectId(feedback.matchId) },
        {
          $set: {
            'userFeedback': {
              type: feedback.feedbackType,
              rating: feedback.rating,
              comments: feedback.comments,
              timestamp: feedback.timestamp
            },
            updatedAt: new Date()
          }
        }
      );

      // Log feedback for analytics
      logger.info(`User feedback collected: ${feedback.feedbackType} - Rating: ${feedback.rating}/5`);

      // Trigger learning model update if needed
      if (feedback.rating <= 2) {
        await this.triggerModelRetraining(feedback.userId, feedback.matchId);
      }

    } catch (error) {
      logger.error('Error collecting user feedback:', error);
      throw error;
    }
  }

  /**
   * Track recommendation accuracy and generate metrics
   */
  public async trackRecommendationAccuracy(
    userId: string,
    mode: string,
    period: 'daily' | 'weekly' | 'monthly' = 'weekly'
  ): Promise<RecommendationAccuracy> {
    try {
      logger.info(`Tracking recommendation accuracy for user ${userId} in ${mode} mode`);

      const timeframes = {
        daily: 1,
        weekly: 7,
        monthly: 30
      };

      const startDate = new Date(Date.now() - timeframes[period] * 24 * 60 * 60 * 1000);

      const analytics = await MatchAnalytics.find({
        userId: new mongoose.Types.ObjectId(userId),
        mode,
        createdAt: { $gte: startDate }
      });

      if (analytics.length === 0) {
        return this.getDefaultAccuracyMetrics(userId, mode, period);
      }

      // Calculate accuracy metrics
      const metrics = this.calculateAccuracyMetrics(analytics);
      
      // Calculate trends
      const trends = await this.calculateAccuracyTrends(userId, mode, period);

      const accuracy: RecommendationAccuracy = {
        userId,
        mode,
        period,
        metrics,
        trends
      };

      // Update prediction accuracy in analytics records
      await this.updatePredictionAccuracy(analytics, metrics);

      logger.info(`Accuracy tracking completed: ${metrics.overallAccuracy.toFixed(2)}% overall accuracy`);
      return accuracy;

    } catch (error) {
      logger.error('Error tracking recommendation accuracy:', error);
      throw error;
    }
  }

  /**
   * Create analytics record for a new match recommendation
   */
  public async createAnalyticsRecord(
    matchId: string,
    userId: string,
    targetUserId: string,
    mode: string,
    aiScoring: any,
    predictions: any,
    engagement?: any
  ): Promise<IMatchAnalytics> {
    try {
      // Use findOneAndUpdate with upsert to avoid duplicate key errors
      const analyticsRecord = await MatchAnalytics.findOneAndUpdate(
        { matchId: new mongoose.Types.ObjectId(matchId) },
        {
          $set: {
            matchId: new mongoose.Types.ObjectId(matchId),
            userId: new mongoose.Types.ObjectId(userId),
            targetUserId: new mongoose.Types.ObjectId(targetUserId),
            mode,
            aiScoring,
            predictions,
            engagement: engagement || {
              profileViewDuration: 0,
              photoViewSequence: [],
              bioReadTime: 0,
              interactionTimestamp: new Date()
            },
            actualOutcomes: {
              didMatch: false,
              didChat: false,
              didMeet: false
            }
          }
        },
        { upsert: true, new: true }
      );

      logger.info(`Analytics record created/updated for match ${matchId}`);
      return analyticsRecord;

    } catch (error) {
      logger.error('Error creating analytics record:', error);
      // Don't throw - just log and continue
      return null as any;
    }
  }

  /**
   * Update match outcomes for learning
   */
  public async updateMatchOutcome(
    matchId: string,
    outcome: Partial<IMatchAnalytics['actualOutcomes']>
  ): Promise<void> {
    try {
      await MatchAnalytics.findOneAndUpdate(
        { matchId: new mongoose.Types.ObjectId(matchId) },
        {
          $set: {
            'actualOutcomes': { ...outcome },
            updatedAt: new Date()
          }
        }
      );

      logger.info(`Match outcome updated for ${matchId}:`, outcome);

    } catch (error) {
      logger.error('Error updating match outcome:', error);
      throw error;
    }
  }

  /**
   * Get analytics dashboard data
   */
  public async getAnalyticsDashboard(
    userId: string,
    mode?: string
  ): Promise<any> {
    try {
      const query: any = { userId: new mongoose.Types.ObjectId(userId) };
      if (mode) query.mode = mode;

      const [
        totalRecommendations,
        successfulMatches,
        averageScores,
        recentTrends
      ] = await Promise.all([
        MatchAnalytics.countDocuments(query),
        MatchAnalytics.countDocuments({ ...query, 'actualOutcomes.didMatch': true }),
        this.getAverageScores(userId, mode),
        this.getRecentTrends(userId, mode)
      ]);

      return {
        totalRecommendations,
        successfulMatches,
        matchRate: totalRecommendations > 0 ? (successfulMatches / totalRecommendations) * 100 : 0,
        averageScores,
        recentTrends,
        lastUpdated: new Date()
      };

    } catch (error) {
      logger.error('Error getting analytics dashboard:', error);
      throw error;
    }
  }

  // Private helper methods

  private async extractSuccessfulTraits(matches: IMatchAnalytics[]): Promise<{ trait: string; weight: number; confidence: number }[]> {
    const traitCounts: { [key: string]: number } = {};
    const totalMatches = matches.length;

    for (const match of matches) {
      const targetUser = match.targetUserId as any;
      if (targetUser) {
        // Analyze interests
        if (targetUser.interests) {
          targetUser.interests.forEach((interest: string) => {
            traitCounts[`interest_${interest}`] = (traitCounts[`interest_${interest}`] || 0) + 1;
          });
        }

        // Analyze lifestyle traits
        if (targetUser.lifestyle) {
          Object.entries(targetUser.lifestyle).forEach(([key, value]) => {
            traitCounts[`lifestyle_${key}_${value}`] = (traitCounts[`lifestyle_${key}_${value}`] || 0) + 1;
          });
        }

        // Analyze age ranges
        const ageRange = this.getAgeRange(targetUser.age);
        traitCounts[`age_${ageRange}`] = (traitCounts[`age_${ageRange}`] || 0) + 1;
      }
    }

    return Object.entries(traitCounts)
      .map(([trait, count]) => ({
        trait,
        weight: count / totalMatches,
        confidence: Math.min(count / 5, 1) // Higher confidence with more occurrences
      }))
      .filter(item => item.weight > 0.2) // Only include traits that appear in >20% of matches
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 10);
  }

  private analyzeAgePreferences(matches: IMatchAnalytics[]): { min: number; max: number; confidence: number } {
    const ages = matches
      .map(match => (match.targetUserId as any)?.age)
      .filter(age => age && age > 0);

    if (ages.length === 0) {
      return { min: 18, max: 65, confidence: 0 };
    }

    const sortedAges = ages.sort((a, b) => a - b);
    const q1Index = Math.floor(sortedAges.length * 0.25);
    const q3Index = Math.floor(sortedAges.length * 0.75);

    return {
      min: Math.max(sortedAges[q1Index] - 2, 18),
      max: Math.min(sortedAges[q3Index] + 2, 65),
      confidence: Math.min(ages.length / 10, 1)
    };
  }

  private analyzeInterestPreferences(matches: IMatchAnalytics[]): { interest: string; weight: number }[] {
    const interestCounts: { [key: string]: number } = {};
    const totalMatches = matches.length;

    matches.forEach(match => {
      const targetUser = match.targetUserId as any;
      if (targetUser?.interests) {
        targetUser.interests.forEach((interest: string) => {
          interestCounts[interest] = (interestCounts[interest] || 0) + 1;
        });
      }
    });

    return Object.entries(interestCounts)
      .map(([interest, count]) => ({
        interest,
        weight: count / totalMatches
      }))
      .filter(item => item.weight > 0.15)
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 15);
  }

  private analyzeBehavioralPatterns(matches: IMatchAnalytics[]): {
    averageViewDuration: number;
    chatInitiationRate: number;
    meetupSuccessRate: number;
  } {
    const totalMatches = matches.length;
    const totalViewDuration = matches.reduce((sum, match) => sum + (match.engagement?.profileViewDuration || 0), 0);
    const chatInitiations = matches.filter(match => match.actualOutcomes?.didChat).length;
    const meetupSuccesses = matches.filter(match => match.actualOutcomes?.didMeet).length;

    return {
      averageViewDuration: totalMatches > 0 ? totalViewDuration / totalMatches : 0,
      chatInitiationRate: totalMatches > 0 ? (chatInitiations / totalMatches) * 100 : 0,
      meetupSuccessRate: chatInitiations > 0 ? (meetupSuccesses / chatInitiations) * 100 : 0
    };
  }

  private async generateImprovementRecommendations(
    userId: string,
    matches: IMatchAnalytics[],
    mode?: string
  ): Promise<{ improvementAreas: string[]; suggestedFilters: any; confidenceScore: number }> {
    const improvementAreas: string[] = [];
    const suggestedFilters: any = {};

    // Analyze prediction accuracy
    const accuracyScores = matches.map(match => match.predictionAccuracy?.overallAccuracy || 0);
    const averageAccuracy = accuracyScores.reduce((sum, score) => sum + score, 0) / accuracyScores.length;

    if (averageAccuracy < 0.7) {
      improvementAreas.push('Improve profile completeness for better matching');
    }

    // Analyze engagement patterns
    const avgViewDuration = matches.reduce((sum, match) => sum + (match.engagement?.profileViewDuration || 0), 0) / matches.length;
    if (avgViewDuration < 30) {
      improvementAreas.push('Spend more time reviewing profiles for better decisions');
    }

    // Generate suggested filters based on successful patterns
    const successfulAges = matches.map(match => (match.targetUserId as any)?.age).filter(Boolean);
    if (successfulAges.length > 0) {
      const avgAge = successfulAges.reduce((sum, age) => sum + age, 0) / successfulAges.length;
      suggestedFilters.ageRange = {
        min: Math.max(Math.floor(avgAge - 5), 18),
        max: Math.min(Math.ceil(avgAge + 5), 65)
      };
    }

    return {
      improvementAreas,
      suggestedFilters,
      confidenceScore: Math.min(matches.length / 20, 1)
    };
  }

  private calculateAccuracyMetrics(analytics: IMatchAnalytics[]): {
    matchPredictionAccuracy: number;
    chatPredictionAccuracy: number;
    meetPredictionAccuracy: number;
    overallAccuracy: number;
    totalPredictions: number;
    correctPredictions: number;
  } {
    let matchCorrect = 0, chatCorrect = 0, meetCorrect = 0;
    let matchTotal = 0, chatTotal = 0, meetTotal = 0;

    analytics.forEach(record => {
      // Match prediction accuracy
      if (record.predictions.likelyToMatch !== undefined && record.actualOutcomes.didMatch !== undefined) {
        matchTotal++;
        const predicted = record.predictions.likelyToMatch > 0.5;
        const actual = record.actualOutcomes.didMatch;
        if (predicted === actual) matchCorrect++;
      }

      // Chat prediction accuracy
      if (record.predictions.likelyToChat !== undefined && record.actualOutcomes.didChat !== undefined) {
        chatTotal++;
        const predicted = record.predictions.likelyToChat > 0.5;
        const actual = record.actualOutcomes.didChat;
        if (predicted === actual) chatCorrect++;
      }

      // Meet prediction accuracy
      if (record.predictions.likelyToMeet !== undefined && record.actualOutcomes.didMeet !== undefined) {
        meetTotal++;
        const predicted = record.predictions.likelyToMeet > 0.5;
        const actual = record.actualOutcomes.didMeet;
        if (predicted === actual) meetCorrect++;
      }
    });

    const totalPredictions = matchTotal + chatTotal + meetTotal;
    const correctPredictions = matchCorrect + chatCorrect + meetCorrect;

    return {
      matchPredictionAccuracy: matchTotal > 0 ? matchCorrect / matchTotal : 0,
      chatPredictionAccuracy: chatTotal > 0 ? chatCorrect / chatTotal : 0,
      meetPredictionAccuracy: meetTotal > 0 ? meetCorrect / meetTotal : 0,
      overallAccuracy: totalPredictions > 0 ? correctPredictions / totalPredictions : 0,
      totalPredictions,
      correctPredictions
    };
  }

  private async calculateAccuracyTrends(
    userId: string,
    mode: string,
    period: 'daily' | 'weekly' | 'monthly'
  ): Promise<{ improvementRate: number; consistencyScore: number }> {
    // Get historical accuracy data for trend analysis
    const timeframes = { daily: 2, weekly: 14, monthly: 60 };
    const lookbackDays = timeframes[period];
    
    const historicalData = await MatchAnalytics.find({
      userId: new mongoose.Types.ObjectId(userId),
      mode,
      createdAt: { $gte: new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000) }
    }).sort({ createdAt: 1 });

    if (historicalData.length < 2) {
      return { improvementRate: 0, consistencyScore: 0 };
    }

    // Calculate improvement rate (simple linear trend)
    const accuracyScores = historicalData.map(record => record.predictionAccuracy?.overallAccuracy || 0);
    const firstHalf = accuracyScores.slice(0, Math.floor(accuracyScores.length / 2));
    const secondHalf = accuracyScores.slice(Math.floor(accuracyScores.length / 2));

    const firstHalfAvg = firstHalf.reduce((sum, score) => sum + score, 0) / firstHalf.length;
    const secondHalfAvg = secondHalf.reduce((sum, score) => sum + score, 0) / secondHalf.length;
    const improvementRate = secondHalfAvg - firstHalfAvg;

    // Calculate consistency score (inverse of standard deviation)
    const mean = accuracyScores.reduce((sum, score) => sum + score, 0) / accuracyScores.length;
    const variance = accuracyScores.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / accuracyScores.length;
    const consistencyScore = Math.max(0, 1 - Math.sqrt(variance));

    return { improvementRate, consistencyScore };
  }

  private async updatePredictionAccuracy(analytics: IMatchAnalytics[], metrics: any): Promise<void> {
    const updatePromises = analytics.map(record => 
      MatchAnalytics.findByIdAndUpdate(record._id, {
        $set: {
          'predictionAccuracy.overallAccuracy': metrics.overallAccuracy,
          'predictionAccuracy.matchPredictionAccuracy': metrics.matchPredictionAccuracy,
          'predictionAccuracy.chatPredictionAccuracy': metrics.chatPredictionAccuracy,
          'predictionAccuracy.meetPredictionAccuracy': metrics.meetPredictionAccuracy,
          updatedAt: new Date()
        }
      })
    );

    await Promise.all(updatePromises);
  }

  private async triggerModelRetraining(userId: string, matchId: string): Promise<void> {
    // Log the need for model retraining based on poor feedback
    logger.warn(`Poor feedback received for user ${userId}, match ${matchId}. Consider model retraining.`);
    
    // In a production system, this would trigger ML pipeline retraining
    // For now, we'll just log the event for manual review
  }

  private getDefaultPatternAnalysis(userId: string, mode: string): MatchPatternAnalysis {
    return {
      userId,
      mode,
      patterns: {
        successfulTraits: [],
        preferredAgeRange: { min: 18, max: 65, confidence: 0 },
        preferredInterests: [],
        behavioralPatterns: {
          averageViewDuration: 0,
          chatInitiationRate: 0,
          meetupSuccessRate: 0
        }
      },
      recommendations: {
        improvementAreas: ['Increase activity to generate more data for analysis'],
        suggestedFilters: {},
        confidenceScore: 0
      }
    };
  }

  private getDefaultAccuracyMetrics(userId: string, mode: string, period: string): RecommendationAccuracy {
    return {
      userId,
      mode,
      period: period as any,
      metrics: {
        matchPredictionAccuracy: 0,
        chatPredictionAccuracy: 0,
        meetPredictionAccuracy: 0,
        overallAccuracy: 0,
        totalPredictions: 0,
        correctPredictions: 0
      },
      trends: {
        improvementRate: 0,
        consistencyScore: 0
      }
    };
  }

  private getAgeRange(age: number): string {
    if (age < 25) return '18-24';
    if (age < 30) return '25-29';
    if (age < 35) return '30-34';
    if (age < 40) return '35-39';
    if (age < 45) return '40-44';
    if (age < 50) return '45-49';
    if (age < 55) return '50-54';
    return '55+';
  }

  private async getAverageScores(userId: string, mode?: string): Promise<any> {
    const query: any = { userId: new mongoose.Types.ObjectId(userId) };
    if (mode) query.mode = mode;

    const result = await MatchAnalytics.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          avgTotalScore: { $avg: '$aiScoring.totalScore' },
          avgPersonalizedScore: { $avg: '$aiScoring.personalizedScore' },
          avgCompatibilityScore: { $avg: '$predictions.compatibilityScore' }
        }
      }
    ]);

    return result[0] || {
      avgTotalScore: 0,
      avgPersonalizedScore: 0,
      avgCompatibilityScore: 0
    };
  }

  private async getRecentTrends(userId: string, mode?: string): Promise<any> {
    const query: any = { userId: new mongoose.Types.ObjectId(userId) };
    if (mode) query.mode = mode;

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [recentData, olderData] = await Promise.all([
      MatchAnalytics.find({ ...query, createdAt: { $gte: sevenDaysAgo } }),
      MatchAnalytics.find({ ...query, createdAt: { $gte: thirtyDaysAgo, $lt: sevenDaysAgo } })
    ]);

    const recentMatchRate = recentData.length > 0 ? 
      (recentData.filter(m => m.actualOutcomes.didMatch).length / recentData.length) * 100 : 0;
    
    const olderMatchRate = olderData.length > 0 ? 
      (olderData.filter(m => m.actualOutcomes.didMatch).length / olderData.length) * 100 : 0;

    return {
      matchRateTrend: recentMatchRate - olderMatchRate,
      recentActivity: recentData.length,
      totalAnalyzed: recentData.length + olderData.length
    };
  }
}

// Export singleton instance
export const matchAnalyticsService = new MatchAnalyticsService();