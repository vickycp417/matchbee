import { Request, Response } from 'express';
import { encryptedNotificationService } from '../services/security/e2e/encryptedNotificationService';

/**
 * Enhanced notification controller with E2E encryption support
 */

/**
 * Send encrypted notification
 */
export const sendEncryptedNotification = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { toUserId, type, title, body, data } = req.body;

    if (!toUserId || !type || !title || !body) {
      return res.status(400).json({ 
        success: false,
        message: "Missing required fields: toUserId, type, title, body" 
      });
    }

    const result = await encryptedNotificationService.sendEncryptedNotification(
      userId,
      toUserId,
      type,
      title,
      body,
      data || {}
    );

    res.status(200).json({
      success: result.success,
      message: result.success ? "Encrypted notification sent successfully" : "Failed to send encrypted notification",
      data: {
        notificationId: result.notificationId,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    console.error('Send encrypted notification error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Decrypt notification
 */
export const decryptNotification = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { encryptedPayload, fromUserId } = req.body;

    if (!encryptedPayload || !fromUserId) {
      return res.status(400).json({ 
        success: false,
        message: "Missing required fields: encryptedPayload, fromUserId" 
      });
    }

    const decryptedNotification = await encryptedNotificationService.decryptNotification(
      userId,
      encryptedPayload,
      fromUserId
    );

    res.status(200).json({
      success: true,
      message: "Notification decrypted successfully",
      data: decryptedNotification
    });
  } catch (error: any) {
    console.error('Decrypt notification error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Send encrypted match notification
 */
export const sendEncryptedMatchNotification = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { toUserId, matchData } = req.body;

    if (!toUserId || !matchData) {
      return res.status(400).json({ 
        success: false,
        message: "Missing required fields: toUserId, matchData" 
      });
    }

    const result = await encryptedNotificationService.sendEncryptedMatchNotification(
      userId,
      toUserId,
      matchData
    );

    res.status(200).json({
      success: result.success,
      message: result.success ? "Encrypted match notification sent successfully" : "Failed to send encrypted match notification",
      data: {
        notificationId: result.notificationId,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    console.error('Send encrypted match notification error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Send encrypted message notification
 */
export const sendEncryptedMessageNotification = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { toUserId, messageData } = req.body;

    if (!toUserId || !messageData) {
      return res.status(400).json({ 
        success: false,
        message: "Missing required fields: toUserId, messageData" 
      });
    }

    const result = await encryptedNotificationService.sendEncryptedMessageNotification(
      userId,
      toUserId,
      messageData
    );

    res.status(200).json({
      success: result.success,
      message: result.success ? "Encrypted message notification sent successfully" : "Failed to send encrypted message notification",
      data: {
        notificationId: result.notificationId,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    console.error('Send encrypted message notification error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Send encrypted like notification
 */
export const sendEncryptedLikeNotification = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { toUserId, likeData } = req.body;

    if (!toUserId || !likeData) {
      return res.status(400).json({ 
        success: false,
        message: "Missing required fields: toUserId, likeData" 
      });
    }

    const result = await encryptedNotificationService.sendEncryptedLikeNotification(
      userId,
      toUserId,
      likeData
    );

    res.status(200).json({
      success: result.success,
      message: result.success ? "Encrypted like notification sent successfully" : "Failed to send encrypted like notification",
      data: {
        notificationId: result.notificationId,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    console.error('Send encrypted like notification error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Get notification encryption status
 */
export const getNotificationEncryptionStatus = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { otherUserId } = req.query;

    if (!otherUserId) {
      return res.status(400).json({ 
        success: false,
        message: "Other user ID is required" 
      });
    }

    const status = await encryptedNotificationService.getNotificationEncryptionStatus(
      userId,
      otherUserId as string
    );

    res.status(200).json({
      success: true,
      message: "Notification encryption status retrieved successfully",
      data: status
    });
  } catch (error: any) {
    console.error('Get notification encryption status error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Enable notification encryption
 */
export const enableNotificationEncryption = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { otherUserId } = req.body;

    if (!otherUserId) {
      return res.status(400).json({ 
        success: false,
        message: "Other user ID is required" 
      });
    }

    const result = await encryptedNotificationService.enableNotificationEncryption(
      userId,
      otherUserId
    );

    res.status(200).json({
      success: result.success,
      message: result.message,
      data: {
        sessionId: result.sessionId
      }
    });
  } catch (error: any) {
    console.error('Enable notification encryption error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Disable notification encryption
 */
export const disableNotificationEncryption = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { sessionId } = req.params;

    if (!sessionId) {
      return res.status(400).json({ 
        success: false,
        message: "Session ID is required" 
      });
    }

    const result = await encryptedNotificationService.disableNotificationEncryption(sessionId);

    res.status(200).json({
      success: result.success,
      message: result.message
    });
  } catch (error: any) {
    console.error('Disable notification encryption error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Get encrypted notification service statistics
 */
export const getEncryptedNotificationStats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const stats = encryptedNotificationService.getStats();

    res.status(200).json({
      success: true,
      message: "Encrypted notification statistics retrieved successfully",
      data: stats
    });
  } catch (error: any) {
    console.error('Get encrypted notification stats error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};