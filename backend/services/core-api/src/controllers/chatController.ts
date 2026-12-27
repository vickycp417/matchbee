import { Request, Response } from "express";
import mongoose from "mongoose";
import Chat from "../models/Chat";
import InputValidationService from "../services/security/inputValidation";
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
} from "../services/chat/chatService";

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

export const sendMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    const { content, messageType = "text" } = req.body;

    // Validate chat ID
    const chatIdValidation = InputValidationService.validateObjectId(chatId);
    if (!chatIdValidation.valid) {
      return res.status(400).json({ message: chatIdValidation.error });
    }

    // Validate message content
    const contentValidation = InputValidationService.validateMessage(content);
    if (!contentValidation.valid) {
      return res.status(400).json({ message: contentValidation.error });
    }

    // Validate message type
    const validMessageTypes = ['text', 'emoji', 'image', 'gif', 'voice', 'activity-suggestion', 'activity-response', 'activity-status-update', 'location-share', 'safety-checkin'];
    const typeValidation = InputValidationService.validateEnum(messageType, validMessageTypes);
    if (!typeValidation.valid) {
      return res.status(400).json({ message: typeValidation.error });
    }

    const result = await sendMessageService(
      chatId,
      userId,
      contentValidation.sanitized,
      messageType
    );

    res.status(200).json({
      messageSent: "Message sent successfully",
      ...result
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

export const getChatHistory = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    const { page, limit, anonymous } = req.query;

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
      suggestions: result,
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


export const markMessagesAsSeen = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;

    // Update all messages in chat that are not from this user
    const result = await Chat.findByIdAndUpdate(
      chatId,
      {
        $set: {
          "messages.$[elem].status": "seen"
        }
      },
      {
        arrayFilters: [
          { "elem.senderId": { $ne: new mongoose.Types.ObjectId(userId) } }
        ],
        new: true
      }
    );

    if (!result) {
      return res.status(404).json({ message: "Chat not found" });
    }

    res.status(200).json({ 
      message: "Messages marked as seen successfully",
      chatId
    });
  } catch (error: any) {
    const status = error.message.includes("not found") ? 404 : 500;
    res.status(status).json({ message: error.message });
  }
};

export const getUserChats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode } = req.query;
    
    // If mode is provided, get chats for that mode
    if (mode) {
      const validModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
      if (!validModes.includes(mode as string)) {
        return res.status(400).json({ 
          message: "Invalid mode. Valid modes are: swipeSizzle, ninja, backdoor, roam" 
        });
      }
      
      const chats = await getUserChatsByModeService(userId, mode as any);
      return res.status(200).json({ 
        message: `Chats retrieved successfully for ${mode} mode`,
        chats,
        count: chats.length,
        mode
      });
    }
    
    // If no mode specified, get all chats across all modes
    const result = await getAllUserChatsService(userId);
    return res.status(200).json({ 
      message: "All user chats retrieved successfully",
      ...result
    });
  } catch (error: any) {
    console.error("Error in getUserChats:", error);
    res.status(500).json({ message: error.message });
  }
};

export const deleteChat = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;

    const result = await deleteChatService(chatId, userId);

    res.status(200).json({
      chatId: chatId,
      success: true,
      deletionMessage: "Chat deleted successfully"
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

export const getSupportedEmojis = async (req: Request, res: Response) => {
  try {
    res.status(200).json({
      message: "Supported emojis retrieved",
      emojis: ["😉", "😊", "😍", "🔥", "💯", "😂", "🤔", "😘"],
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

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
      mode
    });
  } catch (error: any) {
    console.error("Error in getUserChatsByMode:", error);
    res.status(500).json({ message: error.message });
  }
};

export const getAllUserChats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const result = await getAllUserChatsService(userId);

    res.status(200).json({
      message: "All user chats retrieved successfully",
      ...result
    });
  } catch (error: any) {
    console.error("Error in getAllUserChats:", error);
    res.status(500).json({ message: error.message });
  }
};

export const sendImageMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    const file = (req as any).file;
    const { caption = '' } = req.body;

    if (!file) {
      return res.status(400).json({ message: "Image file is required" });
    }

    const result = await sendImageMessageService(chatId, userId, file, caption);

    res.status(200).json({
      messageSent: "Image message sent successfully",
      ...result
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

export const sendVoiceMessage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    const file = (req as any).file;

    if (!file) {
      return res.status(400).json({ message: "Voice file is required" });
    }

    const result = await sendVoiceMessageService(chatId, userId, file);

    res.status(200).json({
      messageSent: "Voice message sent successfully",
      ...result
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

export const getDetailedChatInfo = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;

    // Get chat by ID with all messages
    const chat = await Chat.findById(chatId)
      .populate('participants', 'name profilePictures')
      .populate('matchId');

    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    // Verify user is participant
    const isParticipant = chat.participants.some(
      (p: any) => p._id.toString() === userId
    );

    if (!isParticipant) {
      return res.status(403).json({ message: "Not authorized to view this chat" });
    }

    res.status(200).json({
      message: "Chat info retrieved successfully",
      chat: {
        _id: chat._id,
        matchId: chat.matchId,
        participants: chat.participants,
        mode: (chat as any).mode,
        messageCount: chat.messages.length,
        createdAt: chat.createdAt,
        updatedAt: chat.updatedAt,
        isActive: (chat as any).isActive,
        lastMessage: chat.lastMessage,
        messages: chat.messages
      }
    });
  } catch (error: any) {
    const status = error.message.includes("not found") ? 404 : 500;
    res.status(status).json({ message: error.message });
  }
};

export const getNinjaChats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const result = await getNinjaChatsService(userId);

    res.status(200).json({
      message: "Ninja chats retrieved successfully",
      chats: result,
      count: result.length
    });
  } catch (error: any) {
    console.error("Error in getNinjaChats:", error);
    res.status(500).json({ message: error.message });
  }
};

export const getNinjaChatHistory = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { chatId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    const result = await getNinjaChatHistoryService(
      userId,
      chatId,
      parseInt(page as string),
      parseInt(limit as string)
    );

    res.status(200).json({
      message: "Ninja chat history retrieved successfully",
      ...result
    });
  } catch (error: any) {
    const status = error.message.includes("not authorized") ? 403
      : error.message.includes("not found") ? 404 : 500;
    res.status(status).json({ message: error.message });
  }
};

export const canSeeFullProfileInNinja = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { ninjaChatId } = req.params;
    res.status(200).json({ message: "Profile visibility checked", canSee: false });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};
