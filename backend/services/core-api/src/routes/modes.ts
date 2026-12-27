import express from 'express';
import { ModeController } from '../controllers/modeController';
import authMiddleware from '../middleware/auth';

const router = express.Router();

// All mode routes require authentication
router.use(authMiddleware);

// Get user's current modes and settings
router.get('/', ModeController.getUserModes);

// Toggle specific mode on/off
router.patch('/toggle', ModeController.toggleMode);

// Switch active mode
router.patch('/switch', ModeController.switchActiveMode);

// Complete setup for specific mode
router.post('/setup/:mode', ModeController.completeSetup);

// Get mode-specific profile
router.get('/profile/:mode', ModeController.getModeProfile);

router.post('/pillowTalkLetter/textgeneration', ModeController.generatePillowTalkLetter);

export default router;
