
import { AIRecommendationEngine } from '../../ai/recommendation/aiRecommendationEngine';
import Match from '../../../models/Match';
import mongoose from 'mongoose';
import { calculateMultiDimensionalScore } from './matchService';

export interface PerfectMatchResult {
  userId: string;
  overallScore: number;
  perfectMatchScore: number;
  matchPercentage: number;
  matchReason: string;
  compatibilityBreakdown: CompatibilityBreakdown;
  explanations: string[];
  aiInsights: string[];
  multiDimensionalAnalysis: MultiDimensionalAnalysis;
  confidenceLevel: 'high' | 'medium' | 'low';
  matchType: 'perfect' | 'excellent' | 'very-good';
}

export interface CompatibilityBreakdown {
  interests: number;
  lifestyle: number;
  goals: number;
  personality: number;
  physical: number;
  values: number;
  communication: number;
  longTermCompatibility: number;
  aiPersonalization: number;
  historicalAlignment: number;
}

export interface MultiDimensionalAnalysis {
  primaryStrengths: string[];
  secondaryStrengths: string[];
  potentialChallenges: string[];
  growthOpportunities: string[];
  uniqueFactors: string[];
}

export interface PerfectMatchExplanation {
  category: string;
  score: number;
  explanation: string;
  importance: 'critical' | 'high' | 'medium' | 'low';
  evidence: string[];
}

export class EnhancedPerfectMatchService {
  private aiEngine: AIRecommendationEngine;

  constructor() {
    this.aiEngine = new AIRecommendationEngine();
  }

  /**
   * Find perfect matches with enhanced AI insights and multi-dimensional scoring
   */
  async findEnhancedPerfectMatches(currentUser: any, candidates: any[]): Promise<PerfectMatchResult[]> {
    try {
      // Get user's swipe history for AI analysis
      const swipeHistory = await this.getUserSwipeHistory(currentUser._id.toString());
      
      // Calculate AI-powered personalized scores
      const aiScores = await this.aiEngine.calculatePersonalizedScores(
        currentUser,
        candidates,
        swipeHistory
      );

      // Process each candidate with enhanced scoring
      const perfectMatches = await Promise.all(
        candidates.map(async (candidate) => {
          try {
            // Get multi-dimensional score from existing system
            const multiDimensionalScore = await calculateMultiDimensionalScore(currentUser, candidate);
            
            // Get AI personalization score
            const aiScore = aiScores.find(score => score.userId === candidate._id.toString());
            
            // Calculate enhanced perfect match score
            const enhancedScore = await this.calculateEnhancedPerfectMatchScore(
              multiDimensionalScore,
              aiScore,
              currentUser,
              candidate
            );

            // Only include matches with 90%+ overall score (perfect match threshold)
            if (enhancedScore.overallScore >= 90) {
              return await this.buildPerfectMatchResult(
                candidate,
                enhancedScore,
                multiDimensionalScore,
                aiScore,
                currentUser
              );
            }
            
            return null;
          } catch (error) {
            console.error(`Error processing perfect match for candidate ${candidate._id}:`, error);
            return null;
          }
        })
      );

      // Filter out null results and sort by score
      return perfectMatches
        .filter((match): match is PerfectMatchResult => match !== null)
        .sort((a, b) => b.perfectMatchScore - a.perfectMatchScore)
        .slice(0, 8); // Top 8 perfect matches

    } catch (error) {
      console.error('Error finding enhanced perfect matches:', error);
      return [];
    }
  }

  /**
   * Calculate enhanced perfect match score combining multi-dimensional and AI insights
   */
  private async calculateEnhancedPerfectMatchScore(
    multiDimensionalScore: any,
    aiScore: any,
    currentUser: any,
    candidate: any
  ): Promise<{
    overallScore: number;
    breakdown: CompatibilityBreakdown;
    confidenceLevel: 'high' | 'medium' | 'low';
    matchType: 'perfect' | 'excellent' | 'very-good';
  }> {
    // Base score from multi-dimensional analysis (70% weight)
    const baseScore = multiDimensionalScore.overallScore * 0.7;
    
    // AI personalization boost (20% weight)
    const aiBoost = aiScore ? aiScore.score * 0.2 : 0;
    
    // Historical pattern alignment (10% weight)
    const historicalBoost = aiScore ? aiScore.historicalPatternScore * 0.1 : 0;

    const overallScore = Math.min(100, baseScore + aiBoost + historicalBoost);

    // Enhanced breakdown including AI factors
    const breakdown: CompatibilityBreakdown = {
      ...multiDimensionalScore.breakdown,
      aiPersonalization: aiScore?.personalizedScore || 0,
      historicalAlignment: aiScore?.historicalPatternScore || 0
    };

    // Determine confidence level based on data quality
    const confidenceLevel = this.calculateConfidenceLevel(aiScore, multiDimensionalScore);
    
    // Determine match type based on score
    const matchType = this.determineMatchType(overallScore);

    return {
      overallScore,
      breakdown,
      confidenceLevel,
      matchType
    };
  }

  /**
   * Build comprehensive perfect match result with explanations
   */
  private async buildPerfectMatchResult(
    candidate: any,
    enhancedScore: any,
    multiDimensionalScore: any,
    aiScore: any,
    currentUser: any
  ): Promise<PerfectMatchResult> {
    // Generate comprehensive explanations
    const explanations = await this.generateEnhancedExplanations(
      enhancedScore.breakdown,
      multiDimensionalScore,
      aiScore,
      currentUser,
      candidate
    );

    // Generate AI insights
    const aiInsights = this.generateAIInsights(aiScore, enhancedScore, candidate);

    // Generate multi-dimensional analysis
    const multiDimensionalAnalysis = this.generateMultiDimensionalAnalysis(
      enhancedScore.breakdown,
      explanations,
      currentUser,
      candidate
    );

    // Generate primary match reason
    const matchReason = this.generatePrimaryMatchReason(
      enhancedScore.breakdown,
      explanations
    );

    return {
      userId: candidate._id.toString(),
      overallScore: enhancedScore.overallScore,
      perfectMatchScore: enhancedScore.overallScore,
      matchPercentage: Math.round(enhancedScore.overallScore),
      matchReason,
      compatibilityBreakdown: enhancedScore.breakdown,
      explanations: explanations.map(e => e.explanation).slice(0, 5),
      aiInsights,
      multiDimensionalAnalysis,
      confidenceLevel: enhancedScore.confidenceLevel,
      matchType: enhancedScore.matchType
    };
  }

  /**
   * Generate enhanced explanations with detailed reasoning
   */
  private async generateEnhancedExplanations(
    breakdown: CompatibilityBreakdown,
    multiDimensionalScore: any,
    aiScore: any,
    currentUser: any,
    candidate: any
  ): Promise<PerfectMatchExplanation[]> {
    const explanations: PerfectMatchExplanation[] = [];

    // Interest compatibility explanation
    if (breakdown.interests >= 80) {
      explanations.push({
        category: 'Shared Interests',
        score: breakdown.interests,
        explanation: this.generateInterestExplanation(currentUser, candidate),
        importance: 'high',
        evidence: this.getInterestEvidence(currentUser, candidate)
      });
    }

    // Lifestyle compatibility explanation
    if (breakdown.lifestyle >= 85) {
      explanations.push({
        category: 'Lifestyle Harmony',
        score: breakdown.lifestyle,
        explanation: this.generateLifestyleExplanation(currentUser, candidate),
        importance: 'critical',
        evidence: this.getLifestyleEvidence(currentUser, candidate)
      });
    }

    // Goals alignment explanation
    if (breakdown.goals >= 90) {
      explanations.push({
        category: 'Future Goals',
        score: breakdown.goals,
        explanation: this.generateGoalsExplanation(currentUser, candidate),
        importance: 'critical',
        evidence: this.getGoalsEvidence(currentUser, candidate)
      });
    }

    // AI personalization explanation
    if (breakdown.aiPersonalization >= 75) {
      explanations.push({
        category: 'AI Personalization',
        score: breakdown.aiPersonalization,
        explanation: this.generateAIPersonalizationExplanation(aiScore),
        importance: 'high',
        evidence: aiScore?.reasons || []
      });
    }

    // Historical pattern explanation
    if (breakdown.historicalAlignment >= 70) {
      explanations.push({
        category: 'Historical Preferences',
        score: breakdown.historicalAlignment,
        explanation: 'Matches your proven preferences from past interactions',
        importance: 'medium',
        evidence: ['Based on your swiping history', 'Similar to profiles you previously liked']
      });
    }

    // Personality compatibility explanation
    if (breakdown.personality >= 80) {
      explanations.push({
        category: 'Personality Match',
        score: breakdown.personality,
        explanation: this.generatePersonalityExplanation(currentUser, candidate),
        importance: 'high',
        evidence: this.getPersonalityEvidence(currentUser, candidate)
      });
    }

    // Values alignment explanation
    if (breakdown.values >= 85) {
      explanations.push({
        category: 'Core Values',
        score: breakdown.values,
        explanation: this.generateValuesExplanation(currentUser, candidate),
        importance: 'critical',
        evidence: this.getValuesEvidence(currentUser, candidate)
      });
    }

    // Communication style explanation
    if (breakdown.communication >= 75) {
      explanations.push({
        category: 'Communication Style',
        score: breakdown.communication,
        explanation: this.generateCommunicationExplanation(currentUser, candidate),
        importance: 'medium',
        evidence: this.getCommunicationEvidence(currentUser, candidate)
      });
    }

    // Long-term compatibility explanation
    if (breakdown.longTermCompatibility >= 85) {
      explanations.push({
        category: 'Long-term Potential',
        score: breakdown.longTermCompatibility,
        explanation: 'High potential for lasting relationship success',
        importance: 'critical',
        evidence: ['Compatible life goals', 'Aligned values', 'Complementary personalities']
      });
    }

    // Sort by importance and score
    return explanations
      .sort((a, b) => {
        const importanceOrder = { critical: 4, high: 3, medium: 2, low: 1 };
        const importanceDiff = importanceOrder[b.importance] - importanceOrder[a.importance];
        return importanceDiff !== 0 ? importanceDiff : b.score - a.score;
      })
      .slice(0, 8); // Top 8 explanations
  }

  /**
   * Generate AI insights based on personalized scoring
   */
  private generateAIInsights(
    aiScore: any,
    enhancedScore: any,
    candidate: any
  ): string[] {
    const insights: string[] = [];

    if (aiScore) {
      // Historical pattern insights
      if (aiScore.historicalPatternScore >= 80) {
        insights.push(`Matches 90%+ of your historical preferences`);
      } else if (aiScore.historicalPatternScore >= 70) {
        insights.push(`Strong alignment with your past choices`);
      }

      // Behavioral compatibility insights
      if (aiScore.behavioralCompatibilityScore >= 75) {
        insights.push(`Compatible activity patterns and engagement style`);
      }

      // Facial compatibility insights
      if (aiScore.facialCompatibilityScore >= 80) {
        insights.push(`High facial feature compatibility detected`);
      }

      // Personalization insights
      if (aiScore.personalizedScore >= 85) {
        insights.push(`AI predicts high mutual attraction potential`);
      }
    }

    // Confidence level insights
    if (enhancedScore.confidenceLevel === 'high') {
      insights.push(`High confidence prediction based on comprehensive data`);
    }

    // Match type insights
    if (enhancedScore.matchType === 'perfect') {
      insights.push(`Rare perfect match - top 1% compatibility`);
    } else if (enhancedScore.matchType === 'excellent') {
      insights.push(`Excellent match - top 5% compatibility`);
    }

    return insights.slice(0, 4); // Top 4 insights
  }

  /**
   * Generate multi-dimensional analysis
   */
  private generateMultiDimensionalAnalysis(
    breakdown: CompatibilityBreakdown,
    explanations: PerfectMatchExplanation[],
    currentUser: any,
    candidate: any
  ): MultiDimensionalAnalysis {
    const primaryStrengths: string[] = [];
    const secondaryStrengths: string[] = [];
    const potentialChallenges: string[] = [];
    const growthOpportunities: string[] = [];
    const uniqueFactors: string[] = [];

    // Identify primary strengths (scores >= 90)
    Object.entries(breakdown).forEach(([dimension, score]) => {
      if (score >= 90) {
        primaryStrengths.push(this.getDimensionLabel(dimension));
      } else if (score >= 80) {
        secondaryStrengths.push(this.getDimensionLabel(dimension));
      } else if (score < 70) {
        potentialChallenges.push(this.getDimensionLabel(dimension));
      }
    });

    // Identify growth opportunities
    if (breakdown.communication >= 70 && breakdown.communication < 85) {
      growthOpportunities.push('Communication style alignment can be developed');
    }
    if (breakdown.interests >= 75 && breakdown.interests < 90) {
      growthOpportunities.push('Shared interests can be expanded through exploration');
    }

    // Identify unique factors
    if (breakdown.aiPersonalization >= 85) {
      uniqueFactors.push('AI-detected exceptional personal compatibility');
    }
    if (breakdown.historicalAlignment >= 80) {
      uniqueFactors.push('Matches your proven relationship success patterns');
    }
    if (breakdown.longTermCompatibility >= 90) {
      uniqueFactors.push('Rare long-term relationship potential');
    }

    return {
      primaryStrengths: primaryStrengths.slice(0, 4),
      secondaryStrengths: secondaryStrengths.slice(0, 3),
      potentialChallenges: potentialChallenges.slice(0, 2),
      growthOpportunities: growthOpportunities.slice(0, 2),
      uniqueFactors: uniqueFactors.slice(0, 3)
    };
  }

  // Helper methods for explanation generation
  private generateInterestExplanation(currentUser: any, candidate: any): string {
    const commonInterests = currentUser.interests?.filter((interest: string) =>
      candidate.interests?.includes(interest)
    ) || [];
    
    if (commonInterests.length >= 5) {
      return `Exceptional interest alignment with ${commonInterests.length} shared passions`;
    } else if (commonInterests.length >= 3) {
      return `Strong interest compatibility with ${commonInterests.length} shared hobbies`;
    } else {
      return `Good interest foundation with room for discovery`;
    }
  }

  private generateLifestyleExplanation(currentUser: any, candidate: any): string {
    const lifestyleMatches = ['exercise', 'drinking', 'smoking', 'kids', 'religion']
      .filter(field => currentUser[field] && candidate[field] && currentUser[field] === candidate[field]);
    
    return `${lifestyleMatches.length} major lifestyle factors align perfectly`;
  }

  private generateGoalsExplanation(currentUser: any, candidate: any): string {
    if (currentUser.lookingFor === candidate.lookingFor) {
      return `Perfect alignment on relationship goals: both seeking ${currentUser.lookingFor}`;
    }
    return `Compatible relationship intentions with shared future vision`;
  }

  private generateAIPersonalizationExplanation(aiScore: any): string {
    if (!aiScore) return 'AI analysis indicates strong compatibility';
    
    const reasons = aiScore.reasons || [];
    if (reasons.length > 0) {
      return `AI detected: ${reasons[0]}`;
    }
    return `AI analysis shows ${aiScore.score}% personalized compatibility`;
  }

  private generatePersonalityExplanation(currentUser: any, candidate: any): string {
    // This would be enhanced with actual personality analysis
    return 'Complementary personality traits detected through profile analysis';
  }

  private generateValuesExplanation(currentUser: any, candidate: any): string {
    return 'Core values and life priorities show strong alignment';
  }

  private generateCommunicationExplanation(currentUser: any, candidate: any): string {
    return 'Compatible communication styles and interaction preferences';
  }

  private generatePrimaryMatchReason(
    breakdown: CompatibilityBreakdown,
    explanations: PerfectMatchExplanation[]
  ): string {
    // Find the highest scoring critical or high importance explanation
    const topExplanation = explanations
      .filter(e => e.importance === 'critical' || e.importance === 'high')
      .sort((a, b) => b.score - a.score)[0];

    if (topExplanation) {
      return topExplanation.explanation;
    }

    // Fallback to highest overall score
    const highestDimension = Object.entries(breakdown)
      .sort(([, a], [, b]) => b - a)[0];

    return `Exceptional ${this.getDimensionLabel(highestDimension[0])} compatibility`;
  }

  // Evidence generation methods
  private getInterestEvidence(currentUser: any, candidate: any): string[] {
    const commonInterests = currentUser.interests?.filter((interest: string) =>
      candidate.interests?.includes(interest)
    ) || [];
    
    return commonInterests.slice(0, 3).map((interest: string) => `Both enjoy ${interest}`);
  }

  private getLifestyleEvidence(currentUser: any, candidate: any): string[] {
    const evidence: string[] = [];
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'kids', 'religion'];
    
    lifestyleFields.forEach(field => {
      if (currentUser[field] && candidate[field] && currentUser[field] === candidate[field]) {
        evidence.push(`Both prefer ${field}: ${currentUser[field]}`);
      }
    });
    
    return evidence.slice(0, 3);
  }

  private getGoalsEvidence(currentUser: any, candidate: any): string[] {
    const evidence: string[] = [];
    
    if (currentUser.lookingFor === candidate.lookingFor) {
      evidence.push(`Both seeking: ${currentUser.lookingFor}`);
    }
    
    return evidence;
  }

  private getPersonalityEvidence(currentUser: any, candidate: any): string[] {
    // This would be enhanced with actual personality data
    return ['Profile analysis indicates complementary traits'];
  }

  private getValuesEvidence(currentUser: any, candidate: any): string[] {
    // This would be enhanced with actual values data
    return ['Life priorities and values show alignment'];
  }

  private getCommunicationEvidence(currentUser: any, candidate: any): string[] {
    // This would be enhanced with actual communication style data
    return ['Profile communication style analysis'];
  }

  // Utility methods
  private async getUserSwipeHistory(userId: string): Promise<any[]> {
    try {
      return await Match.find({
        userId: new mongoose.Types.ObjectId(userId)
      })
      .populate('targetUserId')
      .sort({ createdAt: -1 })
      .limit(100);
    } catch (error) {
      console.error('Error fetching user swipe history:', error);
      return [];
    }
  }

  private calculateConfidenceLevel(aiScore: any, multiDimensionalScore: any): 'high' | 'medium' | 'low' {
    let confidenceFactors = 0;
    
    // AI score availability and quality
    if (aiScore && aiScore.historicalPatternScore > 0) confidenceFactors++;
    if (aiScore && aiScore.personalizedScore >= 70) confidenceFactors++;
    
    // Multi-dimensional score quality
    if (multiDimensionalScore.explanations.length >= 3) confidenceFactors++;
    if (multiDimensionalScore.overallScore >= 85) confidenceFactors++;
    
    if (confidenceFactors >= 3) return 'high';
    if (confidenceFactors >= 2) return 'medium';
    return 'low';
  }

  private determineMatchType(overallScore: number): 'perfect' | 'excellent' | 'very-good' {
    if (overallScore >= 95) return 'perfect';
    if (overallScore >= 90) return 'excellent';
    return 'very-good';
  }

  private getDimensionLabel(dimension: string): string {
    const labels: Record<string, string> = {
      interests: 'Shared Interests',
      lifestyle: 'Lifestyle Compatibility',
      goals: 'Future Goals',
      personality: 'Personality Match',
      physical: 'Physical Compatibility',
      values: 'Core Values',
      communication: 'Communication Style',
      longTermCompatibility: 'Long-term Potential',
      aiPersonalization: 'AI Personalization',
      historicalAlignment: 'Historical Preferences'
    };
    
    return labels[dimension] || dimension;
  }
}