import express from 'express';
import { NotificationService } from '../services/notifications/core/notificationService';
import authenticateToken from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import { encryptedNotificationService } from '../services/security/e2e/encryptedNotificationService';

const router = express.Router();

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
router.post('/register-token', authenticateToken, async (req, res) => {
  try {
    const { fcmToken, deviceType } = req.body;
    const userId = (req as any).user.id;
    
    if (!fcmToken || !deviceType) {
      return res.status(400).json({
        success: false,
        message: 'Missing fcmToken or deviceType'
      });
    }

    const result = await NotificationService.registerToken(userId, fcmToken, deviceType);
    
    res.json({
      success: true,
      message: 'FCM token registered successfully',
      data: {
        id: result._id,
        deviceType: result.deviceType,
        isActive: result.isActive
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to register token',
      error: (error as any).message
    });
  }
});

// Send test notification
router.post('/send-test', authenticateToken, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { type = 'new_message', data = {} } = req.body;
    
    const templates = NotificationService.getNotificationTemplates();
    const notification = (templates as any)[type](data);
    
    const result = await NotificationService.sendToUser({
      ...notification,
      userId
    });
    
    res.json({
      success: true,
      message: 'Test notification sent',
      result: {
        successCount: result.success,
        failureCount: result.failure
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to send notification',
      error: (error as any).message
    });
  }
});

// Send encrypted test notification
router.post('/send-encrypted-test', authenticateToken, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { toUserId, type = 'new_message', title = 'Encrypted Test', body = 'This is an encrypted test notification', data = {} } = req.body;
    
    if (!toUserId) {
      return res.status(400).json({
        success: false,
        message: 'toUserId is required'
      });
    }

    const result = await encryptedNotificationService.sendEncryptedNotification(
      userId,
      toUserId,
      type,
      title,
      body,
      data
    );
    
    res.json({
      success: result.success,
      message: result.success ? 'Encrypted test notification sent' : 'Failed to send encrypted notification',
      data: {
        notificationId: result.notificationId,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to send encrypted notification',
      error: (error as any).message
    });
  }
});

export default router;