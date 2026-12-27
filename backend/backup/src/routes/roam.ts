import express from 'express';
import { RoamController } from '../controllers/roamController';
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import { encryptedRoamService } from '../services/security/e2e/encryptedRoamService';

const router = express.Router();

// All roam routes require authentication
router.use(authMiddleware);

// Apply API encryption middleware to all roam routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // Encrypt all roam routes
  skipMethods: ['OPTIONS']
}));

// Add encryption headers
router.use(addEncryptionHeaders());

// ============================================================================
// MIGRATION NOTICE: Redundant routes removed - use unified endpoints instead
// ============================================================================
//
// OLD: GET /api/roam/companions
// NEW: GET /api/matches/recommendations?mode=roam
// FEATURES: Now includes activity compatibility data (sharedActivities, activityCompatibility, etc.)
//
// OLD: GET /api/roam/companions/nearby
// NEW: GET /api/matches/recommendations?mode=roam&latitude=X&longitude=Y
// FEATURES: Same location-based filtering with enhanced compatibility scoring
//
// OLD: POST /api/roam/companions/:companionId/swipe
// NEW: POST /api/matches/swipe/:targetUserId (with mode=roam in body)
// FEATURES: Now includes shared activities and compatibility scores in response
//
// All unique roam features have been extracted and added to unified endpoints
// ============================================================================

// Legacy endpoint for backward compatibility
router.post('/companions/:targetProfileId/swipe', RoamController.companionSwipe);

// Activity planning endpoints
router.post('/create-activity', RoamController.createActivityInvite);
router.get('/activities', RoamController.getAvailableActivities);
router.post('/plan-activity/:matchId', RoamController.planActivity);

// Enhanced activity planning endpoints
router.put('/activities/:activityId/respond', RoamController.respondToActivity);
router.post('/activities/:activityId/confirm', RoamController.confirmActivity);
router.put('/activities/:activityId/status', RoamController.updateActivityStatus);

// Gamification and safety endpoints
router.get('/profile/gamification', RoamController.getGamificationProfile);
router.post('/activities/:activityId/rate', RoamController.rateActivity);
router.post('/location/share', RoamController.shareLocation);
router.post('/safety/report', RoamController.reportSafetyIncident);

// Availability management
router.patch('/availability', RoamController.updateAvailability);

// ============================================================================
// E2E ENCRYPTED ROAM MESSAGING ENDPOINTS
// ============================================================================

// Create encrypted activity invite
// POST /api/roam/encrypted/activity/invite
// Body: { "toUserId": "user_id", "activityType": "hiking", "location": "Central Park", "scheduledTime": "2024-01-01T10:00:00Z", "description": "Let's go hiking!", "metadata": {} }
router.post('/encrypted/activity/invite', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { toUserId, activityType, location, scheduledTime, description, metadata } = req.body;
    if (!toUserId || !activityType || !location || !scheduledTime || !description) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    const result = await encryptedRoamService.createEncryptedActivityInvite(
      userId, 
      toUserId, 
      activityType, 
      location, 
      new Date(scheduledTime), 
      description, 
      metadata
    );
    
    res.status(200).json({
      success: result.success,
      message: "Encrypted activity invite sent successfully",
      data: {
        invite: result.invite,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Respond to encrypted activity invite
// POST /api/roam/encrypted/activity/respond
// Body: { "toUserId": "user_id", "inviteId": "invite_id", "response": "accept|reject|counter", "message": "optional", "counterProposal": {} }
router.post('/encrypted/activity/respond', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { toUserId, inviteId, response, message, counterProposal } = req.body;
    if (!toUserId || !inviteId || !response) {
      return res.status(400).json({ success: false, message: "toUserId, inviteId, and response are required" });
    }

    const result = await encryptedRoamService.respondToEncryptedActivityInvite(
      userId, 
      toUserId, 
      inviteId, 
      response, 
      message, 
      counterProposal
    );
    
    res.status(200).json({
      success: result.success,
      message: "Encrypted activity response sent successfully",
      data: {
        response: result.response,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Share encrypted location
// POST /api/roam/encrypted/location/share
// Body: { "toUserId": "user_id", "latitude": 40.7128, "longitude": -74.0060, "accuracy": 10, "expirationMinutes": 60 }
router.post('/encrypted/location/share', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { toUserId, latitude, longitude, accuracy, expirationMinutes } = req.body;
    if (!toUserId || latitude === undefined || longitude === undefined || !accuracy) {
      return res.status(400).json({ success: false, message: "toUserId, latitude, longitude, and accuracy are required" });
    }

    const result = await encryptedRoamService.shareEncryptedLocation(
      userId, 
      toUserId, 
      latitude, 
      longitude, 
      accuracy, 
      expirationMinutes || 60
    );
    
    res.status(200).json({
      success: result.success,
      message: "Encrypted location shared successfully",
      data: {
        locationShare: result.locationShare,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Report encrypted safety incident
// POST /api/roam/encrypted/safety/report
// Body: { "toUserId": "user_id", "incidentType": "harassment", "description": "Description", "location": { "latitude": 40.7128, "longitude": -74.0060 }, "metadata": {} }
router.post('/encrypted/safety/report', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { toUserId, incidentType, description, location, metadata } = req.body;
    if (!toUserId || !incidentType || !description) {
      return res.status(400).json({ success: false, message: "toUserId, incidentType, and description are required" });
    }

    const result = await encryptedRoamService.reportEncryptedSafetyIncident(
      userId, 
      toUserId, 
      incidentType, 
      description, 
      location, 
      metadata
    );
    
    res.status(200).json({
      success: result.success,
      message: "Encrypted safety report submitted successfully",
      data: {
        reportId: result.reportId,
        encryptionStatus: result.encryptionStatus
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get encrypted roam chat history
// GET /api/roam/encrypted/chats/:otherUserId/history?page=1&limit=50
router.get('/encrypted/chats/:otherUserId/history', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "User not authenticated" });
    }

    const { otherUserId } = req.params;
    const { page, limit } = req.query;

    const result = await encryptedRoamService.getEncryptedRoamChatHistory(
      userId,
      otherUserId,
      page ? parseInt(page as string) : 1,
      limit ? parseInt(limit as string) : 50
    );
    
    res.status(200).json({
      success: true,
      message: "Encrypted roam chat history retrieved successfully",
      data: result
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Enable roam encryption
// POST /api/roam/encrypted/enable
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

    const result = await encryptedRoamService.enableRoamEncryption(userId, otherUserId);
    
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

// Get roam encryption status
// GET /api/roam/encrypted/status?otherUserId=user_id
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

    const status = await encryptedRoamService.getRoamEncryptionStatus(userId, otherUserId as string);
    
    res.status(200).json({
      success: true,
      message: "Roam encryption status retrieved successfully",
      data: status
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;