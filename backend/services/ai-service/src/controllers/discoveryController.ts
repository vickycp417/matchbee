import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import { asyncHandler, createApiError } from '../middleware/errorHandler';
import DiscoveryService from '../services/discovery/discoveryService';
import { DiscoveryCategory } from '../services/discovery/discoveryEngine';

/**
 * Discovery Controller
 * Handles all discovery-related requests from Core API
 */
class DiscoveryController {
  /**
   * Get discovery categories for a user
   * GET /api/discovery/categories?userId=user123
   * 
   * Query parameters:
   * - userId: string (required) - The user ID requesting discovery categories
   * 
   * Response:
   * {
   *   "success": true,
   *   "categories": [
   *     {
   *       "id": "cat1",
   *       "name": "New Matches",
   *       "count": 45,
   *       "resetAt": "2024-02-01T00:00:00Z"
   *     }
   *   ]
   * }
   */
  getDiscoveryCategories = asyncHandler(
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

      const { userId } = req.query;

      // Get discovery categories from service
      const categories = await DiscoveryService.getDiscoveryCategories(userId as string);

      // Calculate statistics
      const totalCount = categories.reduce((sum, cat) => sum + cat.count, 0);
      const stats = {
        totalCategories: categories.length,
        totalProfiles: totalCount,
        averagePerCategory: Math.round(totalCount / categories.length)
      };

      res.status(200).json({
        success: true,
        categories,
        count: categories.length,
        stats,
        timestamp: new Date().toISOString()
      });
    }
  );

  /**
   * Get category statistics
   * GET /api/discovery/stats?userId=user123
   * 
   * Response:
   * {
   *   "success": true,
   *   "stats": {
   *     "totalCategories": 6,
   *     "totalProfiles": 250,
   *     "averagePerCategory": 42,
   *     "nextReset": "2024-02-01T00:00:00Z"
   *   }
   * }
   */
  getCategoryStats = asyncHandler(
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      const { userId } = req.query;

      // Get discovery categories
      const categories = await DiscoveryService.getDiscoveryCategories(userId as string);

      // Calculate statistics
      const totalCount = categories.reduce((sum, cat) => sum + cat.count, 0);
      const categoryStats = categories.map(cat => ({
        id: cat.id,
        name: cat.name,
        count: cat.count,
        percentage: Math.round((cat.count / totalCount) * 100),
        resetAt: cat.resetAt,
        priority: cat.metadata?.priority
      }));

      const stats = {
        totalCategories: categories.length,
        totalProfiles: totalCount,
        averagePerCategory: Math.round(totalCount / categories.length),
        nextReset: categories.length > 0 ? categories[0].resetAt : null,
        categories: categoryStats
      };

      res.status(200).json({
        success: true,
        stats
      });
    }
  );

  /**
   * Reset discovery categories for a user
   * POST /api/discovery/reset
   * 
   * Request body:
   * {
   *   "userId": "user123"
   * }
   * 
   * Response:
   * {
   *   "success": true,
   *   "message": "Discovery categories reset successfully"
   * }
   */
  resetDiscoveryCategories = asyncHandler(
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

      const { userId } = req.body;

      // Reset discovery categories
      const success = await DiscoveryService.resetDiscoveryCategories(userId);

      if (!success) {
        throw createApiError(
          'Failed to reset discovery categories',
          500,
          'RESET_FAILED'
        );
      }

      res.status(200).json({
        success: true,
        message: 'Discovery categories reset successfully'
      });
    }
  );
}

export default new DiscoveryController();
