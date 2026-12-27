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
import {
  sendEncryptedMessage,
  getEncryptedChatHistory,
  sendEncryptedImageMessage,
  sendEncryptedVoiceMessage,
  enableChatEncryption,
  disableChatEncryption,
  getChatEncryptionStatus,
  rotateChatEncryptionKeys
} from '../controllers/encryptedChatController';
import authMiddleware from '../middleware/auth';
import { uploadChatImage, uploadVoiceMessage, handleMulterError, uploadChatImageEncrypted, uploadVoiceMessageEncrypted } from '../middleware/fileUpload';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = Router();

// All chat routes require authentication
router.use(authMiddleware);

// Apply API encryption middleware to all chat routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // Encrypt all chat routes
  skipMethods: ['OPTIONS']
}));

// Add encryption headers
router.use(addEncryptionHeaders());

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

// Send image message
// POST /api/chats/:chatId/image
// Form data: image file + optional caption
router.post('/:chatId/image', uploadChatImage.single('image'), handleMulterError, sendImageMessage);

// Send voice message
// POST /api/chats/:chatId/voice
// Form data: voice file
router.post('/:chatId/voice', uploadVoiceMessage.single('voice'), handleMulterError, sendVoiceMessage);

// Encrypted file upload endpoints (recommended for new implementations)
// POST /api/chats/:chatId/image-encrypted
// Form data: image file + optional caption (encrypted storage)
router.post('/:chatId/image-encrypted', uploadChatImageEncrypted, sendImageMessage);

// POST /api/chats/:chatId/voice-encrypted  
// Form data: voice file (encrypted storage)
router.post('/:chatId/voice-encrypted', uploadVoiceMessageEncrypted, sendVoiceMessage);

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
// E2E ENCRYPTED MESSAGING ENDPOINTS
// ============================================================================

// Enable E2E encryption for a chat
// POST /api/chats/:chatId/encryption/enable
// Body: { "otherUserId": "user_id" }
router.post('/:chatId/encryption/enable', enableChatEncryption);

// Disable E2E encryption for a chat
// DELETE /api/chats/encryption/:sessionId/disable
router.delete('/encryption/:sessionId/disable', disableChatEncryption);

// Get encryption status for a chat
// GET /api/chats/:chatId/encryption/status?otherUserId=user_id
router.get('/:chatId/encryption/status', getChatEncryptionStatus);

// Rotate encryption keys for a chat
// POST /api/chats/encryption/:sessionId/rotate-keys
router.post('/encryption/:sessionId/rotate-keys', rotateChatEncryptionKeys);

// Send encrypted message
// POST /api/chats/:chatId/messages/encrypted
// Body: { "content": "Hello!", "messageType": "text", "recipientId": "user_id" }
router.post('/:chatId/messages/encrypted', sendEncryptedMessage);

// Get encrypted chat history with decryption
// GET /api/chats/:chatId/messages/encrypted?page=1&limit=50&otherUserId=user_id
router.get('/:chatId/messages/encrypted', getEncryptedChatHistory);

// Send encrypted image message
// POST /api/chats/:chatId/image/encrypted
// Form data: image file + recipientId + optional caption
router.post('/:chatId/image/encrypted', uploadChatImageEncrypted, sendEncryptedImageMessage);

// Send encrypted voice message
// POST /api/chats/:chatId/voice/encrypted
// Form data: voice file + recipientId + optional duration
router.post('/:chatId/voice/encrypted', uploadVoiceMessageEncrypted, sendEncryptedVoiceMessage);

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