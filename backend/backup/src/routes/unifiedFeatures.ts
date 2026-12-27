/**
 * Unified Features Routes
 * 
 * API endpoints for all unified, mode-aware features:
 * - Cross-mode dashboard
 * - Mode-specific matches, likes, chats
 * - Unified filtering
 * - Analytics across modes
 */

import express from 'express';
import unifiedController from '../controllers/unifiedFeaturesController';
import authenticateToken from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = express.Router();

// Apply security middleware to all routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  requireEncryption: false // Allow non-encrypted requests for unified features
}));

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Dashboard - Get user's activity across all modes
router.get('/dashboard', unifiedController.getUserDashboard);

// Matches - Get matches by mode or across all modes
// router.get('/matches', unifiedController.getUnifiedMatches);

// Likes - Get who liked you by mode or across all modes  
router.get('/likes', unifiedController.getUnifiedLikes);

// // Chats - Get chats by mode or across all modes
// router.get('/chats', unifiedController.getUnifiedChats);

// // Recommendations - Get mode-specific recommendations
// router.get('/recommendations', unifiedController.getModeRecommendations);

// Filters - Get/Update filters by mode
router.get('/filters/:mode', unifiedController.getUserFiltersByMode);
router.put('/filters/:mode', unifiedController.updateUserFiltersByMode);
router.get('/filters', unifiedController.getAllUserFilters);

// Analytics - Get comprehensive user analytics
router.get('/analytics', unifiedController.getUserAnalytics);

export default router;