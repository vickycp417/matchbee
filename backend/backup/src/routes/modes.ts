import express from 'express';
import { ModeController } from '../controllers/modeController';
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = express.Router();

// Apply security middleware to all routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  requireEncryption: false // Allow non-encrypted requests for mode management
}));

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

router.post('/pillowTalkLetter/textgeneration',ModeController.generatePillowTalkLetter);

export default router;