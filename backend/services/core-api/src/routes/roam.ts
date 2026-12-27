import express from 'express';
import { RoamController } from '../controllers/roamController';
import authMiddleware from '../middleware/auth';

const router = express.Router();

// All roam routes require authentication
router.use(authMiddleware);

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

export default router;
