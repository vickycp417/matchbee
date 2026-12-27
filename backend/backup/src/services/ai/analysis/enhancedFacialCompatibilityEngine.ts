import { 
  AdvancedFacialFeatures, 
  FacialCompatibilityResult,
  extractAdvancedFacialFeatures,
  calculateEnhancedFacialCompatibility 
} from './advancedFaceAnalysisService';

export interface FacialVerificationResult {
  isVerified: boolean;
  verificationScore: number;
  confidenceLevel: 'high' | 'medium' | 'low';
  verificationDetails: {
    faceDetected: boolean;
    landmarkQuality: number;
    imageClarity: number;
    consistencyScore: number;
  };
  recommendations: string[];
}

export interface EnhancedCompatibilityScore {
  overallScore: number;
  breakdown: {
    directSimilarity: number;
    complementaryHarmony: number;
    attractivenessBalance: number;
    symmetryCompatibility: number;
    facialHarmony: number;
    goldenRatioAlignment: number;
  };
  confidenceScore: number;
  explanations: string[];
  recommendations: string[];
}

export class EnhancedFacialCompatibilityEngine {
  
  /**
   * Enhanced facial compatibility calculation with confidence scoring
   */
  async calculateAdvancedCompatibility(
    userImageUrl: string,
    candidateImageUrl: string
  ): Promise<EnhancedCompatibilityScore> {
    try {
      // Extract advanced features for both users
      const userFeatures = await extractAdvancedFacialFeatures(userImageUrl);
      const candidateFeatures = await extractAdvancedFacialFeatures(candidateImageUrl);

      if (!userFeatures || !candidateFeatures) {
        return this.getDefaultCompatibilityScore('Insufficient facial data for analysis');
      }

      // Calculate enhanced compatibility
      const compatibilityResult = await calculateEnhancedFacialCompatibility(
        userFeatures, 
        candidateFeatures
      );

      // Calculate detailed breakdown
      const breakdown = this.calculateDetailedBreakdown(userFeatures, candidateFeatures);
      
      // Generate recommendations
      const recommendations = this.generateCompatibilityRecommendations(
        userFeatures, 
        candidateFeatures, 
        compatibilityResult
      );

      return {
        overallScore: compatibilityResult.compatibilityScore,
        breakdown,
        confidenceScore: compatibilityResult.confidenceScore,
        explanations: compatibilityResult.explanation,
        recommendations
      };
    } catch (error) {
      console.error('Error calculating advanced facial compatibility:', error);
      return this.getDefaultCompatibilityScore('Error in compatibility analysis');
    }
  }

  /**
   * Enhanced facial verification system with multiple validation layers
   */
  async performEnhancedFacialVerification(
    selfieUrl: string,
    profileImageUrls: string[]
  ): Promise<FacialVerificationResult> {
    try {
      // Extract features from selfie
      const selfieFeatures = await extractAdvancedFacialFeatures(selfieUrl);
      
      if (!selfieFeatures) {
        return {
          isVerified: false,
          verificationScore: 0,
          confidenceLevel: 'low',
          verificationDetails: {
            faceDetected: false,
            landmarkQuality: 0,
            imageClarity: 0,
            consistencyScore: 0
          },
          recommendations: ['Please ensure your selfie clearly shows your face']
        };
      }

      // Analyze each profile image
      const profileAnalyses = await Promise.all(
        profileImageUrls.map(async (url) => {
          const features = await extractAdvancedFacialFeatures(url);
          if (!features) return null;
          
          return {
            url,
            features,
            similarity: this.calculateFeatureSimilarity(selfieFeatures, features)
          };
        })
      );

      const validAnalyses = profileAnalyses.filter(analysis => analysis !== null);
      
      if (validAnalyses.length === 0) {
        return {
          isVerified: false,
          verificationScore: 0,
          confidenceLevel: 'low',
          verificationDetails: {
            faceDetected: true,
            landmarkQuality: selfieFeatures.confidence.symmetry,
            imageClarity: selfieFeatures.confidence.skinQuality,
            consistencyScore: 0
          },
          recommendations: ['Profile images need clearer face visibility for verification']
        };
      }

      // Calculate verification metrics
      const similarities = validAnalyses.map(analysis => analysis!.similarity);
      const avgSimilarity = similarities.reduce((sum, sim) => sum + sim, 0) / similarities.length;
      const consistencyScore = this.calculateConsistencyScore(similarities);
      
      // Determine verification result
      const verificationThreshold = 70;
      const consistencyThreshold = 60;
      
      const isVerified = avgSimilarity >= verificationThreshold && 
                        consistencyScore >= consistencyThreshold;
      
      const verificationScore = (avgSimilarity * 0.7) + (consistencyScore * 0.3);
      
      const confidenceLevel = this.determineConfidenceLevel(
        verificationScore,
        selfieFeatures.confidence.attractiveness,
        validAnalyses.length
      );

      const recommendations = this.generateVerificationRecommendations(
        isVerified,
        avgSimilarity,
        consistencyScore,
        validAnalyses.length
      );

      return {
        isVerified,
        verificationScore: Math.round(verificationScore),
        confidenceLevel,
        verificationDetails: {
          faceDetected: true,
          landmarkQuality: Math.round(selfieFeatures.confidence.symmetry),
          imageClarity: Math.round(selfieFeatures.confidence.skinQuality),
          consistencyScore: Math.round(consistencyScore)
        },
        recommendations
      };
    } catch (error) {
      console.error('Error in enhanced facial verification:', error);
      return {
        isVerified: false,
        verificationScore: 0,
        confidenceLevel: 'low',
        verificationDetails: {
          faceDetected: false,
          landmarkQuality: 0,
          imageClarity: 0,
          consistencyScore: 0
        },
        recommendations: ['Verification failed due to technical error. Please try again.']
      };
    }
  }

  /**
   * Batch compatibility analysis for multiple candidates
   */
  async calculateBatchCompatibility(
    userImageUrl: string,
    candidateImageUrls: string[]
  ): Promise<Array<{ url: string; compatibility: EnhancedCompatibilityScore }>> {
    const userFeatures = await extractAdvancedFacialFeatures(userImageUrl);
    
    if (!userFeatures) {
      return candidateImageUrls.map(url => ({
        url,
        compatibility: this.getDefaultCompatibilityScore('User facial data unavailable')
      }));
    }

    const results = await Promise.all(
      candidateImageUrls.map(async (url) => {
        const candidateFeatures = await extractAdvancedFacialFeatures(url);
        
        if (!candidateFeatures) {
          return {
            url,
            compatibility: this.getDefaultCompatibilityScore('Candidate facial data unavailable')
          };
        }

        const compatibilityResult = await calculateEnhancedFacialCompatibility(
          userFeatures, 
          candidateFeatures
        );

        const breakdown = this.calculateDetailedBreakdown(userFeatures, candidateFeatures);
        const recommendations = this.generateCompatibilityRecommendations(
          userFeatures, 
          candidateFeatures, 
          compatibilityResult
        );

        return {
          url,
          compatibility: {
            overallScore: compatibilityResult.compatibilityScore,
            breakdown,
            confidenceScore: compatibilityResult.confidenceScore,
            explanations: compatibilityResult.explanation,
            recommendations
          }
        };
      })
    );

    return results;
  }

  /**
   * Get facial attractiveness insights for profile optimization
   */
  async getFacialAttractivenessInsights(imageUrl: string): Promise<{
    attractivenessScore: number;
    strengths: string[];
    improvements: string[];
    confidence: number;
  }> {
    try {
      const features = await extractAdvancedFacialFeatures(imageUrl);
      
      if (!features) {
        return {
          attractivenessScore: 50,
          strengths: [],
          improvements: ['Image quality too low for analysis'],
          confidence: 0
        };
      }

      const strengths: string[] = [];
      const improvements: string[] = [];

      // Analyze strengths
      if (features.symmetryScore > 80) {
        strengths.push('Excellent facial symmetry');
      }
      if (features.facialHarmonyScore > 75) {
        strengths.push('Well-balanced facial proportions');
      }
      if (features.goldenRatioScore > 70) {
        strengths.push('Features align with golden ratio');
      }
      if (features.skinQualityScore > 70) {
        strengths.push('Good skin quality visible');
      }

      // Suggest improvements
      if (features.symmetryScore < 60) {
        improvements.push('Consider angles that highlight facial symmetry');
      }
      if (features.skinQualityScore < 50) {
        improvements.push('Better lighting could improve image quality');
      }
      if (features.confidence.attractiveness < 60) {
        improvements.push('Try different angles or lighting for clearer features');
      }

      return {
        attractivenessScore: features.attractivenessScore,
        strengths,
        improvements,
        confidence: features.confidence.attractiveness
      };
    } catch (error) {
      console.error('Error getting attractiveness insights:', error);
      return {
        attractivenessScore: 50,
        strengths: [],
        improvements: ['Analysis failed due to technical error'],
        confidence: 0
      };
    }
  }

  // Private helper methods

  private calculateDetailedBreakdown(
    userFeatures: AdvancedFacialFeatures,
    candidateFeatures: AdvancedFacialFeatures
  ): EnhancedCompatibilityScore['breakdown'] {
    // Direct similarity (same features)
    const directSimilarity = this.calculateDirectSimilarity(userFeatures, candidateFeatures);
    
    // Complementary harmony (opposite features that work well together)
    const complementaryHarmony = this.calculateComplementaryHarmony(userFeatures, candidateFeatures);
    
    // Attractiveness balance
    const attractivenessBalance = this.calculateAttractivenessBalance(
      userFeatures.attractivenessScore,
      candidateFeatures.attractivenessScore
    );
    
    // Symmetry compatibility
    const symmetryCompatibility = this.calculateSymmetryCompatibility(
      userFeatures.symmetryScore,
      candidateFeatures.symmetryScore
    );
    
    // Facial harmony compatibility
    const facialHarmony = this.calculateHarmonyCompatibility(
      userFeatures.facialHarmonyScore,
      candidateFeatures.facialHarmonyScore
    );
    
    // Golden ratio alignment
    const goldenRatioAlignment = this.calculateGoldenRatioCompatibility(
      userFeatures.goldenRatioScore,
      candidateFeatures.goldenRatioScore
    );

    return {
      directSimilarity: Math.round(directSimilarity),
      complementaryHarmony: Math.round(complementaryHarmony),
      attractivenessBalance: Math.round(attractivenessBalance),
      symmetryCompatibility: Math.round(symmetryCompatibility),
      facialHarmony: Math.round(facialHarmony),
      goldenRatioAlignment: Math.round(goldenRatioAlignment)
    };
  }

  private calculateFeatureSimilarity(
    features1: AdvancedFacialFeatures,
    features2: AdvancedFacialFeatures
  ): number {
    let similarityScores: number[] = [];

    // Basic feature matching
    const basicFeatures = ['faceShape', 'eyeColor', 'noseLengthType', 'mouthWidthType'];
    basicFeatures.forEach(feature => {
      const match = features1[feature as keyof AdvancedFacialFeatures] === 
                   features2[feature as keyof AdvancedFacialFeatures];
      similarityScores.push(match ? 100 : 0);
    });

    // Numerical feature similarity
    const symmetryDiff = Math.abs(features1.symmetryScore - features2.symmetryScore);
    const attractivenessDiff = Math.abs(features1.attractivenessScore - features2.attractivenessScore);
    const harmonyDiff = Math.abs(features1.facialHarmonyScore - features2.facialHarmonyScore);

    similarityScores.push(
      Math.max(0, 100 - symmetryDiff),
      Math.max(0, 100 - attractivenessDiff),
      Math.max(0, 100 - harmonyDiff)
    );

    return similarityScores.reduce((sum, score) => sum + score, 0) / similarityScores.length;
  }

  private calculateConsistencyScore(similarities: number[]): number {
    if (similarities.length < 2) return similarities[0] || 0;

    const mean = similarities.reduce((sum, sim) => sum + sim, 0) / similarities.length;
    const variance = similarities.reduce((sum, sim) => sum + Math.pow(sim - mean, 2), 0) / similarities.length;
    const standardDeviation = Math.sqrt(variance);

    // Lower standard deviation = higher consistency
    const consistencyScore = Math.max(0, 100 - (standardDeviation * 2));
    return consistencyScore;
  }

  private determineConfidenceLevel(
    verificationScore: number,
    imageQuality: number,
    imageCount: number
  ): 'high' | 'medium' | 'low' {
    const qualityFactor = imageQuality / 100;
    const countFactor = Math.min(1, imageCount / 3); // Ideal is 3+ images
    const overallConfidence = (verificationScore / 100) * qualityFactor * countFactor;

    if (overallConfidence > 0.8) return 'high';
    if (overallConfidence > 0.5) return 'medium';
    return 'low';
  }

  private generateCompatibilityRecommendations(
    userFeatures: AdvancedFacialFeatures,
    candidateFeatures: AdvancedFacialFeatures,
    compatibilityResult: FacialCompatibilityResult
  ): string[] {
    const recommendations: string[] = [];

    if (compatibilityResult.compatibilityScore > 80) {
      recommendations.push('Excellent facial compatibility - strong visual harmony');
    } else if (compatibilityResult.compatibilityScore > 60) {
      recommendations.push('Good facial compatibility with complementary features');
    } else {
      recommendations.push('Moderate compatibility - focus on other connection factors');
    }

    if (compatibilityResult.harmonyScore > 75) {
      recommendations.push('Facial features create pleasing visual balance together');
    }

    if (compatibilityResult.attractivenessBalance > 80) {
      recommendations.push('Well-matched attractiveness levels');
    }

    if (compatibilityResult.confidenceScore < 60) {
      recommendations.push('Analysis confidence is moderate - consider additional photos');
    }

    return recommendations;
  }

  private generateVerificationRecommendations(
    isVerified: boolean,
    similarity: number,
    consistency: number,
    imageCount: number
  ): string[] {
    const recommendations: string[] = [];

    if (isVerified) {
      recommendations.push('Face verification successful - profile appears authentic');
      if (consistency > 80) {
        recommendations.push('Excellent consistency across profile images');
      }
    } else {
      if (similarity < 70) {
        recommendations.push('Selfie and profile images show significant differences');
        recommendations.push('Ensure all photos are recent and clearly show your face');
      }
      if (consistency < 60) {
        recommendations.push('Profile images show inconsistent facial features');
        recommendations.push('Use photos taken in similar lighting and angles');
      }
      if (imageCount < 3) {
        recommendations.push('Add more clear face photos for better verification');
      }
    }

    return recommendations;
  }

  private calculateDirectSimilarity(
    user: AdvancedFacialFeatures,
    candidate: AdvancedFacialFeatures
  ): number {
    let matchCount = 0;
    let totalFeatures = 0;

    const features = ['faceShape', 'eyeColor', 'noseLengthType', 'mouthWidthType'];
    features.forEach(feature => {
      totalFeatures++;
      if (user[feature as keyof AdvancedFacialFeatures] === candidate[feature as keyof AdvancedFacialFeatures]) {
        matchCount++;
      }
    });

    return totalFeatures > 0 ? (matchCount / totalFeatures) * 100 : 0;
  }

  private calculateComplementaryHarmony(
    user: AdvancedFacialFeatures,
    candidate: AdvancedFacialFeatures
  ): number {
    // Define complementary pairs that work well together
    const complementaryPairs: Record<string, string[]> = {
      faceShape: ['Round-Oval', 'Square-Round', 'Heart-Oval'],
      noseLengthType: ['Long-Short', 'Short-Average'],
      mouthWidthType: ['Wide-Narrow', 'Narrow-Average']
    };

    let harmonyScore = 0;
    let pairCount = 0;

    Object.entries(complementaryPairs).forEach(([feature, pairs]) => {
      const userValue = user[feature as keyof AdvancedFacialFeatures] as string;
      const candidateValue = candidate[feature as keyof AdvancedFacialFeatures] as string;
      
      const pairKey = `${userValue}-${candidateValue}`;
      const reversePairKey = `${candidateValue}-${userValue}`;
      
      if (pairs.includes(pairKey) || pairs.includes(reversePairKey)) {
        harmonyScore += 100;
      } else {
        harmonyScore += 50; // Neutral score for non-complementary pairs
      }
      pairCount++;
    });

    return pairCount > 0 ? harmonyScore / pairCount : 50;
  }

  private calculateAttractivenessBalance(userScore: number, candidateScore: number): number {
    const difference = Math.abs(userScore - candidateScore);
    return Math.max(0, 100 - (difference * 1.5));
  }

  private calculateSymmetryCompatibility(userSymmetry: number, candidateSymmetry: number): number {
    const difference = Math.abs(userSymmetry - candidateSymmetry);
    return Math.max(0, 100 - difference);
  }

  private calculateHarmonyCompatibility(userHarmony: number, candidateHarmony: number): number {
    const difference = Math.abs(userHarmony - candidateHarmony);
    return Math.max(0, 100 - (difference * 0.8));
  }

  private calculateGoldenRatioCompatibility(userRatio: number, candidateRatio: number): number {
    const difference = Math.abs(userRatio - candidateRatio);
    return Math.max(0, 100 - (difference * 1.2));
  }

  private getDefaultCompatibilityScore(reason: string): EnhancedCompatibilityScore {
    return {
      overallScore: 50,
      breakdown: {
        directSimilarity: 50,
        complementaryHarmony: 50,
        attractivenessBalance: 50,
        symmetryCompatibility: 50,
        facialHarmony: 50,
        goldenRatioAlignment: 50
      },
      confidenceScore: 30,
      explanations: [reason],
      recommendations: ['Facial analysis unavailable - focus on other compatibility factors']
    };
  }
}