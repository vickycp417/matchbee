import { NextFunction, Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { serviceAuthMiddleware } from '../middleware/auth';
import { handleSwipeEvent, handleMatchEvent } from '../controllers/eventController';

const router = Router();

/**
 * Validation middleware for swipe events
 */
const validateSwipeEvent = [
  body('userId')
    .trim()
    .notEmpty()
    .withMessage('userId is required')
    .isString()
    .withMessage('userId must be a string'),
  body('targetUserId')
    .trim()
    .notEmpty()
    .withMessage('targetUserId is required')
    .isString()
    .withMessage('targetUserId must be a string'),
  body('swipeType')
    .trim()
    .notEmpty()
    .withMessage('swipeType is required')
    .isIn(['like', 'pass'])
    .withMessage('swipeType must be "like" or "pass"'),
  body('mode')
    .optional()
    .trim()
    .isString()
    .withMessage('mode must be a string')
];

/**
 * Validation middleware for match events
 */
const validateMatchEvent = [
  body('userId')
    .trim()
    .notEmpty()
    .withMessage('userId is required')
    .isString()
    .withMessage('userId must be a string'),
  body('targetUserId')
    .trim()
    .notEmpty()
    .withMessage('targetUserId is required')
    .isString()
    .withMessage('targetUserId must be a string'),
  body('matchId')
    .trim()
    .notEmpty()
    .withMessage('matchId is required')
    .isString()
    .withMessage('matchId must be a string'),
  body('mode')
    .optional()
    .trim()
    .isString()
    .withMessage('mode must be a string')
];

/**
 * Validation error handler middleware
 */
const handleValidationErrors = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      errors: errors.array().map((err: any) => ({
        field: err.param || err.path,
        message: err.msg
      }))
    });
    return;
  }
  next();
};

/**
 * POST /api/events/swipe
 * Record a swipe event from Core API
 * 
 * Request body:
 * {
 *   "userId": "user123",
 *   "targetUserId": "user456",
 *   "swipeType": "like",
 *   "mode": "ninja"
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "queued": true,
 *   "eventId": "evt_..."
 * }
 */
router.post(
  '/swipe',
  serviceAuthMiddleware,
  validateSwipeEvent,
  handleValidationErrors,
  handleSwipeEvent
);

/**
 * POST /api/events/match
 * Record a match event from Core API
 * 
 * Request body:
 * {
 *   "userId": "user123",
 *   "targetUserId": "user456",
 *   "matchId": "match123",
 *   "mode": "ninja"
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "queued": true,
 *   "eventId": "evt_..."
 * }
 */
router.post(
  '/match',
  serviceAuthMiddleware,
  validateMatchEvent,
  handleValidationErrors,
  handleMatchEvent
);

export default router;
