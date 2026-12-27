import { EnhancedFacialCompatibilityEngine } from '../analysis/enhancedFacialCompatibilityEngine';
import { AIRecommendationEngine, AIRecommendationScore } from './aiRecommendationEngine';

export interface EnhancedRecommendationScore extends AIRecommendationScore {
  facialCompatibilityScore: number;
  verificationBonus: number;
  facialHarmonyScore: number;
  attractivenessBalanceScore: number;
  facialExplanations: string[];
  verificationStatus: 'verified' | 'unverified' | 'unknown';
}
import { extractAdvancedFacialFeatures,AdvancedFacialFeatures } from '../analysis/advancedFaceAnalysisService';

export interface FacialIntegrationConfig {
  facialWeight: number; // Weight of facial compatibility in overall score (0-1)
  verificationBonus: number; // Bonus points for verified users
  fallbackEnabled: boolean; // Enable fallback when facial analysis fails
  minConfidenceThreshold: number; // Minimum confidence for facial analysis
}

export class EnhancedRecommendationIntegration {
  private facialEngine: EnhancedFacialCompatibilityEngine;
  private aiEngine: AIRecommendationEngine;
  private config: FacialIntegrationConfig;

  constructor(config?: Partial<FacialIntegrationConfig>) {
    this.facialEngine = new EnhancedFacialCompatibilityEngine();
    this.aiEngine = new AIRecommendationEngine();
    
    // Default configuration
    this.config = {
      facialWeight: 0.25, // 25% weight for facial compatibility
      verificationBonus: 10, // 10 point bonus for verified users
      fallbackEnabled: true,
      minConfidenceThreshold: 40,
      ...config
    };
  }

  /**
   * Calculate enhanced recommendation scores with facial compatibility integration
   */
  async calculateEnhancedRecommendationScores(
    currentUser: any,
    candidates: any[],
    swipeHistory: any[] = []
  ): Promise<EnhancedRecommendationScore[]> {
    let aiScores: AIRecommendationScore[] = [];
    
    try {
      // Get base AI recommendation scores
      aiScores = await this.aiEngine.calculatePersonalizedScores(
        currentUser,
        candidates,
        swipeHistory
      );

      // Get user's facial features for comparison
      const userFacialFeatures = await this.getUserFacialFeatures(currentUser);

      // Enhance each score with facial compatibility
      const enhancedScores = await Promise.all(
        aiScores.map(async (aiScore) => {
          const candidate = candidates.find(c => c._id.toString() === aiScore.userId);
          if (!candidate) return null;

          return await this.enhanceScoreWithFacialAnalysis(
            aiScore,
            currentUser,
            candidate,
            userFacialFeatures
          );
        })
      );

      return enhancedScores.filter(score => score !== null) as EnhancedRecommendationScore[];
    } catch (error) {
      console.error('Error calculating enhanced recommendation scores:', error);
      
      // Fallback to basic AI scores if facial integration fails
      if (this.config.fallbackEnabled) {
        return this.convertToEnhancedScores(aiScores, 'Facial analysis unavailable');
      }
      
      throw error;
    }
  }

  /**
   * Prioritize verified users in recommendations
   */
  async calculateVerifiedUserPriority(
    currentUser: any,
    candidates: any[]
  ): Promise<Array<{ userId: string; verificationStatus: 'verified' | 'unverified' | 'unknown'; bonus: number }>> {
    const verificationResults = await Promise.all(
      candidates.map(async (candidate) => {
        try {
          const verificationStatus = await this.checkUserVerificationStatus(candidate);
          const bonus = verificationStatus === 'verified' ? this.config.verificationBonus : 0;
          
          return {
            userId: candidate._id.toString(),
            verificationStatus,
            bonus
          };
        } catch (error) {
          console.error(`Error checking verification for user ${candidate._id}:`, error);
          return {
            userId: candidate._id.toString(),
            verificationStatus: 'unknown' as const,
            bonus: 0
          };
        }
      })
    );

    return verificationResults;
  }

  /**
   * Batch facial compatibility analysis for multiple candidates
   */
  async calculateBatchFacialCompatibility(
    userImageUrl: string,
    candidates: Array<{ userId: string; profilePictures: string[] }>
  ): Promise<Array<{ userId: string; facialScore: number; confidence: number; explanations: string[] }>> {
    try {
      const results = await Promise.all(
        candidates.map(async (candidate) => {
          try {
            // Use the first profile picture for facial analysis
            const candidateImageUrl = candidate.profilePictures[0];
            if (!candidateImageUrl) {
              return {
                userId: candidate.userId,
                facialScore: 50,
                confidence: 0,
                explanations: ['No profile picture available for facial analysis']
              };
            }

            const compatibility = await this.facialEngine.calculateAdvancedCompatibility(
              userImageUrl,
              candidateImageUrl
            );

            return {
              userId: candidate.userId,
              facialScore: compatibility.overallScore,
              confidence: compatibility.confidenceScore,
              explanations: compatibility.explanations
            };
          } catch (error) {
            console.error(`Error analyzing facial compatibility for user ${candidate.userId}:`, error);
            return {
              userId: candidate.userId,
              facialScore: 50,
              confidence: 0,
              explanations: ['Facial analysis failed']
            };
          }
        })
      );

      return results;
    } catch (error) {
      console.error('Error in batch facial compatibility analysis:', error);
      return candidates.map(candidate => ({
        userId: candidate.userId,
        facialScore: 50,
        confidence: 0,
        explanations: ['Batch analysis failed']
      }));
    }
  }

  /**
   * Get facial attractiveness insights for profile optimization
   */
  async getProfileOptimizationInsights(
    userId: string,
    profilePictures: string[]
  ): Promise<{
    overallAttractiveness: number;
    bestPhoto: string | null;
    photoAnalysis: Array<{
      url: string;
      attractivenessScore: number;
      strengths: string[];
      improvements: string[];
      confidence: number;
    }>;
    recommendations: string[];
  }> {
    try {
      const photoAnalyses = await Promise.all(
        profilePictures.map(async (url) => {
          const insights = await this.facialEngine.getFacialAttractivenessInsights(url);
          return {
            url,
            attractivenessScore: insights.attractivenessScore,
            strengths: insights.strengths,
            improvements: insights.improvements,
            confidence: insights.confidence
          };
        })
      );

      // Find best photo
      const bestPhoto = photoAnalyses.reduce((best, current) => 
        current.attractivenessScore > best.attractivenessScore ? current : best
      );

      // Calculate overall attractiveness (weighted by confidence)
      const totalWeightedScore = photoAnalyses.reduce((sum, analysis) => 
        sum + (analysis.attractivenessScore * analysis.confidence / 100), 0
      );
      const totalWeight = photoAnalyses.reduce((sum, analysis) => 
        sum + (analysis.confidence / 100), 0
      );
      const overallAttractiveness = totalWeight > 0 ? totalWeightedScore / totalWeight : 50;

      // Generate recommendations
      const recommendations = this.generateProfileOptimizationRecommendations(photoAnalyses);

      return {
        overallAttractiveness: Math.round(overallAttractiveness),
        bestPhoto: bestPhoto.url,
        photoAnalysis: photoAnalyses,
        recommendations
      };
    } catch (error) {
      console.error('Error getting profile optimization insights:', error);
      return {
        overallAttractiveness: 50,
        bestPhoto: null,
        photoAnalysis: [],
        recommendations: ['Profile analysis failed due to technical error']
      };
    }
  }

  // Private helper methods

  private async enhanceScoreWithFacialAnalysis(
    aiScore: AIRecommendationScore,
    currentUser: any,
    candidate: any,
    userFacialFeatures: AdvancedFacialFeatures | null
  ): Promise<EnhancedRecommendationScore> {
    let facialCompatibilityScore = 50;
    let facialHarmonyScore = 50;
    let attractivenessBalanceScore = 50;
    let facialExplanations: string[] = [];
    let verificationStatus: 'verified' | 'unverified' | 'unknown' = 'unknown';
    let verificationBonus = 0;

    try {
      // Check verification status
      verificationStatus = await this.checkUserVerificationStatus(candidate);
      if (verificationStatus === 'verified') {
        verificationBonus = this.config.verificationBonus;
      }

      // Calculate facial compatibility if both users have facial data
      if (userFacialFeatures && candidate.profilePictures && candidate.profilePictures.length > 0) {
        const candidateImageUrl = candidate.profilePictures[0];
        
        const compatibility = await this.facialEngine.calculateAdvancedCompatibility(
          currentUser.profilePictures[0], // Assuming user has profile pictures
          candidateImageUrl
        );

        if (compatibility.confidenceScore >= this.config.minConfidenceThreshold) {
          facialCompatibilityScore = compatibility.overallScore;
          facialHarmonyScore = compatibility.breakdown.facialHarmony;
          attractivenessBalanceScore = compatibility.breakdown.attractivenessBalance;
          facialExplanations = compatibility.explanations;
        } else {
          facialExplanations = ['Low confidence in facial analysis'];
        }
      } else {
        facialExplanations = ['Insufficient facial data for analysis'];
      }

      // Calculate enhanced overall score
      const baseScore = aiScore.score;
      const facialContribution = facialCompatibilityScore * this.config.facialWeight;
      const aiContribution = baseScore * (1 - this.config.facialWeight);
      const enhancedScore = aiContribution + facialContribution + verificationBonus;

      return {
        ...aiScore,
        score: Math.min(100, Math.max(0, Math.round(enhancedScore))),
        facialCompatibilityScore: Math.round(facialCompatibilityScore),
        verificationBonus,
        facialHarmonyScore: Math.round(facialHarmonyScore),
        attractivenessBalanceScore: Math.round(attractivenessBalanceScore),
        facialExplanations,
        verificationStatus,
        reasons: [...aiScore.reasons, ...facialExplanations.slice(0, 2)] // Limit facial explanations
      };
    } catch (error) {
      console.error('Error enhancing score with facial analysis:', error);
      
      // Return enhanced score with default facial values
      return {
        ...aiScore,
        facialCompatibilityScore: 50,
        verificationBonus: 0,
        facialHarmonyScore: 50,
        attractivenessBalanceScore: 50,
        facialExplanations: ['Facial analysis failed'],
        verificationStatus: 'unknown'
      };
    }
  }

  private async getUserFacialFeatures(user: any): Promise<AdvancedFacialFeatures | null> {
    try {
      if (!user.profilePictures || user.profilePictures.length === 0) {
        return null;
      }

      // Use the first profile picture for facial analysis
      const userImageUrl = user.profilePictures[0];
      return await extractAdvancedFacialFeatures(userImageUrl);
    } catch (error) {
      console.error('Error extracting user facial features:', error);
      return null;
    }
  }

  private async checkUserVerificationStatus(user: any): Promise<'verified' | 'unverified' | 'unknown'> {
    try {
      // Check if user has face matching enabled and verified
      if (user.faceMatching === true) {
        // Additional verification logic could be added here
        // For now, we'll consider faceMatching=true as verified
        return 'verified';
      }

      // Check if user has selfie and profile pictures for potential verification
      if (user.selfie && user.profilePictures && user.profilePictures.length > 0) {
        // Could perform verification check here
        return 'unverified'; // Assuming not verified until explicitly checked
      }

      return 'unknown';
    } catch (error) {
      console.error('Error checking user verification status:', error);
      return 'unknown';
    }
  }

  private convertToEnhancedScores(
    aiScores: AIRecommendationScore[],
    fallbackReason: string
  ): EnhancedRecommendationScore[] {
    return aiScores.map(score => ({
      ...score,
      facialCompatibilityScore: 50,
      verificationBonus: 0,
      facialHarmonyScore: 50,
      attractivenessBalanceScore: 50,
      facialExplanations: [fallbackReason],
      verificationStatus: 'unknown' as const
    }));
  }

  private generateProfileOptimizationRecommendations(
    photoAnalyses: Array<{
      url: string;
      attractivenessScore: number;
      strengths: string[];
      improvements: string[];
      confidence: number;
    }>
  ): string[] {
    const recommendations: string[] = [];

    // Find common strengths and improvements
    const allStrengths = photoAnalyses.flatMap(analysis => analysis.strengths);
    const allImprovements = photoAnalyses.flatMap(analysis => analysis.improvements);

    // Count frequency of recommendations
    const strengthCounts: Record<string, number> = {};
    const improvementCounts: Record<string, number> = {};

    allStrengths.forEach(strength => {
      strengthCounts[strength] = (strengthCounts[strength] || 0) + 1;
    });

    allImprovements.forEach(improvement => {
      improvementCounts[improvement] = (improvementCounts[improvement] || 0) + 1;
    });

    // Add most common strengths
    const topStrengths = Object.entries(strengthCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 2)
      .map(([strength]) => `Highlight: ${strength}`);
    
    recommendations.push(...topStrengths);

    // Add most common improvements
    const topImprovements = Object.entries(improvementCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([improvement]) => improvement);
    
    recommendations.push(...topImprovements);

    // Add general recommendations based on analysis
    const avgConfidence = photoAnalyses.reduce((sum, analysis) => 
      sum + analysis.confidence, 0) / photoAnalyses.length;

    if (avgConfidence < 60) {
      recommendations.push('Consider adding clearer, well-lit photos for better analysis');
    }

    const avgAttractiveness = photoAnalyses.reduce((sum, analysis) => 
      sum + analysis.attractivenessScore, 0) / photoAnalyses.length;

    if (avgAttractiveness < 60) {
      recommendations.push('Try different angles and lighting to showcase your best features');
    }

    return recommendations.slice(0, 5); // Limit to top 5 recommendations
  }

  /**
   * Update configuration for facial integration
   */
  updateConfig(newConfig: Partial<FacialIntegrationConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): FacialIntegrationConfig {
    return { ...this.config };
  }

  /**
   * Enable/disable graceful degradation when facial analysis fails
   */
  setFallbackEnabled(enabled: boolean): void {
    this.config.fallbackEnabled = enabled;
  }

  /**
   * Set minimum confidence threshold for facial analysis
   */
  setMinConfidenceThreshold(threshold: number): void {
    this.config.minConfidenceThreshold = Math.max(0, Math.min(100, threshold));
  }

  /**
   * Set facial compatibility weight in overall scoring
   */
  setFacialWeight(weight: number): void {
    this.config.facialWeight = Math.max(0, Math.min(1, weight));
  }

  /**
   * Set verification bonus points
   */
  setVerificationBonus(bonus: number): void {
    this.config.verificationBonus = Math.max(0, Math.min(20, bonus));
  }
}