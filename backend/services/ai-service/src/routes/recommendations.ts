import { Router, Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import serviceAuthMiddleware from '../middleware/auth';
import recommendationController from '../controllers/recommendationController';

const router = Router();

/**
 * Validation middleware for recommendation requests
 */
const validateRecommendationRequest = [
  body('userId')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('userId is required and must be a string'),
  
  body('latitude')
    .isFloat({ min: -90, max: 90 })
    .withMessage('latitude must be a number between -90 and 90'),
  
  body('longitude')
    .isFloat({ min: -180, max: 180 })
    .withMessage('longitude must be a number between -180 and 180'),
  
  body('mode')
    .isString()
    .trim()
    .notEmpty()
    .isIn(['ninja', 'roam', 'backdoor', 'swipesizzle'])
    .withMessage('mode must be one of: ninja, roam, backdoor, swipesizzle'),
  
  body('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit must be an integer between 1 and 100'),
  
  body('filters')
    .optional()
    .isObject()
    .withMessage('filters must be an object'),
  
  body('filters.ageRange')
    .optional()
    .custom((value) => {
      if (value && typeof value === 'object') {
        if (typeof value.min !== 'number' || typeof value.max !== 'number') {
          throw new Error('ageRange.min and ageRange.max must be numbers');
        }
        if (value.min < 18 || value.max > 120) {
          throw new Error('ageRange must be between 18 and 120');
        }
        if (value.min > value.max) {
          throw new Error('ageRange.min must be less than or equal to ageRange.max');
        }
      }
      return true;
    }),
  
  body('filters.distance')
    .optional()
    .isInt({ min: 1, max: 500 })
    .withMessage('distance must be an integer between 1 and 500 km'),
  
  body('filters.interests')
    .optional()
    .isArray()
    .withMessage('interests must be an array'),
];

/**
 * POST /api/recommendations
 * Get personalized recommendations for a user
 * 
 * Request:
 * {
 *   "userId": "user123",
 *   "latitude": 40.7128,
 *   "longitude": -74.0060,
 *   "mode": "ninja",
 *   "limit": 20,
 *   "filters": {
 *     "ageRange": { "min": 25, "max": 35 },
 *     "distance": 50,
 *     "interests": ["travel", "music"]
 *   }
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "recommendations": [
 *     {
 *       "userId": "user456",
 *       "score": 0.92,
 *       "photoScores": [0.85, 0.90, 0.88],
 *       "faceAnalysis": { "quality": 0.95, "features": {...} },
 *       "modeAdjustment": 0.05
 *     }
 *   ],
 *   "cached": false,
 *   "ttl": 300,
 *   "count": 1
 * }
 */
router.post(
  '/recommendations',
  serviceAuthMiddleware,
  validateRecommendationRequest,
  recommendationController.getRecommendations
);

export default router;
