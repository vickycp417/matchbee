import { Request, Response } from 'express';
import { encryptedChatService } from '../services/security/e2e/encryptedChatService';
import { getChatByMatchIdService } from '../services/core/chat/chatService';

/**
 * Enhanced chat controller with E2E encryption support
 */

/**
 * Send an encrypted message
 */
export const sendEncryptedMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { chatId } = req.params;
    const { content, messageType = "text", recipientId, metadata } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ 
        success: false,
        message: "Message content is required" 
      });
    }

    if (!recipientId) {
      return res.status(400).json({ 
        success: false,
        message: "Recipient ID is required for encrypted messaging" 
      });
    }

    if (content.length > 1000) {
      return res.status(400).json({ 
        success: false,
        message: "Message too long (max 1000 characters)" 
      });
    }

    const result = await encryptedChatService.sendEncryptedMessage(
      chatId,
      userId,
      recipientId,
      content,
      messageType,
      metadata
    );

    // Gamification integration (same as regular chat)
    let gamificationData = {};
    try {
      const { matchIntegrationService } = await import('../services/gamification/integration/matchIntegrationService');
      await matchIntegrationService.initialize();
      
      const messageCount = result.chat?.messages?.length || 0;
      const userMessageCount = result.chat?.messages?.filter((msg: any) => msg.senderId.toString() === userId).length || 0;
      const messageTypeForGamification = userMessageCount <= 1 ? 'first' : 'reply';
      const mode = result.chat?.mode || 'swipesizzle';
      
      if (recipientId) {
        const gamificationResult = await matchIntegrationService.handleMessageSent(
          userId,
          recipientId,
          messageTypeForGamification,
          mode
        );
        
        if (gamificationResult.pointsAwarded > 0) {
          gamificationData = {
            pointsAwarded: gamificationResult.pointsAwarded,
            notifications: gamificationResult.notifications,
            challengeProgress: gamificationResult.challengeProgress
          };
        }
      }
    } catch (gamificationError) {
      console.warn('Gamification processing failed for encrypted message:', gamificationError);
    }

    res.status(200).json({
      success: true,
      message: "Encrypted message sent successfully",
      data: {
        message: result.message,
        chat: result.chat,
        encryptionStatus: result.encryptionStatus,
        gamification: gamificationData
      }
    });
  } catch (error: any) {
    console.error('Send encrypted message error:', error);
    const status = error.message.includes("not authorized")
      ? 403
      : error.message.includes("not found")
      ? 404
      : 500;
    
    res.status(status).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Get encrypted chat history
 */
export const getEncryptedChatHistory = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { chatId } = req.params;
    const { page, limit, otherUserId } = req.query;

    if (!otherUserId) {
      return res.status(400).json({ 
        success: false,
        message: "Other user ID is required for encrypted chat history" 
      });
    }

    const result = await encryptedChatService.getEncryptedChatHistory(
      chatId,
      userId,
      otherUserId as string,
      page ? parseInt(page as string) : 1,
      limit ? parseInt(limit as string) : 50
    );

    res.status(200).json({
      success: true,
      message: "Encrypted chat history retrieved successfully",
      data: result
    });
  } catch (error: any) {
    console.error('Get encrypted chat history error:', error);
    const status = error.message.includes("not authorized")
      ? 403
      : error.message.includes("not found")
      ? 404
      : 500;

    res.status(status).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Send encrypted image message
 */
export const sendEncryptedImageMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { chatId } = req.params;
    const { recipientId, caption } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ 
        success: false,
        message: "Image file is required" 
      });
    }

    if (!recipientId) {
      return res.status(400).json({ 
        success: false,
        message: "Recipient ID is required for encrypted messaging" 
      });
    }

    const result = await encryptedChatService.sendEncryptedImageMessage(
      chatId,
      userId,
      recipientId,
      file.buffer,
      file.originalname,
      caption
    );

    res.status(200).json({
      success: true,
      message: "Encrypted image message sent successfully",
      data: {
        message: result.message,
        chat: result.chat,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    console.error('Send encrypted image message error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Send encrypted voice message
 */
export const sendEncryptedVoiceMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { chatId } = req.params;
    const { recipientId, duration } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ 
        success: false,
        message: "Voice file is required" 
      });
    }

    if (!recipientId) {
      return res.status(400).json({ 
        success: false,
        message: "Recipient ID is required for encrypted messaging" 
      });
    }

    const result = await encryptedChatService.sendEncryptedVoiceMessage(
      chatId,
      userId,
      recipientId,
      file.buffer,
      file.originalname,
      duration ? parseInt(duration) : undefined
    );

    res.status(200).json({
      success: true,
      message: "Encrypted voice message sent successfully",
      data: {
        message: result.message,
        chat: result.chat,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    console.error('Send encrypted voice message error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Enable E2E encryption for a chat
 */
export const enableChatEncryption = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { chatId } = req.params;
    const { otherUserId } = req.body;

    if (!otherUserId) {
      return res.status(400).json({ 
        success: false,
        message: "Other user ID is required" 
      });
    }

    const result = await encryptedChatService.enableEncryption(chatId, userId, otherUserId);

    res.status(200).json({
      success: result.success,
      message: result.message,
      data: {
        sessionId: result.sessionId
      }
    });
  } catch (error: any) {
    console.error('Enable chat encryption error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Disable E2E encryption for a chat
 */
export const disableChatEncryption = async (req: Request, res: Response) => {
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

    const result = await encryptedChatService.disableEncryption(sessionId);

    res.status(200).json({
      success: result.success,
      message: result.message
    });
  } catch (error: any) {
    console.error('Disable chat encryption error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Get encryption status for a chat
 */
export const getChatEncryptionStatus = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "User not authenticated" 
      });
    }

    const { chatId } = req.params;
    const { otherUserId } = req.query;

    if (!otherUserId) {
      return res.status(400).json({ 
        success: false,
        message: "Other user ID is required" 
      });
    }

    const status = await encryptedChatService.getEncryptionStatus(
      chatId,
      userId,
      otherUserId as string
    );

    res.status(200).json({
      success: true,
      message: "Encryption status retrieved successfully",
      data: status
    });
  } catch (error: any) {
    console.error('Get chat encryption status error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

/**
 * Rotate encryption keys for a chat
 */
export const rotateChatEncryptionKeys = async (req: Request, res: Response) => {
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

    const result = await encryptedChatService.rotateEncryptionKeys(sessionId);

    res.status(200).json({
      success: result.success,
      message: result.message
    });
  } catch (error: any) {
    console.error('Rotate chat encryption keys error:', error);
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};