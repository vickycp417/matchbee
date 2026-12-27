import { Router } from 'express';
import {
  getRecommendedProfiles,
  swipeProfile,
  getUserMatches,
  getSwipeHistory,
  unmatchUser,
  getMatchStats,
  getUserLikes,
  getFatigueStatus,
  resetFatigue,
  getDiscoveryProfiles,
  recordCategoryInteraction,
  getCategoryRelevanceScores,
  triggerDiscoveryReset,
  getDiscoveryResetStatus,
  getPerfectMatches,
  getMatchAnalytics,
  submitMatchFeedback,
  getFilterSuggestions,
  clearRecommendationCache,
  getServiceHealth,
  resetCircuitBreakers,
  getPerformanceDashboard,
  getLatencyMetrics,
  getCachePerformance,
  getMatchSuccessMonitoring,
  getUserEngagementAnalytics,
  exportMetrics
} from '../controllers/matchController';
import authMiddleware from '../middleware/auth';
import { adminAuthMiddleware, supportAuthMiddleware, publicMonitoringMiddleware } from '../middleware/adminAuth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import { profileEncryptionMiddleware } from '../middleware/security/profileEncryptionMiddleware';

const router = Router();

// Apply encryption middleware to all routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: ['/health'], // Skip health check for load balancers
  requireEncryption: false // Allow gradual rollout
}));

// Apply profile-specific encryption for sensitive matching data
router.use(profileEncryptionMiddleware({
  enabled: true,
  encryptRequestProfiles: true,
  encryptResponseProfiles: true,
  skipRoutes: ['/health', '/stats', '/monitoring'],
  profileFields: ['profile', 'user', 'match', 'candidate', 'targetUser'],
  logSanitized: true
}));

// Add encryption headers
router.use(addEncryptionHeaders());

// All match routes require authentication
router.use(authMiddleware);

// Get AI-recommended profiles
// GET /api/matches/recommendations?latitude=40.7128&longitude=-74.0060&limit=20&page=1
router.get('/recommendations', getRecommendedProfiles);

// Swipe on a profile
// POST /api/matches/swipe/:targetUserId
// Body: { "swipeType": "like" | "pass" }
router.post('/swipe/:targetUserId', swipeProfile);

// Get user's matches
// GET /api/matches?mode=ninja
router.get('/', getUserMatches);

// Get user's chats
// GET /api/matches/chats?mode=ninja
// router.get('/chats', getChats);

// Get users who liked you (with complete user data and compatibility scoring)
// GET /api/matches/likes?page=1&limit=20&mode=ninja
router.get('/likes', getUserLikes);

// Get swipe history
// GET /api/matches/history?page=1&limit=20
router.get('/history', getSwipeHistory);

// Unmatch with a user
// DELETE /api/matches/:targetUserId
router.delete('/:targetUserId', unmatchUser);

// Get match statistics
// GET /api/matches/stats
router.get('/stats', getMatchStats);

// Get fatigue status
// GET /api/matches/fatigue
router.get('/fatigue', getFatigueStatus);

// Reset fatigue (for testing or admin purposes)
// POST /api/matches/fatigue/reset
router.post('/fatigue/reset', resetFatigue);

// Get discovery profiles with categorized best matches
// GET /api/matches/discovery?mode=swipeSizzle
router.get('/discovery', getDiscoveryProfiles);

// Record category interaction for ML learning
// POST /api/matches/discovery/interaction
// Body: { categoryId, mode, interactionType, duration, profilesViewed, swipeActions?, matchesGenerated? }
router.post('/discovery/interaction', recordCategoryInteraction);

// Get category relevance scores
// GET /api/matches/discovery/relevance?mode=swipeSizzle&categoryIds=category1,category2,category3
router.get('/discovery/relevance', getCategoryRelevanceScores);

// Discovery reset management (admin only)
// POST /api/matches/discovery/reset - Manual trigger reset
router.post('/discovery/reset', triggerDiscoveryReset);

// GET /api/matches/discovery/reset/status - Get reset service status
router.get('/discovery/reset/status', getDiscoveryResetStatus);

// Enhanced endpoints

// Get perfect matches using enhanced algorithm
// GET /api/matches/perfect?mode=swipeSizzle&limit=10
router.get('/perfect', getPerfectMatches);

// This endpoint is moved to the monitoring section below

// Submit user feedback for recommendation improvement
// POST /api/matches/feedback
// Body: { matchId, targetUserId, feedbackType, rating, comments? }
router.post('/feedback', submitMatchFeedback);

// Get advanced filter suggestions
// GET /api/matches/filters/suggestions?mode=swipeSizzle
router.get('/filters/suggestions', getFilterSuggestions);

// Clear recommendation cache
// POST /api/matches/cache/clear
router.post('/cache/clear', clearRecommendationCache);

// =============================================================================
// MONITORING & ADMIN ENDPOINTS
// =============================================================================
// 
// ACCESS LEVELS:
// - PUBLIC: No authentication (health checks for load balancers)
// - USER: Regular authenticated users (personal analytics)
// - SUPPORT: Support team, developers (system metrics, debugging)
// - ADMIN: System administrators (dangerous operations)
//
// =============================================================================

// PUBLIC MONITORING (No auth required - for load balancers, monitoring systems)
// Get basic service health status
// GET /api/matches/health
router.get('/health', publicMonitoringMiddleware, getServiceHealth);

// USER-LEVEL MONITORING (Regular authenticated users)
// Get user's personal analytics and insights
// GET /api/matches/analytics?mode=swipeSizzle&timeframe=30
router.get('/analytics', getMatchAnalytics);

// SUPPORT/DEVELOPER MONITORING (Support team, developers)
// Get comprehensive performance dashboard
// GET /api/matches/monitoring/dashboard?timeWindow=1
router.get('/monitoring/dashboard', supportAuthMiddleware, getPerformanceDashboard);

// Get latency metrics for specific services/operations
// GET /api/matches/monitoring/latency?service=recommendation_engine&operation=getRecommendedProfiles&timeWindow=1
router.get('/monitoring/latency', supportAuthMiddleware, getLatencyMetrics);

// Get cache performance metrics
// GET /api/matches/monitoring/cache
router.get('/monitoring/cache', supportAuthMiddleware, getCachePerformance);

// Get match success rate monitoring
// GET /api/matches/monitoring/match-success?timeWindow=24
router.get('/monitoring/match-success', supportAuthMiddleware, getMatchSuccessMonitoring);

// Get user engagement analytics (aggregated, anonymized)
// GET /api/matches/monitoring/engagement?timeWindow=24
router.get('/monitoring/engagement', supportAuthMiddleware, getUserEngagementAnalytics);

// Export metrics for external monitoring systems (Prometheus, etc.)
// GET /api/matches/monitoring/export?format=json|prometheus
router.get('/monitoring/export', supportAuthMiddleware, exportMetrics);

// ADMIN-ONLY ENDPOINTS (System administrators only)
// Reset circuit breakers (emergency use)
// POST /api/matches/admin/circuit-breakers/reset
router.post('/admin/circuit-breakers/reset', adminAuthMiddleware, resetCircuitBreakers);

export default router;