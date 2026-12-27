import { Router } from 'express';
import { EmergencySwipeController } from '../controllers/emergencySwipeController';
import authenticateToken from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = Router();
const emergencySwipeController = new EmergencySwipeController();

// Initialize the controller
emergencySwipeController.initialize().catch(console.error);

// Apply security middleware to all routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  requireEncryption: false // Allow non-encrypted requests for emergency features
}));

/**
 * Emergency Swipe Routes
 * All routes require authentication
 */

// Get available emergency options
router.get('/options', authenticateToken, (req, res) => {
  emergencySwipeController.getEmergencyOptions(req, res);
});

// Get usage limits
router.get('/limits', authenticateToken, (req, res) => {
  emergencySwipeController.getUsageLimits(req, res);
});

// Watch ad for swipes
router.post('/watch-ad', authenticateToken, (req, res) => {
  emergencySwipeController.watchAdForSwipes(req, res);
});

// Complete mini-challenge for swipes
router.post('/mini-challenge', authenticateToken, (req, res) => {
  emergencySwipeController.completeMiniChallenge(req, res);
});

// Upload content for swipes
router.post('/upload-content', authenticateToken, (req, res) => {
  emergencySwipeController.uploadContentForSwipes(req, res);
});

// Refer friend for swipes
router.post('/refer-friend', authenticateToken, (req, res) => {
  emergencySwipeController.referFriendForSwipes(req, res);
});

// Get emergency swipe statistics
router.get('/stats', authenticateToken, (req, res) => {
  emergencySwipeController.getEmergencyStats(req, res);
});

export default router;