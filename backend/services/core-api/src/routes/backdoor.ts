import express, { Request, Response } from 'express';
import { BackdoorController } from '../controllers/backdoorController';
import authMiddleware from '../middleware/auth';

const router = express.Router();

// All backdoor routes require authentication
router.use(authMiddleware);

// Update privacy settings
router.patch('/privacy', (req: Request, res: Response) => 
  BackdoorController.updatePrivacySettings(req, res)
);

// Get sexual preferences (decrypted)
router.get('/preferences', (req: Request, res: Response) => 
  BackdoorController.getSexualPreferences(req, res)
);

// Update sexual preferences (encrypted)
router.patch('/preferences', (req: Request, res: Response) => 
  BackdoorController.updateSexualPreferences(req, res)
);

// Emergency delete all backdoor data
router.delete('/emergency-delete', (req: Request, res: Response) => 
  BackdoorController.emergencyDelete(req, res)
);

export default router;
