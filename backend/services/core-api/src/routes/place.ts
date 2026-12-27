import { Router } from "express";
import { autocompletePlace } from "../controllers/placeController";
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = Router();

// Apply authentication middleware to all routes
router.use(authMiddleware);

// Apply API encryption middleware to place routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: false, // Place autocomplete typically doesn't need request encryption
  skipRoutes: [], 
  skipMethods: ['OPTIONS']
}));

// Add encryption headers
router.use(addEncryptionHeaders());

router.get("/autocomplete", autocompletePlace);

export default router;
