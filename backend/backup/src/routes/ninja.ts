import express from 'express';
import { NinjaController } from '../controllers/ninjaController';
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import { encryptedNinjaService } from '../services/security/e2e/encryptedNinjaService';

const router = express.Router();

// All ninja routes require authentication
router.use(authMiddleware);

// Apply API encryption middleware to all ninja routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // Encrypt all ninja routes
  skipMethods: ['OPTIONS']
}));

// Add encryption headers
router.use(addEncryptionHeaders());

// Profile Management
router.post('/profile', NinjaController.createProfile);
router.get('/profile', NinjaController.getProfile);
router.put('/profile', NinjaController.updateProfile);

// ============================================================================
// MIGRATION NOTICE: Redundant routes removed - use unified endpoints instead
// ============================================================================
// 
// OLD: GET /api/ninja/profiles
// NEW: GET /api/matches/recommendations?mode=ninja
// FEATURES: Now includes anonymous profile format (anonymousName, ageRange, etc.)
//
// OLD: POST /api/ninja/swipe
// NEW: POST /api/matches/swipe/:targetUserId (with mode=ninja in body)
// FEATURES: Same functionality with unified swipe handling
//
// OLD: GET /api/ninja/matches  
// NEW: GET /api/matches?mode=ninja
// FEATURES: Now includes reveal status and anonymous data handling
//
// All unique ninja features have been extracted and added to unified endpoints
// ============================================================================

// Chat Requests (NEW - for first message acceptance/rejection)
router.post('/chat/first-message', NinjaController.sendFirstMessage);
router.post('/chat/respond', NinjaController.respondToChatRequest);
router.get('/chat/requests', NinjaController.getChatRequests);

// ============================================================================
// MIGRATION NOTICE: Chat endpoints moved to unified chat system
// ============================================================================
// 
// OLD: GET /api/ninja/chats
// NEW: GET /api/chats/ninja/accepted
// FEATURES: Same functionality with unified chat handling and anonymity
//
// OLD: GET /api/ninja/chats/:chatId/history
// NEW: GET /api/chats/ninja/:chatId/history
// FEATURES: Same functionality with unified chat service
//
// All ninja chat functionality has been migrated to the unified chat system
// ============================================================================

// Profile Reveals
router.post('/reveal/request', NinjaController.requestProfileReveal);
router.post('/reveal/respond', NinjaController.respondToProfileReveal);
router.get('/reveal/requests', NinjaController.getProfileRevealRequests);
router.get('/profile/visibility/:targetUserId', NinjaController.canSeeFullProfile);

// Match-based Reveal Decision (for timed reveals)
router.post('/reveal/decision', NinjaController.revealDecision);

// ============================================================================
// E2E ENCRYPTED NINJA MESSAGING ENDPOINTS
// ============================================================================

// Send encrypted first message
// POST /api/ninja/encrypted/first-message
// Body: { "toUserId": "user_id", "content": "Hello!", "metadata": {} }
router.post('/encrypted/first-message', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { toUserId, content, metadata } = req.body;
    if (!toUserId || !content) {
      return res.status(400).json({ success: false, message: "toUserId and content are required" });
    }

    const result = await encryptedNinjaService.sendEncryptedFirstMessage(userId, toUserId, content, metadata);
    
    res.status(200).json({
      success: result.success,
      message: "Encrypted ninja first message sent successfully",
      data: {
        message: result.message,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Respond to encrypted chat request
// POST /api/ninja/encrypted/chat/respond
// Body: { "toUserId": "user_id", "response": "accept|reject", "message": "optional message" }
router.post('/encrypted/chat/respond', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { toUserId, response, message } = req.body;
    if (!toUserId || !response) {
      return res.status(400).json({ success: false, message: "toUserId and response are required" });
    }

    const result = await encryptedNinjaService.respondToEncryptedChatRequest(userId, toUserId, response, message);
    
    res.status(200).json({
      success: result.success,
      message: "Encrypted ninja chat response sent successfully",
      data: {
        response: result.response,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Request encrypted profile reveal
// POST /api/ninja/encrypted/reveal/request
// Body: { "toUserId": "user_id", "revealType": "profile|photo|full", "message": "optional message" }
router.post('/encrypted/reveal/request', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { toUserId, revealType, message } = req.body;
    if (!toUserId || !revealType) {
      return res.status(400).json({ success: false, message: "toUserId and revealType are required" });
    }

    const result = await encryptedNinjaService.requestEncryptedProfileReveal(userId, toUserId, revealType, message);
    
    res.status(200).json({
      success: result.success,
      message: "Encrypted profile reveal request sent successfully",
      data: {
        request: result.request,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Respond to encrypted profile reveal
// POST /api/ninja/encrypted/reveal/respond
// Body: { "toUserId": "user_id", "requestId": "request_id", "response": "accept|reject", "profileData": {} }
router.post('/encrypted/reveal/respond', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { toUserId, requestId, response, profileData } = req.body;
    if (!toUserId || !requestId || !response) {
      return res.status(400).json({ success: false, message: "toUserId, requestId, and response are required" });
    }

    const result = await encryptedNinjaService.respondToEncryptedProfileReveal(userId, toUserId, requestId, response, profileData);
    
    res.status(200).json({
      success: result.success,
      message: "Encrypted profile reveal response sent successfully",
      data: {
        response: result.response,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get encrypted ninja chat history
// GET /api/ninja/encrypted/chats/:otherUserId/history?page=1&limit=50
router.get('/encrypted/chats/:otherUserId/history', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { otherUserId } = req.params;
    const { page, limit } = req.query;

    const result = await encryptedNinjaService.getEncryptedNinjaChatHistory(
      userId,
      otherUserId,
      page ? parseInt(page as string) : 1,
      limit ? parseInt(limit as string) : 50
    );
    
    res.status(200).json({
      success: true,
      message: "Encrypted ninja chat history retrieved successfully",
      data: result
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Enable ninja encryption
// POST /api/ninja/encrypted/enable
// Body: { "otherUserId": "user_id" }
router.post('/encrypted/enable', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { otherUserId } = req.body;
    if (!otherUserId) {
      return res.status(400).json({ success: false, message: "otherUserId is required" });
    }

    const result = await encryptedNinjaService.enableNinjaEncryption(userId, otherUserId);
    
    res.status(200).json({
      success: result.success,
      message: result.message,
      data: {
        sessionId: result.sessionId
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get ninja encryption status
// GET /api/ninja/encrypted/status?otherUserId=user_id
router.get('/encrypted/status', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { otherUserId } = req.query;
    if (!otherUserId) {
      return res.status(400).json({ success: false, message: "otherUserId is required" });
    }

    const status = await encryptedNinjaService.getNinjaEncryptionStatus(userId, otherUserId as string);
    
    res.status(200).json({
      success: true,
      message: "Ninja encryption status retrieved successfully",
      data: status
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;