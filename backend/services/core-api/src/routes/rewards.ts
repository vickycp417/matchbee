import express, { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as rewardsController from '../controllers/rewardsController';

const router: Router = express.Router();

/**
 * Rewards Routes
 * Manage user rewards, achievements, and gamification
 */

// Get user's rewards profile (requires auth)
router.get('/profile', authMiddleware, rewardsController.getUserRewardsProfile);

// Claim daily reward (requires auth)
router.post('/daily-reward/claim', authMiddleware, rewardsController.claimDailyReward);

// Get rewards leaderboard (public)
router.get('/leaderboard', rewardsController.getLeaderboard);

// Redeem reward points (requires auth)
router.post('/redeem', authMiddleware, rewardsController.redeemPoints);

export default router;
