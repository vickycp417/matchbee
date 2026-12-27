import mongoose from 'mongoose';
import { createApiError } from '../../middleware/errorHandler';
import CacheService from './cacheService';
import RecommendationEngine, { RecommendationScore } from './recommendationEngine';
import Logger from '../../utils/logger';

const logger = new Logger('RecommendationService');

/**
 * Recommendation request interface
 */
interface RecommendationRequest {
  userId: string;
  latitude: number;
  longitude: number;
  mode: string;
  limit?: number;
  filters?: {
    ageRange?: { min: number; max: number };
    distance?: number;
    interests?: string[];
  };
}

/**
 * Recommendation result interface
 */
interface RecommendationResult {
  userId: string;
  score: number;
  photoScores: number[];
  faceAnalysis: {
    quality: number;
    features?: any;
  };
  modeAdjustment: number;
  reasons: string[];
}

/**
 * Recommendation service response
 */
interface RecommendationResponse {
  results: RecommendationResult[];
  cached: boolean;
  ttl: number;
}

/**
 * Recommendation Service
 * Handles recommendation generation and caching
 */
class RecommendationService {
  /**
   * Get recommendations for a user
   * Checks cache first, then generates new recommendations if needed
   */
  async getRecommendations(request: RecommendationRequest): Promise<RecommendationResponse> {
    const limit = request.limit || 20;
    const cacheKey = this.generateCacheKey(request);

    try {
      // Check cache first
      const cachedRecommendations = await CacheService.get(cacheKey);
      if (cachedRecommendations) {
        logger.info(`[AI Service] Cache hit for recommendations: ${request.userId}`);
        return {
          results: cachedRecommendations,
          cached: true,
          ttl: 300
        };
      }

      // Generate new recommendations
      logger.info(`[AI Service] Generating recommendations for user: ${request.userId}`);
      const recommendations = await this.generateRecommendations(request, limit);

      // Cache the results
      await CacheService.set(cacheKey, recommendations, 300); // 5 minute TTL

      return {
        results: recommendations,
        cached: false,
        ttl: 300
      };
    } catch (error) {
      logger.error('[AI Service] Error getting recommendations:', error);
      throw createApiError('Failed to generate recommendations', 500, 'RECOMMENDATION_ERROR');
    }
  }

  /**
   * Generate recommendations for a user
   * 1. Query User collection for candidates
   * 2. Apply filters
   * 3. Score candidates using recommendation engine
   * 4. Apply mode-specific adjustments
   * 5. Return top N recommendations
   */
  private async generateRecommendations(
    request: RecommendationRequest,
    limit: number
  ): Promise<RecommendationResult[]> {
    try {
      // Stub implementation - return empty recommendations
      // In production, this would query the User and Match collections
      logger.info(`[AI Service] Generating recommendations for user: ${request.userId}`);
      
      // Return empty array for now
      return [];
    } catch (error) {
      logger.error('[AI Service] Error generating recommendations:', error);
      throw error;
    }
  }

  /**
   * Build MongoDB filter query based on user preferences and request filters
   */
  private buildFilterQuery(currentUser: any, request: RecommendationRequest): any {
    const query: any = {
      _id: { $ne: new mongoose.Types.ObjectId(request.userId) },
      gender: this.getPreferredGender(currentUser),
      isActive: true
    };

    // Apply age range filter
    if (request.filters?.ageRange) {
      const { min, max } = request.filters.ageRange;
      const minDate = new Date();
      const maxDate = new Date();
      minDate.setFullYear(minDate.getFullYear() - max);
      maxDate.setFullYear(maxDate.getFullYear() - min);

      query.dateOfBirth = {
        $gte: minDate,
        $lte: maxDate
      };
    }

    // Apply distance filter (if location data available)
    if (request.filters?.distance && currentUser.location?.coordinates) {
      query.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: currentUser.location.coordinates
          },
          $maxDistance: request.filters.distance * 1000 // Convert km to meters
        }
      };
    }

    // Apply interests filter
    if (request.filters?.interests && request.filters.interests.length > 0) {
      query.interests = { $in: request.filters.interests };
    }

    // Apply mode-specific filters
    query.mode = request.mode;

    return query;
  }

  /**
   * Get preferred gender based on user's sexual preferences
   */
  private getPreferredGender(user: any): string | { $in: string[] } {
    if (user.sexualPreferences?.interestedIn) {
      const preferences = user.sexualPreferences.interestedIn;
      if (Array.isArray(preferences) && preferences.length > 0) {
        return preferences.length === 1 ? preferences[0] : { $in: preferences };
      }
    }
    // Default: opposite gender
    return user.gender === 'male' ? 'female' : 'male';
  }

  /**
   * Convert recommendation score to result format
   */
  private convertScoreToResult(score: RecommendationScore): RecommendationResult {
    return {
      userId: score.userId,
      score: score.score / 100, // Normalize to 0-1
      photoScores: [score.facialCompatibilityScore / 100],
      faceAnalysis: {
        quality: score.facialCompatibilityScore / 100,
        features: {}
      },
      modeAdjustment: 0,
      reasons: score.reasons
    };
  }

  /**
   * Generate cache key for recommendations
   */
  private generateCacheKey(request: RecommendationRequest): string {
    const filterStr = request.filters ? JSON.stringify(request.filters) : 'no-filters';
    return `recommendations:${request.userId}:${request.mode}:${filterStr}`;
  }
}

export default new RecommendationService();
