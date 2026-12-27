import { Router } from "express";
import { suggestInterests, searchInterests, generateBio, correctBio } from "../controllers/interestController";
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = Router();

// Apply authentication middleware to all routes
router.use(authMiddleware);

// Apply encryption middleware to all routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // No routes to skip for interests
  requireEncryption: false // Allow gradual rollout
}));

// Add encryption headers
router.use(addEncryptionHeaders());

// Example: /api/interests/suggest?selected=Fishing
router.get("/suggest", suggestInterests);

// Example: /api/interests/search?prefix=Pho
router.get("/search", searchInterests);

router.post("/generate-bio", generateBio); // New endpoint to generate bios

router.post("/correct-bio", correctBio); // New endpoint to correct bios

export default router;
