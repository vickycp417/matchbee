import { Router } from 'express';
import { NotificationController } from '../controllers/notificationController';
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import {
  sendEncryptedNotification,
  decryptNotification,
  sendEncryptedMatchNotification,
  sendEncryptedMessageNotification,
  sendEncryptedLikeNotification,
  getNotificationEncryptionStatus,
  enableNotificationEncryption,
  disableNotificationEncryption,
  getEncryptedNotificationStats
} from '../controllers/encryptedNotificationController';

const router = Router();

// All notification routes require authentication
router.use(authMiddleware);

// Apply API encryption middleware to all notification routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // Encrypt all notification routes
  skipMethods: ['OPTIONS']
}));

// Add encryption headers
router.use(addEncryptionHeaders());

// Register FCM token
router.post('/register-token', NotificationController.registerToken);

// Get notification settings
router.get('/settings', NotificationController.getSettings);

// Update notification settings
router.put('/settings', NotificationController.updateSettings);

// Get notification history
router.get('/history', NotificationController.getHistory);

// Mark notification as opened
router.patch('/:notificationId/opened', NotificationController.markAsOpened);

// Get notification statistics
router.get('/stats', NotificationController.getStats);

// Debug tokens for a user
router.get('/debug-tokens', NotificationController.debugTokens);

// Reactivate all tokens for debugging (development only)
router.post('/reactivate-tokens', NotificationController.reactivateTokens);

// Clear all tokens for debugging (development only)
router.post('/clear-tokens', NotificationController.clearTokens);

// Test notification (for development)
router.post('/test', NotificationController.testNotification);

// ============================================================================
// E2E ENCRYPTED NOTIFICATION ENDPOINTS
// ============================================================================

// Send encrypted notification
// POST /api/notification/encrypted/send
// Body: { "toUserId": "user_id", "type": "new_message", "title": "Title", "body": "Body", "data": {} }
router.post('/encrypted/send', sendEncryptedNotification);

// Decrypt notification
// POST /api/notification/encrypted/decrypt
// Body: { "encryptedPayload": {...}, "fromUserId": "user_id" }
router.post('/encrypted/decrypt', decryptNotification);

// Send encrypted match notification
// POST /api/notification/encrypted/match
// Body: { "toUserId": "user_id", "matchData": {...} }
router.post('/encrypted/match', sendEncryptedMatchNotification);

// Send encrypted message notification
// POST /api/notification/encrypted/message
// Body: { "toUserId": "user_id", "messageData": {...} }
router.post('/encrypted/message', sendEncryptedMessageNotification);

// Send encrypted like notification
// POST /api/notification/encrypted/like
// Body: { "toUserId": "user_id", "likeData": {...} }
router.post('/encrypted/like', sendEncryptedLikeNotification);

// Get notification encryption status
// GET /api/notification/encrypted/status?otherUserId=user_id
router.get('/encrypted/status', getNotificationEncryptionStatus);

// Enable notification encryption
// POST /api/notification/encrypted/enable
// Body: { "otherUserId": "user_id" }
router.post('/encrypted/enable', enableNotificationEncryption);

// Disable notification encryption
// DELETE /api/notification/encrypted/:sessionId/disable
router.delete('/encrypted/:sessionId/disable', disableNotificationEncryption);

// Get encrypted notification statistics
// GET /api/notification/encrypted/stats
router.get('/encrypted/stats', getEncryptedNotificationStats);

export default router;