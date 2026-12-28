import mongoose from 'mongoose';
import Logger from '../../utils/logger';
import Match from '../../models/Match';
import UserPreferenceProfile from '../../models/UserPreferenceProfile';

const logger = new Logger('RecommendationEngine');

/**
 * Recommendation score interface
 */
export interface RecommendationScore {
  userId: string;
  score: number;
  reasons: string[];
  personalizedScore: number;
  historicalPatternScore: number;
  facialCompatibilityScore: number;
  behavioralCompatibilityScore: number;
}

/**
 * User preferences interface
 */
export interface UserPreferences {
  preferredAgeRange: { min: number; max: number; confidence: number };
  preferredInterests: { interest: string; weight: number }[];
  preferredLifestyle: { trait: string; preference: string; weight: number }[];
  preferredPhysicalTraits: { trait: string; preference: any; weight: number }[];
}

/**
 * Swipe feedback interface
 */
export interface SwipeFeedback {
  matchId: string;
  swipeType: 'like' | 'pass';
  viewDuration: number;
  chatEngagement?: number;
  matchSuccess?: boolean;
}

/**
 * Recommendation Engine
 * Handles scoring algorithms and mode-specific adjustments
 */
export class RecommendationEngine {
  /**
   * Calculate personalized scores for candidates using ML algorithms
   */
  async calculatePersonalizedScores(
    currentUser: any,
    candidates: any[],
    swipeHistory: any[],
    mode = 'swipeSizzle'
  ): Promise<RecommendationScore[]> {
    try {
      logger.info(`[AI Service] Calculating personalized scores for ${candidates.length} candidates`);

      // Get user preference profile for personalization
      const userPreferences = await this.analyzeUserPreferences(currentUser._id.toString());
      const collaborativeScores = await this.calculateCollaborativeFilteringScores(
        currentUser._id.toString(),
        candidates.map((candidate) => candidate._id.toString()),
      );

      return Promise.all(
        candidates.map(async (candidate) => {
          let personalizedScore = 0;
          let historicalPatternScore = 0;
          let facialCompatibilityScore = 0;
          let behavioralCompatibilityScore = 0;
          const reasons: string[] = [];

          // 1. Historical Pattern Analysis (30% weight)
          if (swipeHistory.length >= 5) {
            historicalPatternScore = await this.calculateHistoricalPatternScore(
              currentUser,
              candidate,
              swipeHistory
            );
            personalizedScore += historicalPatternScore * 0.3;

            if (historicalPatternScore > 70) {
              reasons.push('Matches your historical preferences');
            }
          }

          // 2. Collaborative Filtering (25% weight)
          const collaborativeScore = collaborativeScores.get(candidate._id.toString()) ?? 50;
          personalizedScore += collaborativeScore * 0.25;

          if (collaborativeScore > 60) {
            reasons.push('Similar users liked this profile');
          }

          // 3. Enhanced Content-Based Filtering (25% weight)
          const contentScore = this.calculateEnhancedContentScore(
            currentUser,
            candidate,
            userPreferences
          );
          personalizedScore += contentScore * 0.25;

          const sharedInterests = this.getSharedInterests(currentUser, candidate);
          if (sharedInterests.length > 0) {
            reasons.push(`You both enjoy ${sharedInterests.slice(0, 2).join(' and ')}`);
          }

          if (contentScore > 70) {
            reasons.push('Strong profile compatibility');
          }

          // 4. Facial Compatibility (10% weight)
          if (currentUser.avgLandmarkFeatures && candidate.avgLandmarkFeatures) {
            facialCompatibilityScore = this.calculateAdvancedFacialCompatibility(
              currentUser.avgLandmarkFeatures,
              candidate.avgLandmarkFeatures
            );
            personalizedScore += facialCompatibilityScore * 0.1;

            if (facialCompatibilityScore > 75) {
              reasons.push('High facial compatibility');
            }
          }

          // 5. Behavioral Compatibility (10% weight)
          behavioralCompatibilityScore = await this.calculateBehavioralCompatibility(
            currentUser,
            candidate
          );
          personalizedScore += behavioralCompatibilityScore * 0.1;

          if (behavioralCompatibilityScore > 70) {
            reasons.push('Compatible activity patterns');
          }

          // Apply mode-specific adjustments
          const modeAdjustment = this.applyModeSpecificAdjustments(
            personalizedScore,
            currentUser,
            candidate,
            mode
          );
          personalizedScore += modeAdjustment;

          return {
            userId: candidate._id.toString(),
            score: Math.min(100, Math.max(0, Math.round(personalizedScore))),
            reasons,
            personalizedScore: Math.round(personalizedScore),
            historicalPatternScore: Math.round(historicalPatternScore),
            facialCompatibilityScore: Math.round(facialCompatibilityScore),
            behavioralCompatibilityScore: Math.round(behavioralCompatibilityScore)
          };
        })
      );
    } catch (error) {
      logger.error('[AI Service] Error calculating personalized scores:', error);
      // Fallback to basic scoring
      return this.fallbackToBasicScoring(currentUser, candidates);
    }
  }

  /**
   * Analyze user preferences for pattern recognition
   */
  async analyzeUserPreferences(userId: string): Promise<UserPreferences | null> {
    try {
      // Get user's swipe history for analysis
      const swipeHistory = await Match.find({
        userId: new mongoose.Types.ObjectId(userId)
      })
        .populate('targetUserId')
        .sort({ createdAt: -1 })
        .limit(100);

      if (swipeHistory.length < 10) {
        return null; // Insufficient data for analysis
      }

      const likedProfiles = swipeHistory
        .filter((swipe) => swipe.swipeType === 'like')
        .map((swipe) => swipe.targetUserId as any);

      const passedProfiles = swipeHistory
        .filter((swipe) => swipe.swipeType === 'pass')
        .map((swipe) => swipe.targetUserId as any);

      // Analyze age preferences
      const preferredAgeRange = this.analyzeAgePreferences(likedProfiles);

      // Analyze interest preferences
      const preferredInterests = this.analyzeInterestPreferences(likedProfiles, passedProfiles);

      // Analyze lifestyle preferences
      const preferredLifestyle = this.analyzeLifestylePreferences(likedProfiles, passedProfiles);

      return {
        preferredAgeRange,
        preferredInterests,
        preferredLifestyle,
        preferredPhysicalTraits: []
      };
    } catch (error) {
      logger.error('[AI Service] Error analyzing user preferences:', error);
      return null;
    }
  }

  /**
   * Update learning model with continuous learning
   */
  async updateLearningModel(userId: string, feedback: SwipeFeedback): Promise<void> {
    try {
      // Find or create user preference profile
      let userProfile = await UserPreferenceProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      });

      if (!userProfile) {
        // Create new profile if doesn't exist
        userProfile = new UserPreferenceProfile({
          userId: new mongoose.Types.ObjectId(userId),
          mode: 'swipeSizzle', // Default mode
          learnedPreferences: {
            agePreference: { min: 18, max: 35, confidence: 0 },
            interestPreferences: [],
            lifestylePreferences: [],
            physicalPreferences: []
          },
          behaviorPatterns: {
            swipeVelocity: 0,
            peakActivityHours: [],
            averageViewDuration: 0,
            chatInitiationRate: 0
          },
          successMetrics: {
            matchRate: 0,
            chatRate: 0,
            meetupRate: 0,
            longTermSuccessRate: 0
          },
          lastUpdated: new Date(),
          confidenceScore: 0
        });
      }

      // Update behavior patterns
      if (feedback.viewDuration) {
        const currentAvg = userProfile.behaviorPatterns.averageViewDuration || 0;
        userProfile.behaviorPatterns.averageViewDuration = (currentAvg + feedback.viewDuration) / 2;
      }

      // Update success metrics based on feedback
      if (feedback.matchSuccess !== undefined) {
        const currentRate = userProfile.successMetrics.matchRate || 0;
        const newRate = feedback.matchSuccess ? Math.min(100, currentRate + 1) : Math.max(0, currentRate - 0.5);
        userProfile.successMetrics.matchRate = newRate;
      }

      if (feedback.chatEngagement !== undefined) {
        const currentRate = userProfile.successMetrics.chatRate || 0;
        const newRate =
          feedback.chatEngagement > 0 ? Math.min(100, currentRate + 1) : Math.max(0, currentRate - 0.5);
        userProfile.successMetrics.chatRate = newRate;
      }

      // Update confidence score based on data quality
      userProfile.confidenceScore = this.calculateConfidenceScore(userProfile);
      userProfile.lastUpdated = new Date();

      await userProfile.save();
      logger.info(`[AI Service] Learning model updated for user ${userId}`);
    } catch (error) {
      logger.error('[AI Service] Error updating learning model:', error);
    }
  }

  /**
   * Apply mode-specific scoring adjustments
   */
  private applyModeSpecificAdjustments(
    baseScore: number,
    currentUser: any,
    candidate: any,
    mode: string
  ): number {
    let adjustment = 0;

    switch (mode) {
      case 'ninja': {
        // Ninja mode: prioritize anonymity and mystery
        // Boost score if candidate has minimal profile info (mystery factor)
        const profileCompleteness = this.calculateProfileCompleteness(candidate);
        if (profileCompleteness < 60) {
          adjustment += 5; // Bonus for mystery
        }
        // Boost if candidate is also in ninja mode
        if (candidate.mode === 'ninja') {
          adjustment += 3;
        }
        break;
      }

      case 'roam':
        // Roam mode: prioritize activity compatibility
        // Boost score if candidate has similar activity interests
        if (currentUser.interests && candidate.interests) {
          const commonActivities = currentUser.interests.filter((interest: string) =>
            candidate.interests.includes(interest)
          );
          if (commonActivities.length > 2) {
            adjustment += 5;
          }
        }
        // Boost if candidate is also in roam mode
        if (candidate.mode === 'roam') {
          adjustment += 3;
        }
        break;

      case 'backdoor':
        // Backdoor mode: prioritize discretion and compatibility
        // Boost score if candidate has privacy settings enabled
        if (candidate.privacySettings?.discreteMode) {
          adjustment += 5;
        }
        // Boost if candidate is also in backdoor mode
        if (candidate.mode === 'backdoor') {
          adjustment += 3;
        }
        break;

      case 'swipeSizzle':
      default: {
        // SwipeSizzle mode: standard compatibility scoring
        // Boost score for complete profiles
        const completeness = this.calculateProfileCompleteness(candidate);
        if (completeness > 80) {
          adjustment += 3;
        }
        break;
      }
    }

    return adjustment;
  }

  /**
   * Calculate historical pattern score based on user's swipe history
   */
  private async calculateHistoricalPatternScore(
    currentUser: any,
    candidate: any,
    swipeHistory: any[]
  ): Promise<number> {
    const likedProfiles = swipeHistory
      .filter((swipe) => swipe.swipeType === 'like')
      .map((swipe) => swipe.targetUserId);

    if (likedProfiles.length === 0) return 50; // Neutral score

    let score = 0;
    let factors = 0;

    // Age pattern analysis
    const candidateAge = this.calculateAge(candidate.dateOfBirth);
    const likedAges = likedProfiles
      .map((profile) => this.calculateAge(profile.dateOfBirth))
      .filter((age) => age > 0);

    if (likedAges.length > 0) {
      const avgLikedAge = likedAges.reduce((sum, age) => sum + age, 0) / likedAges.length;
      const ageDeviation = Math.abs(candidateAge - avgLikedAge);
      const ageScore = Math.max(0, 100 - ageDeviation * 10);
      score += ageScore;
      factors++;
    }

    // Interest pattern analysis
    if (candidate.interests && candidate.interests.length > 0) {
      const likedInterests = likedProfiles.flatMap((profile) => profile.interests || []);

      const commonInterests = candidate.interests.filter((interest: string) =>
        likedInterests.includes(interest)
      );

      const interestScore = (commonInterests.length / candidate.interests.length) * 100;
      score += interestScore;
      factors++;
    }

    // Lifestyle pattern analysis
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'lookingFor'];
    let lifestyleScore = 0;
    let lifestyleFactors = 0;

    lifestyleFields.forEach((field) => {
      if (candidate[field]) {
        const likedValues = likedProfiles
          .map((profile) => profile[field])
          .filter((value) => value);

        if (likedValues.length > 0) {
          const matchCount = likedValues.filter((value) => value === candidate[field]).length;
          const fieldScore = (matchCount / likedValues.length) * 100;
          lifestyleScore += fieldScore;
          lifestyleFactors++;
        }
      }
    });

    if (lifestyleFactors > 0) {
      score += lifestyleScore / lifestyleFactors;
      factors++;
    }

    return factors > 0 ? score / factors : 50;
  }

  /**
   * Calculate collaborative filtering score based on similar users
   */
  private async calculateCollaborativeFilteringScores(
    userId: string,
    candidateIds: string[],
  ): Promise<Map<string, number>> {
    const scores = new Map<string, number>(
      candidateIds.map((candidateId) => [candidateId, 50]),
    );
    if (candidateIds.length === 0) return scores;

    try {
      const currentUserObjectId = new mongoose.Types.ObjectId(userId);
      const candidateObjectIds = candidateIds.map((id) => new mongoose.Types.ObjectId(id));
      const currentUserLikes = await Match.find({
        userId: currentUserObjectId,
        swipeType: 'like'
      }).distinct('targetUserId');

      if (currentUserLikes.length < 5) return scores;

      const similarUsers = await Match.aggregate([
        {
          $match: {
            targetUserId: { $in: currentUserLikes },
            swipeType: 'like',
            userId: { $ne: currentUserObjectId }
          }
        },
        {
          $group: {
            _id: '$userId',
            commonLikes: { $sum: 1 }
          }
        },
        {
          $match: {
            commonLikes: { $gte: Math.min(3, Math.floor(currentUserLikes.length * 0.3)) }
          }
        },
        {
          $sort: { commonLikes: -1 }
        },
        {
          $limit: 20
        }
      ]);

      if (similarUsers.length === 0) return scores;

      const candidateLikes = await Match.aggregate([
        {
          $match: {
            userId: { $in: similarUsers.map((user) => user._id) },
            targetUserId: { $in: candidateObjectIds },
            swipeType: 'like',
          },
        },
        {
          $group: {
            _id: '$targetUserId',
            likes: { $sum: 1 },
          },
        },
      ]);

      for (const row of candidateLikes) {
        scores.set(row._id.toString(), (row.likes / similarUsers.length) * 100);
      }

      return scores;
    } catch (error) {
      logger.error('[AI Service] Error calculating collaborative filtering scores:', error);
      return scores;
    }
  }

  private getSharedInterests(currentUser: any, candidate: any): string[] {
    const candidateInterests = new Set(
      (candidate.interests || []).map((interest: unknown) =>
        String(interest).trim().toLocaleLowerCase(),
      ),
    );
    const seen = new Set<string>();

    return (currentUser.interests || [])
      .filter((interest: unknown) => {
        const normalized = String(interest).trim().toLocaleLowerCase();
        if (!normalized || !candidateInterests.has(normalized) || seen.has(normalized)) {
          return false;
        }
        seen.add(normalized);
        return true;
      })
      .map((interest: unknown) => String(interest).trim());
  }

  /**
   * Calculate enhanced content-based score with user preferences
   */
  private calculateEnhancedContentScore(
    currentUser: any,
    candidate: any,
    userPreferences: UserPreferences | null
  ): number {
    let score = 0;
    let factors = 0;

    // Basic compatibility (fallback if no preferences)
    const basicScore = this.calculateBasicCompatibility(currentUser, candidate);
    score += basicScore;
    factors++;

    // Enhanced scoring with learned preferences
    if (userPreferences) {
      // Age preference scoring
      const candidateAge = this.calculateAge(candidate.dateOfBirth);
      if (
        candidateAge >= userPreferences.preferredAgeRange.min &&
        candidateAge <= userPreferences.preferredAgeRange.max
      ) {
        const ageScore = 100 * userPreferences.preferredAgeRange.confidence;
        score += ageScore;
        factors++;
      }

      // Interest preference scoring
      if (candidate.interests && userPreferences.preferredInterests.length > 0) {
        let interestScore = 0;
        candidate.interests.forEach((interest: string) => {
          const preference = userPreferences.preferredInterests.find((p) => p.interest === interest);
          if (preference) {
            interestScore += preference.weight;
          }
        });
        score += Math.min(100, interestScore);
        factors++;
      }

      // Lifestyle preference scoring
      if (userPreferences.preferredLifestyle.length > 0) {
        let lifestyleScore = 0;
        userPreferences.preferredLifestyle.forEach((pref) => {
          if (candidate[pref.trait] === pref.preference) {
            lifestyleScore += pref.weight;
          }
        });
        score += Math.min(100, lifestyleScore);
        factors++;
      }
    }

    return factors > 0 ? score / factors : 50;
  }

  /**
   * Calculate advanced facial compatibility
   */
  private calculateAdvancedFacialCompatibility(userFeatures: any, candidateFeatures: any): number {
    const features = ['faceShape', 'eyeColor', 'noseLengthType', 'mouthWidthType', 'eyebrowDistance', 'lipFullness'];

    let compatibleFeatures = 0;
    let totalFeatures = 0;
    let harmonyScore = 0;

    features.forEach((feature) => {
      if (userFeatures[feature] && candidateFeatures[feature]) {
        totalFeatures++;

        // Direct match scoring
        if (userFeatures[feature] === candidateFeatures[feature]) {
          compatibleFeatures++;
        }

        // Complementary feature scoring (opposite can be attractive)
        const complementaryScore = this.calculateFeatureHarmony(
          feature,
          userFeatures[feature],
          candidateFeatures[feature]
        );
        harmonyScore += complementaryScore;
      }
    });

    const directCompatibility = totalFeatures > 0 ? (compatibleFeatures / totalFeatures) * 100 : 50;

    const harmonyCompatibility = totalFeatures > 0 ? harmonyScore / totalFeatures : 50;

    // Weighted combination: 60% direct compatibility, 40% harmony
    return directCompatibility * 0.6 + harmonyCompatibility * 0.4;
  }

  /**
   * Calculate behavioral compatibility based on activity patterns
   */
  private async calculateBehavioralCompatibility(currentUser: any, candidate: any): Promise<number> {
    let score = 0;
    let factors = 0;

    // Activity level compatibility
    if (currentUser.lastActive && candidate.lastActive) {
      const userActivityScore = this.calculateActivityScore(currentUser);
      const candidateActivityScore = this.calculateActivityScore(candidate);

      const activityDiff = Math.abs(userActivityScore - candidateActivityScore);
      const activityCompatibility = Math.max(0, 100 - activityDiff);

      score += activityCompatibility;
      factors++;
    }

    // Profile completeness compatibility
    const userCompleteness = this.calculateProfileCompleteness(currentUser);
    const candidateCompleteness = this.calculateProfileCompleteness(candidate);

    const completenessDiff = Math.abs(userCompleteness - candidateCompleteness);
    const completenessCompatibility = Math.max(0, 100 - completenessDiff);

    score += completenessCompatibility;
    factors++;

    return factors > 0 ? score / factors : 50;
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

  private calculateBasicCompatibility(currentUser: any, candidate: any): number {
    let score = 0;
    let factors = 0;

    // Interest compatibility
    if (currentUser.interests && candidate.interests) {
      const commonInterests = currentUser.interests.filter((interest: string) =>
        candidate.interests.includes(interest)
      );
      const interestScore =
        (commonInterests.length / Math.min(currentUser.interests.length, candidate.interests.length)) * 100;
      score += interestScore;
      factors++;
    }

    // Lifestyle compatibility
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'lookingFor'];
    let lifestyleScore = 0;
    let lifestyleFactors = 0;

    lifestyleFields.forEach((field) => {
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

    fields.forEach((field) => {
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

  private calculateFeatureHarmony(feature: string, userValue: string, candidateValue: string): number {
    // Define complementary feature pairs
    const complementaryPairs: Record<string, Record<string, number>> = {
      faceShape: {
        'round-oval': 80,
        'square-round': 75,
        'heart-oval': 85
      },
      eyeColor: {
        'brown-blue': 70,
        'green-brown': 75,
        'blue-brown': 70
      }
    };

    const pairKey = `${userValue}-${candidateValue}`;
    const reversePairKey = `${candidateValue}-${userValue}`;

    return (
      complementaryPairs[feature]?.[pairKey] || complementaryPairs[feature]?.[reversePairKey] || 50
    );
  }

  private analyzeAgePreferences(likedProfiles: any[]): { min: number; max: number; confidence: number } {
    const likedAges = likedProfiles
      .map((profile) => this.calculateAge(profile.dateOfBirth))
      .filter((age) => age > 0);

    if (likedAges.length === 0) {
      return { min: 18, max: 35, confidence: 0 };
    }

    const minAge = Math.min(...likedAges);
    const maxAge = Math.max(...likedAges);
    const confidence = Math.min(1, likedAges.length / 20); // Higher confidence with more data

    return { min: minAge, max: maxAge, confidence };
  }

  private analyzeInterestPreferences(
    likedProfiles: any[],
    passedProfiles: any[]
  ): { interest: string; weight: number }[] {
    const interestCounts: Record<string, { liked: number; passed: number }> = {};

    // Count interests in liked profiles
    likedProfiles.forEach((profile) => {
      if (profile.interests) {
        profile.interests.forEach((interest: string) => {
          if (!interestCounts[interest]) {
            interestCounts[interest] = { liked: 0, passed: 0 };
          }
          interestCounts[interest].liked++;
        });
      }
    });

    // Count interests in passed profiles
    passedProfiles.forEach((profile) => {
      if (profile.interests) {
        profile.interests.forEach((interest: string) => {
          if (!interestCounts[interest]) {
            interestCounts[interest] = { liked: 0, passed: 0 };
          }
          interestCounts[interest].passed++;
        });
      }
    });

    // Calculate weights based on like/pass ratio
    return Object.entries(interestCounts)
      .map(([interest, counts]) => {
        const total = counts.liked + counts.passed;
        const weight = total > 0 ? (counts.liked / total) * 100 : 50;
        return { interest, weight };
      })
      .filter((item) => item.weight > 60) // Only include positively weighted interests
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 10); // Top 10 preferred interests
  }

  private analyzeLifestylePreferences(
    likedProfiles: any[],
    passedProfiles: any[]
  ): { trait: string; preference: string; weight: number }[] {
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'lookingFor', 'kids', 'religion'];
    const preferences: { trait: string; preference: string; weight: number }[] = [];

    lifestyleFields.forEach((trait) => {
      const valueCounts: Record<string, { liked: number; passed: number }> = {};

      // Count values in liked profiles
      likedProfiles.forEach((profile) => {
        const value = profile[trait];
        if (value) {
          if (!valueCounts[value]) {
            valueCounts[value] = { liked: 0, passed: 0 };
          }
          valueCounts[value].liked++;
        }
      });

      // Count values in passed profiles
      passedProfiles.forEach((profile) => {
        const value = profile[trait];
        if (value) {
          if (!valueCounts[value]) {
            valueCounts[value] = { liked: 0, passed: 0 };
          }
          valueCounts[value].passed++;
        }
      });

      // Find the most preferred value for this trait
      const bestPreference = Object.entries(valueCounts)
        .map(([value, counts]) => {
          const total = counts.liked + counts.passed;
          const weight = total > 0 ? (counts.liked / total) * 100 : 50;
          return { trait, preference: value, weight };
        })
        .filter((item) => item.weight > 60)
        .sort((a, b) => b.weight - a.weight)[0];

      if (bestPreference) {
        preferences.push(bestPreference);
      }
    });

    return preferences;
  }

  private calculateConfidenceScore(userProfile: any): number {
    let score = 0;
    let factors = 0;

    // Data quantity factor
    const dataPoints =
      (userProfile.learnedPreferences?.interestPreferences?.length || 0) +
      (userProfile.learnedPreferences?.lifestylePreferences?.length || 0);

    if (dataPoints > 0) {
      score += Math.min(50, dataPoints * 5); // Up to 50 points for data quantity
      factors++;
    }

    // Success metrics factor
    const avgSuccessRate =
      (userProfile.successMetrics.matchRate + userProfile.successMetrics.chatRate) / 2;

    if (avgSuccessRate > 0) {
      score += avgSuccessRate * 0.5; // Up to 50 points for success rate
      factors++;
    }

    return factors > 0 ? Math.min(1, score / 100) : 0;
  }

  /**
   * Fallback to basic scoring when AI fails
   */
  private async fallbackToBasicScoring(currentUser: any, candidates: any[]): Promise<RecommendationScore[]> {
    return candidates.map((candidate) => {
      const basicScore = this.calculateBasicCompatibility(currentUser, candidate);

      return {
        userId: candidate._id.toString(),
        score: Math.round(basicScore),
        reasons: ['Basic compatibility match'],
        personalizedScore: Math.round(basicScore),
        historicalPatternScore: 0,
        facialCompatibilityScore: 0,
        behavioralCompatibilityScore: 0
      };
    });
  }
}

export default new RecommendationEngine();
