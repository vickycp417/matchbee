import { Request, Response } from 'express';
import {
  updateGamification,
  getGamification,
  getOrCreateGamification
} from '../services/gamification/gamificationService';

/**
 * Gamification Controller for Worker Service
 * Handles gamification updates, badge management, and challenge tracking
 */

interface GamificationUpdateRequest {
  userId: string;
  action: 'swipe' | 'match' | 'message' | 'daily_login';
  points: number;
  metadata?: Record<string, any>;
}

/**
 * Update gamification data for user
 * POST /api/gamification/update
 *
 * Request body:
 * {
 *   "userId": "user123",
 *   "action": "swipe",
 *   "points": 10,
 *   "metadata": { "targetUserId": "user456" }
 * }
 *
 * Response:
 * {
 *   "success": true,
 *   "updated": true,
 *   "newPoints": 150,
 *   "newLevel": 5,
 *   "badgesEarned": ["level_5"],
 *   "challengesCompleted": ["challenge_id"]
 * }
 */
export const updateGamificationHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { userId, action, points, metadata } = req.body as GamificationUpdateRequest;

    // Validate required fields
    if (!userId || !action || points === undefined) {
      res.status(400).json({
        success: false,
        message: 'Missing required fields: userId, action, points',
        code: 'INVALID_REQUEST'
      });
      return;
    }

    // Validate action
    const validActions = ['swipe', 'match', 'message', 'daily_login'];
    if (!validActions.includes(action)) {
      res.status(400).json({
        success: false,
        message: `Invalid action. Must be one of: ${validActions.join(', ')}`,
        code: 'INVALID_ACTION'
      });
      return;
    }

    // Validate points
    if (typeof points !== 'number' || points < 0) {
      res.status(400).json({
        success: false,
        message: 'Points must be a non-negative number',
        code: 'INVALID_POINTS'
      });
      return;
    }

    // Update gamification
    const result = await updateGamification({
      userId,
      action,
      points,
      metadata
    });

    res.status(200).json(result);
  } catch (error: any) {
    console.error('[Worker Service] Gamification update error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update gamification',
      code: 'GAMIFICATION_ERROR',
      error: error.message
    });
  }
};

/**
 * Get gamification data for user
 * GET /api/gamification/:userId
 *
 * Response:
 * {
 *   "success": true,
 *   "gamification": {
 *     "userId": "user123",
 *     "points": 150,
 *     "level": 5,
 *     "badges": ["level_5", "first_match"],
 *     "challenges": [...],
 *     "stats": {...}
 *   }
 * }
 */
export const getGamificationHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { userId } = req.params;

    if (!userId) {
      res.status(400).json({
        success: false,
        message: 'Missing required parameter: userId',
        code: 'INVALID_REQUEST'
      });
      return;
    }

    // Get or create gamification record
    const gamification = await getOrCreateGamification(userId);

    res.status(200).json({
      success: true,
      gamification
    });
  } catch (error: any) {
    console.error('[Worker Service] Get gamification error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get gamification data',
      code: 'GAMIFICATION_ERROR',
      error: error.message
    });
  }
};

/**
 * Get gamification stats for user
 * GET /api/gamification/:userId/stats
 *
 * Response:
 * {
 *   "success": true,
 *   "stats": {
 *     "points": 150,
 *     "level": 5,
 *     "badges": ["level_5", "first_match"],
 *     "totalSwipes": 50,
 *     "totalMatches": 5,
 *     "totalMessages": 100,
 *     "streakDays": 7
 *   }
 * }
 */
export const getGamificationStatsHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { userId } = req.params;

    if (!userId) {
      res.status(400).json({
        success: false,
        message: 'Missing required parameter: userId',
        code: 'INVALID_REQUEST'
      });
      return;
    }

    const gamification = await getGamification(userId);

    if (!gamification) {
      res.status(404).json({
        success: false,
        message: 'Gamification data not found',
        code: 'NOT_FOUND'
      });
      return;
    }

    res.status(200).json({
      success: true,
      stats: {
        points: gamification.points,
        level: gamification.level,
        badges: gamification.badges,
        totalSwipes: gamification.stats.totalSwipes,
        totalMatches: gamification.stats.totalMatches,
        totalMessages: gamification.stats.totalMessages,
        streakDays: gamification.stats.streakDays
      }
    });
  } catch (error: any) {
    console.error('[Worker Service] Get gamification stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get gamification stats',
      code: 'GAMIFICATION_ERROR',
      error: error.message
    });
  }
};

export default {
  updateGamificationHandler,
  getGamificationHandler,
  getGamificationStatsHandler
};
