import mongoose from 'mongoose';
import User from '../../../models/User';
import Match from '../../../models/Match';
import { AIRecommendationEngine, AIRecommendationScore } from './aiRecommendationEngine';

export interface EnhancedRecommendationScore extends AIRecommendationScore {
  collaborativeScore: number;
  contentBasedScore: number;
  hybridScore: number;
  explanations: string[];
}

export class EnhancedRecommendationScoring {
  private aiEngine: AIRecommendationEngine;

  constructor() {
    this.aiEngine = new AIRecommendationEngine();
  }

  /**
   * Enhanced version of calculateAIRecommendationScores with hybrid approach
   */
  async calculateEnhancedAIRecommendationScores(
    currentUser: any, 
    candidates: any[]
  ): Promise<EnhancedRecommendationScore[]> {
    try {
      // Get user's swipe history for pattern analysis
      const swipeHistory = await Match.find({
        userId: new mongoose.Types.ObjectId(currentUser._id)
      })
      .populate('targetUserId')
      .sort({ createdAt: -1 })
      .limit(100);

      // Use AI engine for personalized scoring
      const aiScores = await this.aiEngine.calculatePersonalizedScores(
        currentUser, 
        candidates, 
        swipeHistory
      );

      // Enhance with collaborative and content-based filtering
      const enhancedScores = await Promise.all(
        aiScores.map(async (aiScore) => {
          const candidate = candidates.find(c => c._id.toString() === aiScore.userId);
          if (!candidate) return null;

          // Calculate collaborative filtering score
          const collaborativeScore = await this.calculateCollaborativeFiltering(
            currentUser._id.toString(), 
            candidate._id.toString()
          );

          // Calculate enhanced content-based score
          const contentBasedScore = await this.calculateEnhancedContentBasedFiltering(
            currentUser, 
            candidate
          );

          // Calculate hybrid score combining all approaches
          const hybridScore = this.calculateHybridScore(
            aiScore.score,
            collaborativeScore,
            contentBasedScore
          );

          // Generate detailed explanations
          const explanations = this.generateDetailedExplanations(
            currentUser,
            candidate,
            aiScore,
            collaborativeScore,
            contentBasedScore
          );

          return {
            ...aiScore,
            collaborativeScore: Math.round(collaborativeScore),
            contentBasedScore: Math.round(contentBasedScore),
            hybridScore: Math.round(hybridScore),
            explanations,
            score: Math.round(hybridScore) // Use hybrid score as final score
          };
        })
      );

      return enhancedScores.filter(score => score !== null) as EnhancedRecommendationScore[];
    } catch (error) {
      console.error('Error in enhanced recommendation scoring:', error);
      // Fallback to basic scoring
      return this.fallbackToBasicScoring(currentUser, candidates);
    }
  }

  /**
   * Advanced collaborative filtering based on similar users' preferences
   */
  private async calculateCollaborativeFiltering(
    userId: string, 
    candidateId: string
  ): Promise<number> {
    try {
      // Get current user's liked profiles
      const userLikes = await Match.find({
        userId: new mongoose.Types.ObjectId(userId),
        swipeType: 'like'
      }).distinct('targetUserId');

      if (userLikes.length < 3) {
        return 50; // Insufficient data for collaborative filtering
      }

      // Find users with similar taste (Jaccard similarity)
      const similarUsers = await this.findSimilarUsers(userId, userLikes);

      if (similarUsers.length === 0) {
        return 50; // No similar users found
      }

      // Check how similar users rated this candidate
      const candidateRatings = await this.getCandidateRatingsFromSimilarUsers(
        candidateId, 
        similarUsers
      );

      // Weight ratings by user similarity
      let weightedScore = 0;
      let totalWeight = 0;

      candidateRatings.forEach(rating => {
        const similarity = similarUsers.find(u => u.userId === rating.userId)?.similarity || 0;
        weightedScore += rating.score * similarity;
        totalWeight += similarity;
      });

      return totalWeight > 0 ? (weightedScore / totalWeight) : 50;
    } catch (error) {
      console.error('Error in collaborative filtering:', error);
      return 50;
    }
  }

  /**
   * Enhanced content-based filtering with improved algorithms
   */
  private async calculateEnhancedContentBasedFiltering(
    currentUser: any, 
    candidate: any
  ): Promise<number> {
    let totalScore = 0;
    let weights = 0;

    // 1. Interest-based filtering with TF-IDF-like weighting
    const interestScore = await this.calculateWeightedInterestCompatibility(
      currentUser, 
      candidate
    );
    totalScore += interestScore * 0.25;
    weights += 0.25;

    // 2. Lifestyle compatibility with preference learning
    const lifestyleScore = await this.calculateEnhancedLifestyleCompatibility(
      currentUser, 
      candidate
    );
    totalScore += lifestyleScore * 0.25;
    weights += 0.25;

    // 3. Demographic compatibility
    const demographicScore = this.calculateDemographicCompatibility(
      currentUser, 
      candidate
    );
    totalScore += demographicScore * 0.15;
    weights += 0.15;

    // 4. Activity and engagement compatibility
    const activityScore = this.calculateActivityCompatibility(
      currentUser, 
      candidate
    );
    totalScore += activityScore * 0.15;
    weights += 0.15;

    // 5. Profile quality and completeness
    const qualityScore = this.calculateProfileQualityCompatibility(
      currentUser, 
      candidate
    );
    totalScore += qualityScore * 0.10;
    weights += 0.10;

    // 6. Physical compatibility (if available)
    const physicalScore = this.calculatePhysicalCompatibility(
      currentUser, 
      candidate
    );
    totalScore += physicalScore * 0.10;
    weights += 0.10;

    return weights > 0 ? totalScore / weights : 50;
  }

  /**
   * Calculate hybrid score combining AI, collaborative, and content-based approaches
   */
  private calculateHybridScore(
    aiScore: number,
    collaborativeScore: number,
    contentBasedScore: number
  ): number {
    // Weighted combination of different approaches
    const weights = {
      ai: 0.5,           // AI gets highest weight
      collaborative: 0.3, // Collaborative filtering
      contentBased: 0.2   // Content-based filtering
    };

    return (aiScore * weights.ai) + 
           (collaborativeScore * weights.collaborative) + 
           (contentBasedScore * weights.contentBased);
  }

  /**
   * Find users with similar preferences using Jaccard similarity
   */
  private async findSimilarUsers(
    userId: string, 
    userLikes: mongoose.Types.ObjectId[]
  ): Promise<{ userId: string; similarity: number }[]> {
    try {
      // Find other users who liked at least 2 of the same profiles
      const minCommonLikes = Math.max(2, Math.floor(userLikes.length * 0.2));

      const similarUsersData = await Match.aggregate([
        {
          $match: {
            targetUserId: { $in: userLikes },
            swipeType: 'like',
            userId: { $ne: new mongoose.Types.ObjectId(userId) }
          }
        },
        {
          $group: {
            _id: '$userId',
            commonLikes: { $addToSet: '$targetUserId' },
            totalLikes: { $sum: 1 }
          }
        },
        {
          $match: {
            totalLikes: { $gte: minCommonLikes }
          }
        },
        {
          $limit: 50 // Limit to top 50 similar users for performance
        }
      ]);

      // Calculate Jaccard similarity for each user
      const similarUsers = await Promise.all(
        similarUsersData.map(async (userData) => {
          const otherUserLikes = await Match.find({
            userId: userData._id,
            swipeType: 'like'
          }).distinct('targetUserId');

          const intersection = userLikes.filter(like => 
            otherUserLikes.some(otherLike => otherLike.toString() === like.toString())
          ).length;

          const union = new Set([
            ...userLikes.map(id => id.toString()),
            ...otherUserLikes.map(id => id.toString())
          ]).size;

          const similarity = union > 0 ? intersection / union : 0;

          return {
            userId: userData._id.toString(),
            similarity
          };
        })
      );

      return similarUsers
        .filter(user => user.similarity > 0.1) // Minimum similarity threshold
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 20); // Top 20 most similar users
    } catch (error) {
      console.error('Error finding similar users:', error);
      return [];
    }
  }

  /**
   * Get candidate ratings from similar users
   */
  private async getCandidateRatingsFromSimilarUsers(
    candidateId: string,
    similarUsers: { userId: string; similarity: number }[]
  ): Promise<{ userId: string; score: number }[]> {
    const ratings: { userId: string; score: number }[] = [];

    for (const similarUser of similarUsers) {
      // Check if similar user liked or passed on this candidate
      const swipe = await Match.findOne({
        userId: new mongoose.Types.ObjectId(similarUser.userId),
        targetUserId: new mongoose.Types.ObjectId(candidateId)
      });

      if (swipe) {
        const score = swipe.swipeType === 'like' ? 100 : 0;
        ratings.push({
          userId: similarUser.userId,
          score
        });
      }
    }

    return ratings;
  }

  /**
   * Calculate weighted interest compatibility using frequency analysis
   */
  private async calculateWeightedInterestCompatibility(
    currentUser: any, 
    candidate: any
  ): Promise<number> {
    if (!currentUser.interests?.length || !candidate.interests?.length) {
      return 50;
    }

    // Get interest frequency across all users for weighting
    const interestFrequencies = await this.getInterestFrequencies();

    let weightedScore = 0;
    let totalWeight = 0;

    currentUser.interests.forEach((interest: string) => {
      if (candidate.interests.includes(interest)) {
        // Rare interests get higher weight (inverse frequency weighting)
        const frequency = interestFrequencies[interest] || 1;
        const weight = 1 / Math.log(frequency + 1); // Logarithmic inverse weighting
        
        weightedScore += weight * 100;
        totalWeight += weight;
      }
    });

    return totalWeight > 0 ? Math.min(100, weightedScore / totalWeight) : 0;
  }

  /**
   * Get interest frequencies across all users for weighting
   */
  private async getInterestFrequencies(): Promise<Record<string, number>> {
    try {
      const frequencies = await User.aggregate([
        { $unwind: '$interests' },
        { $group: { _id: '$interests', count: { $sum: 1 } } }
      ]);

      const result: Record<string, number> = {};
      frequencies.forEach(freq => {
        result[freq._id] = freq.count;
      });

      return result;
    } catch (error) {
      console.error('Error getting interest frequencies:', error);
      return {};
    }
  }

  /**
   * Enhanced lifestyle compatibility with learned preferences
   */
  private async calculateEnhancedLifestyleCompatibility(
    currentUser: any, 
    candidate: any
  ): Promise<number> {
    const lifestyleFields = [
      { field: 'exercise', weight: 0.2 },
      { field: 'drinking', weight: 0.2 },
      { field: 'smoking', weight: 0.2 },
      { field: 'lookingFor', weight: 0.25 },
      { field: 'kids', weight: 0.1 },
      { field: 'religion', weight: 0.05 }
    ];

    let totalScore = 0;
    let totalWeight = 0;

    lifestyleFields.forEach(({ field, weight }) => {
      if (currentUser[field] && candidate[field]) {
        const isMatch = Array.isArray(currentUser[field]) ?
          currentUser[field].some((value: string) => 
            Array.isArray(candidate[field]) ? 
              candidate[field].includes(value) : 
              candidate[field] === value
          ) :
          Array.isArray(candidate[field]) ?
            candidate[field].includes(currentUser[field]) :
            currentUser[field] === candidate[field];

        if (isMatch) {
          totalScore += 100 * weight;
        }
        totalWeight += weight;
      }
    });

    return totalWeight > 0 ? totalScore / totalWeight : 50;
  }

  /**
   * Calculate demographic compatibility (age, location, etc.)
   */
  private calculateDemographicCompatibility(currentUser: any, candidate: any): number {
    let score = 0;
    let factors = 0;

    // Age compatibility
    const userAge = this.calculateAge(currentUser.dateOfBirth);
    const candidateAge = this.calculateAge(candidate.dateOfBirth);
    
    if (userAge > 0 && candidateAge > 0) {
      const ageDiff = Math.abs(userAge - candidateAge);
      const ageScore = Math.max(0, 100 - (ageDiff * 5)); // 5 points penalty per year difference
      score += ageScore;
      factors++;
    }

    // Location compatibility (if available)
    if (currentUser.location?.coordinates && candidate.location?.coordinates) {
      // Simple distance-based compatibility (can be enhanced)
      const distance = this.calculateDistance(
        currentUser.location.coordinates,
        candidate.location.coordinates
      );
      
      const locationScore = distance < 50 ? 100 : Math.max(0, 100 - distance);
      score += locationScore;
      factors++;
    }

    return factors > 0 ? score / factors : 50;
  }

  /**
   * Calculate activity and engagement compatibility
   */
  private calculateActivityCompatibility(currentUser: any, candidate: any): number {
    let score = 0;
    let factors = 0;

    // Last active compatibility
    if (currentUser.lastActive && candidate.lastActive) {
      const userActivityScore = this.calculateActivityScore(currentUser);
      const candidateActivityScore = this.calculateActivityScore(candidate);
      
      const activityDiff = Math.abs(userActivityScore - candidateActivityScore);
      const activityCompatibility = Math.max(0, 100 - activityDiff);
      
      score += activityCompatibility;
      factors++;
    }

    // Online status bonus
    if (currentUser.isOnline && candidate.isOnline) {
      score += 100;
      factors++;
    } else if (currentUser.isOnline || candidate.isOnline) {
      score += 50;
      factors++;
    }

    return factors > 0 ? score / factors : 50;
  }

  /**
   * Calculate profile quality compatibility
   */
  private calculateProfileQualityCompatibility(currentUser: any, candidate: any): number {
    const userCompleteness = this.calculateProfileCompleteness(currentUser);
    const candidateCompleteness = this.calculateProfileCompleteness(candidate);
    
    // Prefer similar profile quality levels
    const qualityDiff = Math.abs(userCompleteness - candidateCompleteness);
    const qualityCompatibility = Math.max(0, 100 - qualityDiff);
    
    // Bonus for high-quality profiles
    const qualityBonus = Math.min(candidateCompleteness, 20);
    
    return Math.min(100, qualityCompatibility + qualityBonus);
  }

  /**
   * Calculate physical compatibility based on available data
   */
  private calculatePhysicalCompatibility(currentUser: any, candidate: any): number {
    let score = 0;
    let factors = 0;

    // Face matching compatibility
    if (currentUser.faceMatching && candidate.faceMatching) {
      score += 100;
      factors++;
    } else if (currentUser.faceMatching || candidate.faceMatching) {
      score += 50;
      factors++;
    }

    // Facial features compatibility (if available)
    if (currentUser.avgLandmarkFeatures && candidate.avgLandmarkFeatures) {
      const facialScore = this.calculateFacialCompatibility(
        currentUser.avgLandmarkFeatures,
        candidate.avgLandmarkFeatures
      );
      score += facialScore;
      factors++;
    }

    return factors > 0 ? score / factors : 50;
  }

  /**
   * Generate detailed explanations for the recommendation
   */
  private generateDetailedExplanations(
    currentUser: any,
    candidate: any,
    aiScore: AIRecommendationScore,
    collaborativeScore: number,
    contentBasedScore: number
  ): string[] {
    const explanations: string[] = [];

    // Add AI-generated reasons
    explanations.push(...aiScore.reasons);

    // Add collaborative filtering insights
    if (collaborativeScore > 70) {
      explanations.push('Users with similar taste liked this profile');
    }

    // Add content-based insights
    if (contentBasedScore > 70) {
      explanations.push('Strong compatibility across multiple factors');
    }

    // Add specific compatibility insights
    if (currentUser.interests && candidate.interests) {
      const commonInterests = currentUser.interests.filter((interest: string) =>
        candidate.interests.includes(interest)
      );
      
      if (commonInterests.length > 0) {
        explanations.push(`${commonInterests.length} shared interests`);
      }
    }

    // Add lifestyle insights
    const lifestyleMatches = this.getLifestyleMatches(currentUser, candidate);
    if (lifestyleMatches.length > 0) {
      explanations.push(`Compatible: ${lifestyleMatches.join(', ')}`);
    }

    // Remove duplicates and limit to top explanations
    return [...new Set(explanations)].slice(0, 5);
  }

  /**
   * Get lifestyle matches for explanations
   */
  private getLifestyleMatches(currentUser: any, candidate: any): string[] {
    const matches: string[] = [];
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'lookingFor'];

    lifestyleFields.forEach(field => {
      if (currentUser[field] && candidate[field] && currentUser[field] === candidate[field]) {
        matches.push(field);
      }
    });

    return matches;
  }

  // Helper methods
  private calculateAge(dateOfBirth: Date): number {
    if (!dateOfBirth) return 0;
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }

  private calculateDistance(coords1: number[], coords2: number[]): number {
    // Simple Haversine distance calculation
    const R = 6371; // Earth's radius in km
    const dLat = this.toRad(coords2[1] - coords1[1]);
    const dLon = this.toRad(coords2[0] - coords1[0]);
    const lat1 = this.toRad(coords1[1]);
    const lat2 = this.toRad(coords2[1]);

    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.sin(dLon/2) * Math.sin(dLon/2) * Math.cos(lat1) * Math.cos(lat2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    
    return R * c;
  }

  private toRad(value: number): number {
    return value * Math.PI / 180;
  }

  private calculateActivityScore(user: any): number {
    if (!user.lastActive) return 0;

    const now = new Date();
    const lastActive = new Date(user.lastActive);
    const hoursSinceActive = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);

    if (hoursSinceActive < 1) return 100;
    if (hoursSinceActive < 24) return 80;
    if (hoursSinceActive < 72) return 60;
    if (hoursSinceActive < 168) return 40;
    return 20;
  }

  private calculateProfileCompleteness(user: any): number {
    const fields = ['name', 'bio', 'interests', 'profilePictures', 'hometown', 'job', 'education'];
    let completedFields = 0;

    fields.forEach(field => {
      if (user[field]) {
        if (Array.isArray(user[field]) && user[field].length > 0) {
          completedFields++;
        } else if (typeof user[field] === 'string' && user[field].trim().length > 0) {
          completedFields++;
        }
      }
    });

    return (completedFields / fields.length) * 100;
  }

  private calculateFacialCompatibility(userFeatures: any, candidateFeatures: any): number {
    const features = ['faceShape', 'eyeColor', 'noseLengthType', 'mouthWidthType'];
    let compatibleFeatures = 0;
    let totalFeatures = 0;

    features.forEach(feature => {
      if (userFeatures[feature] && candidateFeatures[feature]) {
        totalFeatures++;
        if (userFeatures[feature] === candidateFeatures[feature]) {
          compatibleFeatures++;
        }
      }
    });

    return totalFeatures > 0 ? (compatibleFeatures / totalFeatures) * 100 : 50;
  }

  /**
   * Fallback to basic scoring when enhanced scoring fails
   */
  private async fallbackToBasicScoring(
    currentUser: any, 
    candidates: any[]
  ): Promise<EnhancedRecommendationScore[]> {
    return candidates.map(candidate => {
      const basicScore = this.calculateBasicCompatibility(currentUser, candidate);
      
      return {
        userId: candidate._id.toString(),
        score: Math.round(basicScore),
        reasons: ['Basic compatibility match'],
        personalizedScore: Math.round(basicScore),
        historicalPatternScore: 0,
        facialCompatibilityScore: 0,
        behavioralCompatibilityScore: 0,
        collaborativeScore: 50,
        contentBasedScore: Math.round(basicScore),
        hybridScore: Math.round(basicScore),
        explanations: ['Profile compatibility']
      };
    });
  }

  private calculateBasicCompatibility(currentUser: any, candidate: any): number {
    let score = 0;
    let factors = 0;

    // Interest compatibility
    if (currentUser.interests && candidate.interests) {
      const commonInterests = currentUser.interests.filter((interest: string) =>
        candidate.interests.includes(interest)
      );
      const interestScore = (commonInterests.length / Math.min(currentUser.interests.length, candidate.interests.length)) * 100;
      score += interestScore;
      factors++;
    }

    // Lifestyle compatibility
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'lookingFor'];
    let lifestyleScore = 0;
    let lifestyleFactors = 0;

    lifestyleFields.forEach(field => {
      if (currentUser[field] && candidate[field]) {
        lifestyleFactors++;
        if (currentUser[field] === candidate[field]) {
          lifestyleScore += 100;
        }
      }
    });

    if (lifestyleFactors > 0) {
      score += lifestyleScore / lifestyleFactors;
      factors++;
    }

    return factors > 0 ? score / factors : 50;
  }
}