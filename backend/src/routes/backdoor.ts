import express, { Request, Response } from 'express';
import { BackdoorController } from '../controllers/backdoorController';
import authMiddleware from '../middleware/auth';
import { validateBackdoorAccess } from '../middleware/backdoorMiddleware'; // Fixed import path
import { apiEncryptionMiddleware, requireEncryption, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = express.Router();

// All backdoor routes require authentication
router.use(authMiddleware);

// Middleware to check if user has backdoor mode enabled
router.use(validateBackdoorAccess);

// Apply encryption middleware to all backdoor routes - critical security features
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  requireEncryption: true // Backdoor routes are highly sensitive
}));

// Update privacy settings - encrypted request/response
router.patch('/privacy', requireEncryption(), (req: Request, res: Response) => 
  BackdoorController.updatePrivacySettings(req, res)
);

// Get sexual preferences (decrypted) - encrypted response
router.get('/preferences', (req: Request, res: Response) => 
  BackdoorController.getSexualPreferences(req, res)
);

// Update sexual preferences (encrypted) - encrypted request/response
router.patch('/preferences', requireEncryption(), (req: Request, res: Response) => 
  BackdoorController.updateSexualPreferences(req, res)
);

// Emergency delete all backdoor data - encrypted request/response
router.delete('/emergency-delete', requireEncryption(), (req: Request, res: Response) => 
  BackdoorController.emergencyDelete(req, res)
);

export default router;