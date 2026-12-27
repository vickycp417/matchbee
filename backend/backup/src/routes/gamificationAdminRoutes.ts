import { Router } from 'express';
import {
  getGamificationOverview,
  getGamificationReport,
  getUserGamificationDetails,
  awardPointsToUser,
  resetUserGamification,
  getGamificationLeaderboard,
  updateGamificationSettings,
  bulkGamificationOperations,
  getGamificationHealthCheck
} from '../controllers/gamificationAdminController';
import authenticateToken from '../middleware/auth';
import { adminAuthMiddleware } from '../middleware/adminAuth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import { preventFraud, rateLimit, accountManagement } from '../middleware/security/fraudPreventionMiddleware';
import { 
  preventPointsEarningFraud, 
  preventPointsSpendingFraud, 
  gamificationRateLimit, 
  gamificationAccountManagement 
} from '../middleware/security/gamificationFraudMiddleware';

const router = Router();

// Apply security middleware to all admin routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  requireEncryption: true, // Admin routes require encryption
  skipRoutes: ['/health'],
  skipMethods: ['OPTIONS']
}));

// Apply authentication and admin check to all routes
router.use(authenticateToken);
router.use(adminAuthMiddleware);

// Apply gamification-specific fraud prevention for admin operations
router.use((req, res, next) => gamificationRateLimit(req as any, res, next));

// Apply specialized fraud prevention for admin operations
// Note: Admin roles should be configured to bypass most fraud checks
router.use('/users/:userId/award-points', (req, res, next) => preventPointsEarningFraud(req as any, res, next));
router.use('/users/:userId/reset', (req, res, next) => preventPointsSpendingFraud(req as any, res, next));

/**
 * System Overview and Analytics Routes
 */

// GET /api/admin/gamification/overview
// Get gamification system overview with key metrics
router.get('/overview', getGamificationOverview);

// GET /api/admin/gamification/report
// Get detailed gamification report with recommendations
router.get('/report', getGamificationReport);

// GET /api/admin/gamification/health
// Get gamification system health check
router.get('/health', getGamificationHealthCheck);

// GET /api/admin/gamification/leaderboard
// Get gamification leaderboard (top users by points/streaks/challenges)
router.get('/leaderboard', getGamificationLeaderboard);

/**
 * User Management Routes
 */

// GET /api/admin/gamification/users/:userId
// Get detailed gamification information for a specific user
router.get('/users/:userId', getUserGamificationDetails);

// POST /api/admin/gamification/users/:userId/award-points
// Award points to a specific user (admin action)
router.post('/users/:userId/award-points', awardPointsToUser);

// POST /api/admin/gamification/users/:userId/reset
// Reset user's gamification profile (soft or hard reset)
router.post('/users/:userId/reset', resetUserGamification);

/**
 * System Configuration Routes
 */

// PUT /api/admin/gamification/settings
// Update gamification system settings
router.put('/settings', updateGamificationSettings);

/**
 * Bulk Operations Routes
 */

// POST /api/admin/gamification/bulk
// Perform bulk operations on multiple users
router.post('/bulk', bulkGamificationOperations);

export default router;