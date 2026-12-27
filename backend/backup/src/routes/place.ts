import { Router } from "express";
import { autocompletePlace } from "../controllers/placeController";
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = Router();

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