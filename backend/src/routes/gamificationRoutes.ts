import { Router } from 'express';
import authenticateToken from '../middleware/auth';
import { gamificationController } from '../controllers/gamificationController';
import { challengeController } from '../controllers/challengeController';
import { quizController } from '../controllers/quizController';
import { emergencySwipeController } from '../controllers/emergencySwipeController';
import * as gamificationAdminController from '../controllers/gamificationAdminController';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import { preventFraud, rateLimit, accountManagement } from '../middleware/security/fraudPreventionMiddleware';
import { 
  preventPointsEarningFraud, 
  preventPointsSpendingFraud, 
  gamificationRateLimit, 
  gamificationAccountManagement 
} from '../middleware/security/gamificationFraudMiddleware';

const router = Router();

// Apply security middleware to all gamification routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: ['/health'],
  skipMethods: ['OPTIONS']
}));

// Apply authentication middleware to all gamification routes
router.use(authenticateToken);

// Apply gamification-specific fraud prevention middleware
router.use((req, res, next) => gamificationAccountManagement(req as any, res, next));
router.use((req, res, next) => gamificationRateLimit(req as any, res, next));

// Apply specialized fraud prevention for specific routes
router.use('/login-reward', (req, res, next) => preventPointsEarningFraud(req as any, res, next));
router.use('/check-weekly-milestones', (req, res, next) => preventPointsEarningFraud(req as any, res, next));
router.use('/challenges/:challengeId/complete', (req, res, next) => preventPointsEarningFraud(req as any, res, next));
router.use('/quiz/:quizId/answer', (req, res, next) => preventPointsEarningFraud(req as any, res, next));
router.use('/emergency-swipes/watch-ad', (req, res, next) => preventPointsEarningFraud(req as any, res, next));
router.use('/emergency-swipes/mini-challenge', (req, res, next) => preventPointsEarningFraud(req as any, res, next));
router.use('/emergency-swipes/upload-content', (req, res, next) => preventPointsEarningFraud(req as any, res, next));
router.use('/emergency-swipes/refer-friend', (req, res, next) => preventPointsEarningFraud(req as any, res, next));
router.use('/purchase-swipes', (req, res, next) => preventPointsSpendingFraud(req as any, res, next));

// ============================================================================
// MAIN GAMIFICATION ROUTES
// ============================================================================

// Dashboard and overview
router.get('/dashboard', gamificationController.getDashboard.bind(gamificationController));
router.get('/balance', gamificationController.getBalance.bind(gamificationController));
router.get('/streaks', gamificationController.getStreaks.bind(gamificationController));
router.get('/swipes', gamificationController.getSwipeInfo.bind(gamificationController));

// Points and transactions
router.get('/transactions', gamificationController.getTransactionHistory.bind(gamificationController));
router.post('/purchase-swipes', gamificationController.purchaseSwipes.bind(gamificationController));

// Activity rewards
router.post('/login-reward', gamificationController.awardLoginReward.bind(gamificationController));

// Weekly progress and milestones
router.get('/weekly-progress', gamificationController.getWeeklyProgress.bind(gamificationController));
router.post('/check-weekly-milestones', gamificationController.checkWeeklyMilestones.bind(gamificationController));

// ============================================================================
// CHALLENGE ROUTES
// ============================================================================

// Challenge management
router.get('/challenges', challengeController.getUserChallenges.bind(challengeController));
router.get('/challenges/streak', challengeController.getChallengeStreak.bind(challengeController));
router.get('/challenges/stats', challengeController.getChallengeStats.bind(challengeController));
router.get('/challenges/templates', challengeController.getChallengeTemplates.bind(challengeController));

// Challenge generation
router.post('/challenges/generate-daily', challengeController.generateDailyChallenges.bind(challengeController));
router.post('/challenges/generate-weekly', challengeController.generateWeeklyChallenges.bind(challengeController));

// Challenge progress and completion
router.put('/challenges/:challengeId/progress', challengeController.updateChallengeProgress.bind(challengeController));
router.post('/challenges/:challengeId/complete', challengeController.completeChallenge.bind(challengeController));
router.post('/challenges/track-action', challengeController.trackAction.bind(challengeController));

// ============================================================================
// QUIZ ROUTES
// ============================================================================

// Daily quiz
router.get('/quiz/daily', quizController.getDailyQuiz.bind(quizController));
router.get('/quiz/status', quizController.getQuizStatus.bind(quizController));
router.post('/quiz/generate', quizController.generateQuiz.bind(quizController));

// Quiz interaction
router.post('/quiz/:quizId/answer', quizController.submitAnswer.bind(quizController));
router.post('/quiz/:quizId/skip', quizController.skipQuiz.bind(quizController));

// Quiz history and stats
router.get('/quiz/streak', quizController.getQuizStreak.bind(quizController));
router.get('/quiz/history', quizController.getQuizHistory.bind(quizController));
router.get('/quiz/stats', quizController.getQuizStats.bind(quizController));

// Admin/maintenance
router.post('/quiz/cleanup', quizController.cleanupExpiredQuizzes.bind(quizController));

// ============================================================================
// EMERGENCY SWIPE ROUTES
// ============================================================================

// Emergency options
router.get('/emergency-swipes/options', emergencySwipeController.getEmergencyOptions.bind(emergencySwipeController));
router.get('/emergency-swipes/limits', emergencySwipeController.getUsageLimits.bind(emergencySwipeController));
router.get('/emergency-swipes/stats', emergencySwipeController.getEmergencyStats.bind(emergencySwipeController));

// Emergency swipe methods
router.post('/emergency-swipes/watch-ad', emergencySwipeController.watchAdForSwipes.bind(emergencySwipeController));
router.post('/emergency-swipes/mini-challenge', emergencySwipeController.completeMiniChallenge.bind(emergencySwipeController));
router.post('/emergency-swipes/upload-content', emergencySwipeController.uploadContentForSwipes.bind(emergencySwipeController));
router.post('/emergency-swipes/refer-friend', emergencySwipeController.referFriendForSwipes.bind(emergencySwipeController));

// ============================================================================
// ADMIN ROUTES (require admin authentication)
// ============================================================================

// System statistics and management
router.get('/admin/stats', gamificationAdminController.getGamificationOverview);
router.post('/admin/migrate', gamificationAdminController.bulkGamificationOperations);
router.post('/admin/reset-swipes', gamificationAdminController.resetUserGamification);
router.post('/admin/cleanup-quizzes', gamificationAdminController.getGamificationHealthCheck);

// User management
router.get('/admin/user/:userId', gamificationAdminController.getUserGamificationDetails);
router.post('/admin/award-points', gamificationAdminController.awardPointsToUser);
router.get('/admin/leaderboard', gamificationAdminController.getGamificationLeaderboard);

export default router;