import { Router } from 'express';
import { serviceAuthMiddleware } from '../middleware/auth';
import {
  updateGamificationHandler,
  getGamificationHandler,
  getGamificationStatsHandler
} from '../controllers/gamificationController';

const router = Router();

/**
 * POST /api/gamification/update
 * Update gamification data for a user
 * Adds points, checks for level ups, badge eligibility, and challenge completion
 */
router.post('/update', serviceAuthMiddleware, updateGamificationHandler);

/**
 * GET /api/gamification/:userId
 * Get gamification data for a user
 */
router.get('/:userId', serviceAuthMiddleware, getGamificationHandler);

/**
 * GET /api/gamification/:userId/stats
 * Get gamification stats for a user
 */
router.get('/:userId/stats', serviceAuthMiddleware, getGamificationStatsHandler);

export default router;
