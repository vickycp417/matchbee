import mongoose from 'mongoose';
import MatchAnalytics, { IMatchAnalytics } from '../../../models/MatchAnalytics';
import { UserPreferenceProfile } from '../../../models/UserPreferenceProfile';
import User, { IUser } from '../../../models/User';
import { logger } from '../../../utils/logger';

export interface MatchExplanation {
  matchId: string;
  userId: string;
  targetUserId: string;
  overallScore: number;
  primaryReason: string;
  explanations: DetailedExplanation[];
  aiInsights: AIInsight[];
  transparencyLevel: 'basic' | 'detailed' | 'technical';
  confidenceScore: number;
  generatedAt: Date;
}

export interface DetailedExplanation {
  category: 'compatibility' | 'behavior' | 'preferences' | 'ai_prediction' | 'social_proof';
  title: string;
  description: string;
  score: number;
  importance: 'critical' | 'high' | 'medium' | 'low';
  evidence: Evidence[];
  visualData?: {
    chartType: 'bar' | 'pie' | 'line' | 'radar';
    data: any;
  };
}

export interface Evidence {
  type: 'shared_interest' | 'lifestyle_match' | 'behavioral_pattern' | 'success_prediction' | 'user_feedback';
  description: string;
  strength: number; // 0-1
  source: 'profile_data' | 'interaction_history' | 'ai_analysis' | 'user_feedback';
}

export interface AIInsight {
  type: 'pattern_recognition' | 'prediction' | 'recommendation' | 'warning';
  title: string;
  description: string;
  confidence: number;
  actionable: boolean;
  relatedFactors: string[];
}

export interface ExplanationTemplate {
  id: string;
  name: string;
  category: string;
  template: string;
  variables: string[];
  conditions: {
    minScore?: number;
    maxScore?: number;
    requiredFields?: string[];
    mode?: string[];
  };
}

export interface UserTrustMetrics {
  userId: string;
  explanationPreferences: {
    preferredLevel: 'basic' | 'detailed' | 'technical';
    showAIInsights: boolean;
    showEvidence: boolean;
    showPredictions: boolean;
  };
  trustScore: number; // How much user trusts the explanations
  feedbackHistory: {
    helpful: number;
    notHelpful: number;
    totalFeedback: number;
  };
}

export class RecommendationExplanationService {
  private explanationTemplates: Map<string, ExplanationTemplate> = new Map();
  private userTrustMetrics: Map<string, UserTrustMetrics> = new Map();

  /**
   * Initialize the explanation service with templates
   */
  public async initialize(): Promise<void> {
    try {
      logger.info('Initializing Recommendation Explanation Service...');
      
      // Load explanation templates
      await this.loadExplanationTemplates();
      
      // Load user trust metrics
      await this.loadUserTrustMetrics();
      
      logger.info('Recommendation Explanation Service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Recommendation Explanation Service:', error);
      throw error;
    }
  }

  /**
   * Generate comprehensive explanation for a match recommendation
   */
  public async generateMatchExplanation(
    matchId: string,
    userId: string,
    targetUserId: string,
    aiScoring: any,
    predictions: any,
    mode: string
  ): Promise<MatchExplanation> {
    try {
      logger.info(`Generating match explanation for ${matchId}`);

      const [currentUser, targetUser, userPreferences, userTrust] = await Promise.all([
        User.findById(userId),
        User.findById(targetUserId),
        UserPreferenceProfile.findOne({ userId: new mongoose.Types.ObjectId(userId), mode }),
        this.getUserTrustMetrics(userId)
      ]);

      if (!currentUser || !targetUser) {
        throw new Error('Users not found for explanation generation');
      }

      // Generate detailed explanations
      const explanations = await this.generateDetailedExplanations(
        currentUser,
        targetUser,
        aiScoring,
        predictions,
        mode,
        userPreferences
      );

      // Generate AI insights
      const aiInsights = await this.generateAIInsights(
        currentUser,
        targetUser,
        aiScoring,
        predictions,
        userPreferences
      );

      // Determine primary reason
      const primaryReason = this.generatePrimaryReason(explanations, aiScoring);

      // Calculate confidence score
      const confidenceScore = this.calculateExplanationConfidence(explanations, aiInsights);

      const explanation: MatchExplanation = {
        matchId,
        userId,
        targetUserId,
        overallScore: aiScoring.totalScore,
        primaryReason,
        explanations: this.filterExplanationsByTrust(explanations, userTrust),
        aiInsights: this.filterAIInsightsByTrust(aiInsights, userTrust),
        transparencyLevel: userTrust.explanationPreferences.preferredLevel,
        confidenceScore,
        generatedAt: new Date()
      };

      // Store explanation for future reference
      await this.storeExplanation(explanation);

      logger.info(`Match explanation generated with ${explanations.length} explanations and ${aiInsights.length} insights`);
      return explanation;

    } catch (error) {
      logger.error('Error generating match explanation:', error);
      throw error;
    }
  }

  /**
   * Generate explanation for why a recommendation was made
   */
  public async explainRecommendation(
    userId: string,
    targetUserId: string,
    recommendationScore: number,
    factors: any
  ): Promise<string[]> {
    try {
      const explanations: string[] = [];

      // Analyze recommendation factors
      if (factors.personalizedScore > 0.7) {
        explanations.push('Your past preferences strongly align with this person\'s profile');
      }

      if (factors.facialCompatibility > 0.8) {
        explanations.push('High facial compatibility based on your previous likes');
      }

      if (factors.behavioralCompatibility > 0.7) {
        explanations.push('Similar activity patterns and engagement styles');
      }

      if (factors.historicalPattern > 0.6) {
        explanations.push('Matches the pattern of your successful connections');
      }

      // Add mode-specific explanations
      const modeExplanations = await this.getModeSpecificExplanations(userId, factors);
      explanations.push(...modeExplanations);

      return explanations.slice(0, 5); // Return top 5 explanations

    } catch (error) {
      logger.error('Error explaining recommendation:', error);
      return ['This recommendation is based on compatibility analysis'];
    }
  }

  /**
   * Generate explanation for AI predictions
   */
  public async explainPrediction(
    userId: string,
    targetUserId: string,
    predictions: any,
    context: any
  ): Promise<AIInsight[]> {
    try {
      const insights: AIInsight[] = [];

      // Match likelihood explanation
      if (predictions.likelyToMatch > 0.7) {
        insights.push({
          type: 'prediction',
          title: 'High Match Probability',
          description: `Based on your history, there's a ${Math.round(predictions.likelyToMatch * 100)}% chance you'll both like each other`,
          confidence: predictions.likelyToMatch,
          actionable: true,
          relatedFactors: ['past_behavior', 'profile_similarity', 'success_patterns']
        });
      }

      // Chat likelihood explanation
      if (predictions.likelyToChat > 0.6) {
        insights.push({
          type: 'prediction',
          title: 'Conversation Potential',
          description: `Strong indicators suggest engaging conversations are likely`,
          confidence: predictions.likelyToChat,
          actionable: true,
          relatedFactors: ['communication_style', 'shared_interests', 'personality_match']
        });
      }

      // Meeting likelihood explanation
      if (predictions.likelyToMeet > 0.5) {
        insights.push({
          type: 'prediction',
          title: 'Meeting Potential',
          description: `Profile analysis suggests good potential for in-person connection`,
          confidence: predictions.likelyToMeet,
          actionable: true,
          relatedFactors: ['location_proximity', 'activity_preferences', 'relationship_goals']
        });
      }

      // Add pattern recognition insights
      const patternInsights = await this.generatePatternInsights(userId, targetUserId, context);
      insights.push(...patternInsights);

      return insights;

    } catch (error) {
      logger.error('Error explaining prediction:', error);
      return [];
    }
  }

  /**
   * Update user trust metrics based on feedback
   */
  public async updateTrustMetrics(
    userId: string,
    explanationId: string,
    feedback: 'helpful' | 'not_helpful',
    comments?: string
  ): Promise<void> {
    try {
      let userTrust = this.userTrustMetrics.get(userId);
      if (!userTrust) {
        userTrust = this.getDefaultTrustMetrics(userId);
        this.userTrustMetrics.set(userId, userTrust);
      }

      // Update feedback history
      if (feedback === 'helpful') {
        userTrust.feedbackHistory.helpful++;
      } else {
        userTrust.feedbackHistory.notHelpful++;
      }
      userTrust.feedbackHistory.totalFeedback++;

      // Update trust score
      const helpfulRatio = userTrust.feedbackHistory.helpful / userTrust.feedbackHistory.totalFeedback;
      userTrust.trustScore = helpfulRatio;

      // Adjust explanation preferences based on feedback
      await this.adjustExplanationPreferences(userTrust, feedback, comments);

      logger.info(`Trust metrics updated for user ${userId}: ${feedback} feedback`);

    } catch (error) {
      logger.error('Error updating trust metrics:', error);
      throw error;
    }
  }

  /**
   * Get personalized explanation templates for a user
   */
  public async getPersonalizedTemplates(userId: string, mode: string): Promise<ExplanationTemplate[]> {
    try {
      const userTrust = await this.getUserTrustMetrics(userId);
      const allTemplates = Array.from(this.explanationTemplates.values());

      return allTemplates.filter(template => {
        // Filter by mode
        if (template.conditions.mode && !template.conditions.mode.includes(mode)) {
          return false;
        }

        // Filter by user preferences
        if (userTrust.explanationPreferences.preferredLevel === 'basic' && 
            template.category === 'technical') {
          return false;
        }

        return true;
      });

    } catch (error) {
      logger.error('Error getting personalized templates:', error);
      return [];
    }
  }

  // Private helper methods

  private async loadExplanationTemplates(): Promise<void> {
    const templates: ExplanationTemplate[] = [
      {
        id: 'shared_interests',
        name: 'Shared Interests',
        category: 'compatibility',
        template: 'You both enjoy {interests}',
        variables: ['interests'],
        conditions: { minScore: 0.6 }
      },
      {
        id: 'lifestyle_match',
        name: 'Lifestyle Compatibility',
        category: 'compatibility',
        template: 'Similar lifestyle preferences in {areas}',
        variables: ['areas'],
        conditions: { minScore: 0.7 }
      },
      {
        id: 'ai_prediction',
        name: 'AI Prediction',
        category: 'ai_prediction',
        template: 'AI analysis predicts {prediction} with {confidence}% confidence',
        variables: ['prediction', 'confidence'],
        conditions: { minScore: 0.6 }
      },
      {
        id: 'behavioral_pattern',
        name: 'Behavioral Pattern',
        category: 'behavior',
        template: 'Your interaction patterns suggest compatibility with {traits}',
        variables: ['traits'],
        conditions: { minScore: 0.5 }
      },
      {
        id: 'success_pattern',
        name: 'Success Pattern',
        category: 'social_proof',
        template: 'Similar to your {count} most successful matches',
        variables: ['count'],
        conditions: { minScore: 0.7 }
      }
    ];

    templates.forEach(template => {
      this.explanationTemplates.set(template.id, template);
    });
  }

  private async loadUserTrustMetrics(): Promise<void> {
    // In production, this would load from database
    // For now, we'll initialize with defaults as needed
  }

  private async generateDetailedExplanations(
    currentUser: IUser,
    targetUser: IUser,
    aiScoring: any,
    predictions: any,
    mode: string,
    userPreferences: any
  ): Promise<DetailedExplanation[]> {
    const explanations: DetailedExplanation[] = [];

    // Compatibility explanations
    if (aiScoring.personalizedScore > 0.6) {
      explanations.push({
        category: 'compatibility',
        title: 'Personalized Compatibility',
        description: 'Based on your preferences and past interactions, this person shows strong compatibility',
        score: aiScoring.personalizedScore,
        importance: 'critical',
        evidence: await this.generateCompatibilityEvidence(currentUser, targetUser),
        visualData: {
          chartType: 'radar',
          data: {
            compatibility: aiScoring.personalizedScore * 100,
            interests: this.calculateInterestMatch(currentUser, targetUser) * 100,
            lifestyle: this.calculateLifestyleMatch(currentUser, targetUser) * 100
          }
        }
      });
    }

    // Behavioral explanations
    if (aiScoring.behavioralCompatibilityScore > 0.5) {
      explanations.push({
        category: 'behavior',
        title: 'Behavioral Compatibility',
        description: 'Your activity patterns and engagement styles align well',
        score: aiScoring.behavioralCompatibilityScore,
        importance: 'high',
        evidence: await this.generateBehavioralEvidence(currentUser, targetUser, userPreferences)
      });
    }

    // AI prediction explanations
    if (predictions.compatibilityScore > 70) {
      explanations.push({
        category: 'ai_prediction',
        title: 'AI Compatibility Analysis',
        description: `Advanced algorithms predict ${predictions.compatibilityScore}% overall compatibility`,
        score: predictions.compatibilityScore / 100,
        importance: 'high',
        evidence: await this.generatePredictionEvidence(predictions)
      });
    }

    // Mode-specific explanations
    const modeExplanations = await this.generateModeSpecificExplanations(
      currentUser,
      targetUser,
      mode,
      aiScoring
    );
    explanations.push(...modeExplanations);

    return explanations.sort((a, b) => b.score - a.score);
  }

  private async generateAIInsights(
    currentUser: IUser,
    targetUser: IUser,
    aiScoring: any,
    predictions: any,
    userPreferences: any
  ): Promise<AIInsight[]> {
    const insights: AIInsight[] = [];

    // Pattern recognition insights
    if (userPreferences?.behaviorPatterns) {
      insights.push({
        type: 'pattern_recognition',
        title: 'Behavior Pattern Match',
        description: 'This person matches patterns from your most successful connections',
        confidence: 0.8,
        actionable: true,
        relatedFactors: ['interaction_history', 'success_patterns']
      });
    }

    // Prediction insights
    if (predictions.likelyToMatch > 0.7) {
      insights.push({
        type: 'prediction',
        title: 'High Success Probability',
        description: 'Multiple factors indicate a high likelihood of mutual interest',
        confidence: predictions.likelyToMatch,
        actionable: true,
        relatedFactors: ['compatibility_score', 'behavioral_match', 'preference_alignment']
      });
    }

    // Recommendation insights
    if (aiScoring.totalScore > 80) {
      insights.push({
        type: 'recommendation',
        title: 'Strong Recommendation',
        description: 'This is among your top compatibility matches based on comprehensive analysis',
        confidence: 0.9,
        actionable: true,
        relatedFactors: ['overall_score', 'multi_factor_analysis']
      });
    }

    return insights;
  }

  private generatePrimaryReason(explanations: DetailedExplanation[], aiScoring: any): string {
    // Find the highest scoring critical explanation
    const criticalExplanations = explanations.filter(e => e.importance === 'critical');
    if (criticalExplanations.length > 0) {
      return criticalExplanations[0].title;
    }

    // Fallback to highest scoring explanation
    if (explanations.length > 0) {
      return explanations[0].title;
    }

    // Final fallback
    return 'Strong overall compatibility detected';
  }

  private calculateExplanationConfidence(
    explanations: DetailedExplanation[],
    aiInsights: AIInsight[]
  ): number {
    const explanationConfidence = explanations.reduce((sum, exp) => sum + exp.score, 0) / explanations.length;
    const insightConfidence = aiInsights.reduce((sum, insight) => sum + insight.confidence, 0) / aiInsights.length;
    
    return (explanationConfidence + insightConfidence) / 2;
  }

  private async storeExplanation(explanation: MatchExplanation): Promise<void> {
    // In production, this would store explanations in database for future reference
    logger.debug(`Storing explanation for match ${explanation.matchId}`);
  }

  private filterExplanationsByTrust(
    explanations: DetailedExplanation[],
    userTrust: UserTrustMetrics
  ): DetailedExplanation[] {
    const level = userTrust.explanationPreferences.preferredLevel;
    
    if (level === 'basic') {
      return explanations.filter(e => e.importance === 'critical' || e.importance === 'high').slice(0, 3);
    } else if (level === 'detailed') {
      return explanations.slice(0, 5);
    } else {
      return explanations; // Technical level shows all
    }
  }

  private filterAIInsightsByTrust(
    insights: AIInsight[],
    userTrust: UserTrustMetrics
  ): AIInsight[] {
    if (!userTrust.explanationPreferences.showAIInsights) {
      return [];
    }
    
    return insights.filter(insight => insight.confidence > 0.6);
  }

  private async getUserTrustMetrics(userId: string): Promise<UserTrustMetrics> {
    let userTrust = this.userTrustMetrics.get(userId);
    if (!userTrust) {
      userTrust = this.getDefaultTrustMetrics(userId);
      this.userTrustMetrics.set(userId, userTrust);
    }
    return userTrust;
  }

  private getDefaultTrustMetrics(userId: string): UserTrustMetrics {
    return {
      userId,
      explanationPreferences: {
        preferredLevel: 'detailed',
        showAIInsights: true,
        showEvidence: true,
        showPredictions: true
      },
      trustScore: 0.7, // Default neutral trust
      feedbackHistory: {
        helpful: 0,
        notHelpful: 0,
        totalFeedback: 0
      }
    };
  }

  private async adjustExplanationPreferences(
    userTrust: UserTrustMetrics,
    feedback: string,
    comments?: string
  ): Promise<void> {
    // Adjust preferences based on feedback patterns
    if (userTrust.feedbackHistory.totalFeedback > 5) {
      const helpfulRatio = userTrust.feedbackHistory.helpful / userTrust.feedbackHistory.totalFeedback;
      
      if (helpfulRatio < 0.3) {
        // User finds explanations not helpful, simplify
        if (userTrust.explanationPreferences.preferredLevel === 'technical') {
          userTrust.explanationPreferences.preferredLevel = 'detailed';
        } else if (userTrust.explanationPreferences.preferredLevel === 'detailed') {
          userTrust.explanationPreferences.preferredLevel = 'basic';
        }
      }
    }
  }

  private async generateCompatibilityEvidence(
    currentUser: IUser,
    targetUser: IUser
  ): Promise<Evidence[]> {
    const evidence: Evidence[] = [];

    // Shared interests evidence
    const sharedInterests = currentUser.interests?.filter(interest =>
      targetUser.interests?.includes(interest)
    ) || [];

    if (sharedInterests.length > 0) {
      evidence.push({
        type: 'shared_interest',
        description: `${sharedInterests.length} shared interests: ${sharedInterests.slice(0, 3).join(', ')}`,
        strength: Math.min(sharedInterests.length / 5, 1),
        source: 'profile_data'
      });
    }

    // Lifestyle match evidence
    const lifestyleMatches = this.getLifestyleMatches(currentUser, targetUser);
    if (lifestyleMatches.length > 0) {
      evidence.push({
        type: 'lifestyle_match',
        description: `Compatible lifestyle: ${lifestyleMatches.join(', ')}`,
        strength: Math.min(lifestyleMatches.length / 3, 1),
        source: 'profile_data'
      });
    }

    return evidence;
  }

  private async generateBehavioralEvidence(
    currentUser: IUser,
    targetUser: IUser,
    userPreferences: any
  ): Promise<Evidence[]> {
    const evidence: Evidence[] = [];

    if (userPreferences?.behaviorPatterns) {
      evidence.push({
        type: 'behavioral_pattern',
        description: 'Similar activity patterns and engagement timing',
        strength: 0.7,
        source: 'interaction_history'
      });
    }

    return evidence;
  }

  private async generatePredictionEvidence(predictions: any): Promise<Evidence[]> {
    const evidence: Evidence[] = [];

    if (predictions.likelyToMatch > 0.7) {
      evidence.push({
        type: 'success_prediction',
        description: `${Math.round(predictions.likelyToMatch * 100)}% predicted match likelihood`,
        strength: predictions.likelyToMatch,
        source: 'ai_analysis'
      });
    }

    return evidence;
  }

  private async generateModeSpecificExplanations(
    currentUser: IUser,
    targetUser: IUser,
    mode: string,
    aiScoring: any
  ): Promise<DetailedExplanation[]> {
    const explanations: DetailedExplanation[] = [];

    switch (mode) {
      case 'swipeSizzle':
        explanations.push({
          category: 'preferences',
          title: 'Relationship Compatibility',
          description: 'Both seeking meaningful connections with similar relationship goals',
          score: 0.8,
          importance: 'high',
          evidence: [{
            type: 'lifestyle_match',
            description: 'Compatible relationship intentions',
            strength: 0.8,
            source: 'profile_data'
          }]
        });
        break;

      case 'ninja':
        explanations.push({
          category: 'preferences',
          title: 'Mystery & Intrigue',
          description: 'Profile suggests appreciation for mystery and gradual discovery',
          score: 0.7,
          importance: 'medium',
          evidence: [{
            type: 'behavioral_pattern',
            description: 'Engagement patterns suggest mystery preference',
            strength: 0.7,
            source: 'ai_analysis'
          }]
        });
        break;

      case 'backdoor':
        explanations.push({
          category: 'preferences',
          title: 'Casual Compatibility',
          description: 'Aligned preferences for casual, discreet connections',
          score: 0.75,
          importance: 'high',
          evidence: [{
            type: 'lifestyle_match',
            description: 'Compatible casual interaction preferences',
            strength: 0.75,
            source: 'profile_data'
          }]
        });
        break;

      case 'roam':
        explanations.push({
          category: 'preferences',
          title: 'Activity Compatibility',
          description: 'Shared interests in activities and adventures',
          score: 0.8,
          importance: 'high',
          evidence: [{
            type: 'shared_interest',
            description: 'Compatible activity and adventure preferences',
            strength: 0.8,
            source: 'profile_data'
          }]
        });
        break;
    }

    return explanations;
  }

  private async getModeSpecificExplanations(userId: string, factors: any): Promise<string[]> {
    // This would be enhanced with actual mode detection
    return ['Mode-specific compatibility factors considered'];
  }

  private async generatePatternInsights(
    userId: string,
    targetUserId: string,
    context: any
  ): Promise<AIInsight[]> {
    const insights: AIInsight[] = [];

    // Add pattern-based insights
    insights.push({
      type: 'pattern_recognition',
      title: 'Success Pattern Match',
      description: 'This person matches characteristics of your previous successful connections',
      confidence: 0.75,
      actionable: true,
      relatedFactors: ['historical_success', 'pattern_matching']
    });

    return insights;
  }

  private calculateInterestMatch(currentUser: IUser, targetUser: IUser): number {
    const currentInterests = currentUser.interests || [];
    const targetInterests = targetUser.interests || [];
    const sharedInterests = currentInterests.filter(interest => targetInterests.includes(interest));
    
    if (currentInterests.length === 0 && targetInterests.length === 0) return 0;
    
    return sharedInterests.length / Math.max(currentInterests.length, targetInterests.length);
  }

  private calculateLifestyleMatch(currentUser: IUser, targetUser: IUser): number {
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'kids', 'religion'];
    let matches = 0;
    let total = 0;

    lifestyleFields.forEach(field => {
      const currentValue = (currentUser as any)[field];
      const targetValue = (targetUser as any)[field];
      
      if (currentValue && targetValue) {
        total++;
        if (currentValue === targetValue) {
          matches++;
        }
      }
    });

    return total > 0 ? matches / total : 0;
  }

  private getLifestyleMatches(currentUser: IUser, targetUser: IUser): string[] {
    const matches: string[] = [];
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'kids', 'religion'];

    lifestyleFields.forEach(field => {
      const currentValue = (currentUser as any)[field];
      const targetValue = (targetUser as any)[field];
      
      if (currentValue && targetValue && currentValue === targetValue) {
        matches.push(`${field}: ${currentValue}`);
      }
    });

    return matches;
  }
}

// Export singleton instance
export const recommendationExplanationService = new RecommendationExplanationService();