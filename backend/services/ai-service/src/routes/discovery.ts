import { Router, Request, Response, NextFunction } from 'express';
import { query, body, validationResult } from 'express-validator';
import serviceAuthMiddleware from '../middleware/auth';
import discoveryController from '../controllers/discoveryController';

const router = Router();

/**
 * Validation middleware for get discovery categories request
 */
const validateGetDiscoveryCategoriesRequest = [
  query('userId')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('userId is required and must be a string'),
];

/**
 * Validation middleware for reset discovery categories request
 */
const validateResetDiscoveryCategoriesRequest = [
  body('userId')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('userId is required and must be a string'),
];

/**
 * GET /api/discovery/categories
 * Get discovery categories for a user
 * 
 * Query Parameters:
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
 *       "resetAt": "2024-02-01T00:00:00Z",
 *       "description": "Recently joined users matching your preferences",
 *       "metadata": { "type": "new", "priority": 1 }
 *     },
 *     {
 *       "id": "nearby",
 *       "name": "Nearby",
 *       "count": 32,
 *       "resetAt": "2024-02-01T00:00:00Z",
 *       "description": "Users in your area",
 *       "metadata": { "type": "location", "priority": 2 }
 *     }
 *   ],
 *   "count": 2
 * }
 */
router.get(
  '/discovery/categories',
  serviceAuthMiddleware,
  validateGetDiscoveryCategoriesRequest,
  discoveryController.getDiscoveryCategories
);

/**
 * POST /api/discovery/reset
 * Reset discovery categories for a user
 * 
 * Request Body:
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
router.post(
  '/discovery/reset',
  serviceAuthMiddleware,
  validateResetDiscoveryCategoriesRequest,
  discoveryController.resetDiscoveryCategories
);

export default router;
