import express from 'express';
import { NinjaController } from '../controllers/ninjaController';
import authMiddleware from '../middleware/auth';

const router = express.Router();

// All ninja routes require authentication
router.use(authMiddleware);

// Profile Management
router.post('/profile', NinjaController.createProfile);
router.get('/profile', NinjaController.getProfile);
router.put('/profile', NinjaController.updateProfile);

// Chat Requests (NEW - for first message acceptance/rejection)
router.post('/chat/first-message', NinjaController.sendFirstMessage);
router.post('/chat/respond', NinjaController.respondToChatRequest);
router.get('/chat/requests', NinjaController.getChatRequests);

// Profile Reveals
router.post('/reveal/request', NinjaController.requestProfileReveal);
router.post('/reveal/respond', NinjaController.respondToProfileReveal);
router.get('/reveal/requests', NinjaController.getProfileRevealRequests);
router.get('/profile/visibility/:targetUserId', NinjaController.canSeeFullProfile);

// Match-based Reveal Decision (for timed reveals)
router.post('/reveal/decision', NinjaController.revealDecision);

export default router;
