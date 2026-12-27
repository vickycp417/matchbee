import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import { asyncHandler, createApiError } from '../middleware/errorHandler';
import RecommendationService from '../services/recommendation/recommendationService';

/**
 * Recommendation Controller
 * Handles all recommendation-related requests from Core API
 */
class RecommendationController {
  /**
   * Get personalized recommendations for a user
   * POST /api/recommendations
   * 
   * Request body:
   * {
   *   userId: string,
   *   latitude: number,
   *   longitude: number,
   *   mode: string,
   *   limit: number,
   *   filters: {
   *     ageRange?: { min: number, max: number },
   *     distance?: number,
   *     interests?: string[]
   *   }
   * }
   */
  getRecommendations = asyncHandler(
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw createApiError(
          'Validation failed',
          400,
          'VALIDATION_ERROR',
          errors.array()
        );
      }

      const {
        userId,
        latitude,
        longitude,
        mode,
        limit,
        filters
      } = req.body;

      // Call recommendation service
      const recommendations = await RecommendationService.getRecommendations({
        userId,
        latitude,
        longitude,
        mode,
        limit,
        filters
      });

      res.status(200).json({
        success: true,
        recommendations: recommendations.results,
        cached: recommendations.cached,
        ttl: recommendations.ttl,
        count: recommendations.results.length
      });
    }
  );
}

export default new RecommendationController();
