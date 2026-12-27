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

const router = Router();

// All match routes require authentication
router.use(authMiddleware);

// Get AI-recommended profiles
router.get('/recommendations', getRecommendedProfiles);

// Swipe on a profile
router.post('/swipe/:targetUserId', swipeProfile);

// Get user's matches
router.get('/', getUserMatches);

// Get users who liked you
router.get('/likes', getUserLikes);

// Get swipe history
router.get('/history', getSwipeHistory);

// Unmatch with a user
router.delete('/:targetUserId', unmatchUser);

// Get match statistics
router.get('/stats', getMatchStats);

// Get fatigue status
router.get('/fatigue', getFatigueStatus);

// Reset fatigue (for testing or admin purposes)
router.post('/fatigue/reset', resetFatigue);

// Get discovery profiles
router.get('/discovery', getDiscoveryProfiles);

// Record category interaction
router.post('/discovery/interaction', recordCategoryInteraction);

// Get category relevance scores
router.get('/discovery/relevance', getCategoryRelevanceScores);

// Discovery reset management
router.post('/discovery/reset', triggerDiscoveryReset);
router.get('/discovery/reset/status', getDiscoveryResetStatus);

// Get perfect matches
router.get('/perfect', getPerfectMatches);

// Submit user feedback
router.post('/feedback', submitMatchFeedback);

// Get advanced filter suggestions
router.get('/filters/suggestions', getFilterSuggestions);

// Clear recommendation cache
router.post('/cache/clear', clearRecommendationCache);

// Health check
router.get('/health', getServiceHealth);

// User-level monitoring
router.get('/analytics', getMatchAnalytics);

// Support/developer monitoring
router.get('/monitoring/dashboard', getPerformanceDashboard);
router.get('/monitoring/latency', getLatencyMetrics);
router.get('/monitoring/cache', getCachePerformance);
router.get('/monitoring/match-success', getMatchSuccessMonitoring);
router.get('/monitoring/engagement', getUserEngagementAnalytics);
router.get('/monitoring/export', exportMetrics);

// Admin-only endpoints
router.post('/admin/circuit-breakers/reset', resetCircuitBreakers);

export default router;
