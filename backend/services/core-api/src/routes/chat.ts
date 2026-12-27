import { Router } from 'express';
import {
  createOrGetChatRoom,
  sendMessage,
  getChatHistory,
  generateAISuggestions,
  markMessagesAsSeen,
  getUserChats,
  deleteChat,
  getSupportedEmojis,
  getUserChatsByMode,
  getAllUserChats,
  sendImageMessage,
  sendVoiceMessage,
  getDetailedChatInfo,
  getNinjaChats,
  getNinjaChatHistory,
  canSeeFullProfileInNinja
} from '../controllers/chatController';
import authMiddleware from '../middleware/auth';

const router = Router();

// All chat routes require authentication
router.use(authMiddleware);

// Get all user's chats (with optional mode filter)
// GET /api/chats?mode=swipeSizzle (optional mode parameter)
router.get('/', getUserChats);

// Get all user chats across all modes with breakdown
// GET /api/chats/all-modes
router.get('/all-modes', getAllUserChats);

// Get user chats by specific mode
// GET /api/chats/mode/:mode (swipeSizzle, ninja, backdoor, roam)
router.get('/mode/:mode', getUserChatsByMode);

// Get supported emojis for AI suggestions
// GET /api/chats/emojis/supported
router.get('/emojis/supported', getSupportedEmojis);

// Create or get chat room for a match
// GET /api/chats/match/:matchId
router.get('/match/:matchId', createOrGetChatRoom);

// Get chat history with pagination
// GET /api/chats/:chatId/messages?page=1&limit=50
router.get('/:chatId/messages', getChatHistory);

// Debug endpoint - Get detailed chat info with all media
// GET /api/chats/:chatId/debug
router.get('/:chatId/debug', getDetailedChatInfo);

// Send a message
// POST /api/chats/:chatId/messages
// Body: { "content": "Hello!", "messageType": "text" }
router.post('/:chatId/messages', sendMessage);

// Generate AI wingman suggestions
// POST /api/chats/:chatId/ai-suggestions
// Body: { "slashMessage": "/😉 you're so cute" }
router.post('/:chatId/ai-suggestions', generateAISuggestions);

// Mark messages as seen
// PUT /api/chats/:chatId/seen
router.put('/:chatId/seen', markMessagesAsSeen);

// Delete/deactivate chat
// DELETE /api/chats/:chatId
router.delete('/:chatId', deleteChat);

// ============================================================================
// NINJA MODE CHAT ENDPOINTS (Migrated from ninja routes)
// ============================================================================

// Get ninja chats (only accepted chats with anonymity)
// GET /api/chats/ninja/accepted
router.get('/ninja/accepted', getNinjaChats);

// Get ninja chat history with anonymity handling
// GET /api/chats/ninja/:chatId/history?page=1&limit=50
router.get('/ninja/:chatId/history', getNinjaChatHistory);

// Check if user can see full profile in ninja mode
// GET /api/chats/ninja/profile/visibility/:targetUserId
router.get('/ninja/profile/visibility/:targetUserId', canSeeFullProfileInNinja);

export default router;
