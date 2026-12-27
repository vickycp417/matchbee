import express from 'express';
import {
    getUserRewards,
    getLeaderboard,
    getAvailableBadges,
    getUserPointsHistory,
    getRewardsStats
} from '../controllers/rewardsController';
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import { preventFraud, rateLimit, accountManagement } from '../middleware/security/fraudPreventionMiddleware';
import { 
  gamificationRateLimit, 
  gamificationAccountManagement 
} from '../middleware/security/gamificationFraudMiddleware';

const router = express.Router();

// Apply security middleware to all rewards routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: false, // Most rewards routes are GET requests
  skipRoutes: ['/health'],
  skipMethods: ['OPTIONS']
}));

// Middleware - all routes require authentication
router.use(authMiddleware);

// Apply gamification-specific fraud prevention to rewards operations
// Note: Most rewards routes are read-only, but we still want to protect against abuse
// Apply gamification middleware as regular middleware functions
router.use((req, res, next) => gamificationAccountManagement(req as any, res, next));
router.use((req, res, next) => gamificationRateLimit(req as any, res, next));

// GET /api/rewards/profile - Get user's rewards profile
router.get('/profile', getUserRewards);

// GET /api/rewards/leaderboard - Get rewards leaderboard
router.get('/leaderboard', getLeaderboard);

// GET /api/rewards/badges - Get available badges
router.get('/badges', getAvailableBadges);

// GET /api/rewards/history - Get user's points history
router.get('/history', getUserPointsHistory);

// GET /api/rewards/stats - Get user's rewards statistics
router.get('/stats', getRewardsStats);

export default router;