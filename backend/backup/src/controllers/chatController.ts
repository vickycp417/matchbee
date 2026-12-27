import { Request, Response } from "express";
import Chat from "../models/Chat";
import {
  createChatRoomService,
  sendMessageService,
  getChatHistoryService,
  generateAISuggestionsService,
  markMessagesAsSeenService,
  getUserChatsService,
  deleteChatService,
  getChatByMatchIdService,
  getUserChatsByModeService,
  getAllUserChatsService,
  sendImageMessageService,
  sendVoiceMessageService,
  getNinjaChatsService,
  getNinjaChatHistoryService,
  canSeeFullProfileInNinjaService,
} from "../services/core/chat/chatService";

// Create or get chat room for a match
export const createOrGetChatRoom = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { matchId } = req.params;
    if (!matchId) {
      return res.status(400).json({ message: "Match ID is required" });
    }

    const chat = await getChatByMatchIdService(matchId, userId);

    res.status(200).json({
      message: "Chat room ready",
      chat,
    });
  } catch (error: any) {
    const status = error.message.includes("Invalid match") ? 400 : 500;
    res.status(status).json({ message: error.message });
  }
};

// Send a message in chat
export const sendMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    const { content, messageType = "text" } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ message: "Message content is required" });
    }

    if (content.length > 1000) {
      return res
        .status(400)
        .json({ message: "Message too long (max 1000 characters)" });
    }

    const result = await sendMessageService(
      chatId,
      userId,
      content,
      messageType
    );

    // Gamification integration for message sending
    let gamificationData = {};
    try {
      const { matchIntegrationService } = await import('../services/gamification/integration/matchIntegrationService');
      await matchIntegrationService.initialize();
      
      // Determine if this is a first message or reply based on message count
      const messageCount = result.chat?.messages?.length || 0;
      const userMessageCount = result.chat?.messages?.filter((msg: any) => msg.senderId.toString() === userId).length || 0;
      const messageType = userMessageCount <= 1 ? 'first' : 'reply';
      const mode = result.chat?.mode || 'swipesizzle'; // Get mode from chat or default to swipesizzle
      
      // Find the recipient (other participant)
      const recipientId = result.chat?.participants?.find((p: any) => p._id?.toString() !== userId)?._id?.toString() ||
                         result.chat?.participants?.find((p: any) => p.toString() !== userId)?.toString();
      
      if (recipientId) {
        const gamificationResult = await matchIntegrationService.handleMessageSent(
          userId,
          recipientId,
          messageType,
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
      console.warn('Gamification processing failed for message sending:', gamificationError);
      // Don't fail the message sending if gamification fails
    }

    res.status(200).json({
      ...result,
      message: "Message sent successfully",
      gamification: gamificationData
    });
  } catch (error: any) {
    const status = error.message.includes("not authorized")
      ? 403
      : error.message.includes("not found")
      ? 404
      : 500;
    res.status(status).json({ message: error.message });
  }
};

// Get chat history with pagination
export const getChatHistory = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    const { page, limit, anonymous } = req.query;

    // Support ninja anonymity through query parameter
    const applyAnonymity = anonymous === 'true';

    const result = await getChatHistoryService(
      chatId,
      userId,
      page ? parseInt(page as string) : 1,
      limit ? parseInt(limit as string) : 50,
      { applyAnonymity }
    );

    res.status(200).json({
      message: "Chat history retrieved successfully",
      ...result,
    });
  } catch (error: any) {
    const status = error.message.includes("not authorized")
      ? 403
      : error.message.includes("not found")
      ? 404
      : 500;
    res.status(status).json({ message: error.message });
  }
};

// Generate AI wingman suggestions
export const generateAISuggestions = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    const { slashMessage } = req.body;

    if (!slashMessage || !slashMessage.startsWith("/")) {
      return res.status(400).json({
        message: "Invalid slash command. Use format: /😉 your message",
      });
    }

    const result = await generateAISuggestionsService(
      chatId,
      userId,
      slashMessage
    );

    res.status(200).json({
      message: "AI suggestions generated successfully",
      ...result,
    });
  } catch (error: any) {
    const status = error.message.includes("not authorized")
      ? 403
      : error.message.includes("not found")
      ? 404
      : error.message.includes("Invalid slash command")
      ? 400
      : 500;
    res.status(status).json({ message: error.message });
  }
};

// Mark messages as seen
export const markMessagesAsSeen = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;

    const result = await markMessagesAsSeenService(chatId, userId);

    res.status(200).json({
      message: "Messages marked as seen",
      ...result,
    });
  } catch (error: any) {
    const status = error.message.includes("not authorized")
      ? 403
      : error.message.includes("not found")
      ? 404
      : 500;
    res.status(status).json({ message: error.message });
  }
};

// Get all user's chats (mode parameter required)
export const getUserChats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    // Get mode from query parameters - NOW REQUIRED
    const { mode } = req.query;
    const validModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
    
    // Mode is now required
    if (!mode) {
      return res.status(400).json({ 
        message: "Mode parameter is required. Valid modes are: swipeSizzle, ninja, backdoor, roam" 
      });
    }
    
    // Validate mode
    if (!validModes.includes(mode as string)) {
      return res.status(400).json({ 
        message: "Invalid mode. Valid modes are: swipeSizzle, ninja, backdoor, roam" 
      });
    }

    // Handle ninja-specific options
    const acceptedOnly = req.query.acceptedOnly === 'true';
    const applyAnonymity = req.query.anonymous === 'true' || mode === 'ninja';

    const chats = await getUserChatsService(userId, mode as any, {
      acceptedOnly,
      applyAnonymity
    });

    res.status(200).json({
      message: `User chats retrieved successfully for ${mode} mode`,
      chats,
      count: chats.length,
      mode: mode,
      ...(mode === 'ninja' && {
        acceptedOnly,
        applyAnonymity
      })
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Delete/deactivate a chat
export const deleteChat = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;

    const result = await deleteChatService(chatId, userId);

    res.status(200).json(result);
  } catch (error: any) {
    const status = error.message.includes("not authorized")
      ? 403
      : error.message.includes("not found")
      ? 404
      : 500;
    res.status(status).json({ message: error.message });
  }
};

// Get supported emojis for AI suggestions
export const getSupportedEmojis = async (req: Request, res: Response) => {
  try {
    const { getSupportedEmojis } = await import("../services/ai/wingman/aiWingmanService");
    const emojis = getSupportedEmojis();

    res.status(200).json({
      message: "Supported emojis retrieved successfully",
      emojis: emojis.map((e) => ({
        emoji: e.emoji,
        mood: e.mood,
        tone: e.tone,
        example: `/${e.emoji} you're amazing`,
      })),
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Get user chats by specific mode
export const getUserChatsByMode = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode } = req.params;
    const validModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
    
    if (!validModes.includes(mode)) {
      return res.status(400).json({ 
        message: "Invalid mode. Valid modes are: swipeSizzle, ninja, backdoor, roam" 
      });
    }

    const chats = await getUserChatsByModeService(userId, mode as any);

    res.status(200).json({
      message: `Chats retrieved successfully for ${mode} mode`,
      chats,
      count: chats.length,
      mode,
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Get all user chats across all modes
export const getAllUserChats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const result = await getAllUserChatsService(userId);

    res.status(200).json({
      message: "All user chats retrieved successfully",
      ...result,
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Send image message
export const sendImageMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    const { caption } = req.body;
    const imageFile = req.file;

    if (!imageFile) {
      return res.status(400).json({ message: "Image file is required" });
    }

    // Validate file size (additional check)
    if (imageFile.size > 10 * 1024 * 1024) { // 10MB
      return res.status(400).json({ message: "Image file too large (max 10MB)" });
    }

    const result = await sendImageMessageService(
      chatId,
      userId,
      imageFile,
      caption || ''
    );

    res.status(200).json({
      ...result,
      message: "Image message sent successfully"
    });
  } catch (error: any) {
    const status = error.message.includes("not authorized")
      ? 403
      : error.message.includes("not found")
      ? 404
      : error.message.includes("upload")
      ? 400
      : 500;
    res.status(status).json({ message: error.message });
  }
};

// Send voice message
export const sendVoiceMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    const voiceFile = req.file;

    if (!voiceFile) {
      return res.status(400).json({ message: "Voice file is required" });
    }

    // Validate file size (additional check)
    if (voiceFile.size > 25 * 1024 * 1024) { // 25MB
      return res.status(400).json({ message: "Voice file too large (max 25MB)" });
    }

    const result = await sendVoiceMessageService(
      chatId,
      userId,
      voiceFile
    );

    res.status(200).json({
      ...result,
      message: "Voice message sent successfully"
    });
  } catch (error: any) {
    const status = error.message.includes("not authorized")
      ? 403
      : error.message.includes("not found")
      ? 404
      : error.message.includes("upload")
      ? 400
      : 500;
    res.status(status).json({ message: error.message });
  }
};

// Debug endpoint to get detailed chat with all media info
export const getDetailedChatInfo = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    
    const chat = await Chat.findById(chatId)
      .populate('messages.senderId', 'name profilePictures')
      .populate('participants', 'name profilePictures');

    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    // Verify user is participant
    if (!chat.participants.some((p: any) => p._id.toString() === userId)) {
      return res.status(403).json({ message: "User not authorized to view this chat" });
    }

    // Get detailed message info including media
    const detailedMessages = chat.messages.map((msg: any) => ({
      _id: msg._id,
      senderId: msg.senderId,
      content: msg.content,
      messageType: msg.messageType,
      timestamp: msg.timestamp,
      status: msg.status,
      mediaUrl: msg.mediaUrl || null,
      mediaPublicId: msg.mediaPublicId || null,
      imageWidth: msg.imageWidth || null,
      imageHeight: msg.imageHeight || null,
      voiceDuration: msg.voiceDuration || null,
      voiceFormat: msg.voiceFormat || null,
      isAISuggestion: msg.isAISuggestion || false,
      originalPrompt: msg.originalPrompt || null
    }));

    res.status(200).json({
      message: "Detailed chat info retrieved",
      chat: {
        _id: chat._id,
        matchId: chat.matchId,
        participants: chat.participants,
        mode: chat.mode,
        isActive: chat.isActive,
        lastMessage: chat.lastMessage,
        totalMessages: chat.messages.length,
        mediaMessages: chat.messages.filter(m => ['image', 'voice'].includes(m.messageType)).length
      },
      messages: detailedMessages,
      mediaMessages: detailedMessages.filter(m => ['image', 'voice'].includes(m.messageType))
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// ============================================================================
// NINJA MODE CHAT CONTROLLERS (Migrated from NinjaController)
// ============================================================================

// Get ninja chats (only accepted chats with anonymity)
export const getNinjaChats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: "User not authenticated" 
      });
    }

    const chats = await getNinjaChatsService(userId);

    res.status(200).json({
      success: true,
      message: "Ninja chats retrieved successfully",
      data: chats
    });
  } catch (error: any) {
    console.error('Error getting ninja chats:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || "Failed to get ninja chats" 
    });
  }
};

// Get ninja chat history with anonymity handling
export const getNinjaChatHistory = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: "User not authenticated" 
      });
    }

    const { chatId } = req.params;
    if (!chatId) {
      return res.status(400).json({ 
        success: false, 
        message: "Chat ID is required" 
      });
    }

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    const result = await getNinjaChatHistoryService(userId, chatId, page, limit);

    res.status(200).json({
      success: true,
      message: "Ninja chat history retrieved successfully",
      data: result
    });
  } catch (error: any) {
    console.error('Error getting ninja chat history:', error);
    const status = error.message.includes('not found') || error.message.includes('not authorized') ? 404 : 500;
    res.status(status).json({ 
      success: false, 
      message: error.message || "Failed to get ninja chat history" 
    });
  }
};

// Check if user can see full profile in ninja mode
export const canSeeFullProfileInNinja = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false, 
        message: "User not authenticated" 
      });
    }

    const { targetUserId } = req.params;
    if (!targetUserId) {
      return res.status(400).json({ 
        success: false, 
        message: "Target user ID is required" 
      });
    }

    const canSee = await canSeeFullProfileInNinjaService(userId, targetUserId);

    res.status(200).json({
      success: true,
      message: "Profile visibility status retrieved",
      data: {
        canSeeFullProfile: canSee,
        userId: targetUserId
      }
    });
  } catch (error: any) {
    console.error('Error checking ninja profile visibility:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || "Failed to check profile visibility" 
    });
  }
};