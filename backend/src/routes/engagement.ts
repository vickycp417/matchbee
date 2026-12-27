import { Router } from 'express';
import {
  getEngagementStatus,
  getBacklog,
  reviewBacklogProfile,
  getUserEngagementStats
} from '../controllers/engagementController';
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import { profileEncryptionMiddleware } from '../middleware/security/profileEncryptionMiddleware';

const router = Router();

// Apply encryption middleware to all routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // No routes to skip for engagement
  requireEncryption: false // Allow gradual rollout
}));

// Apply profile-specific encryption for engagement data
router.use(profileEncryptionMiddleware({
  enabled: true,
  encryptRequestProfiles: true,
  encryptResponseProfiles: true,
  skipRoutes: [],
  profileFields: ['profile', 'user', 'likedByUser'],
  logSanitized: true
}));

// Add encryption headers
router.use(addEncryptionHeaders());

// All engagement routes require authentication
router.use(authMiddleware);

// Get user's engagement status (are they restricted?)
// GET /api/engagement/status
router.get('/status', getEngagementStatus);

// Get backlog profiles that need review
// GET /api/engagement/backlog?limit=10
router.get('/backlog', getBacklog);

// Review a specific profile from backlog
// POST /api/engagement/review/:likedByUserId
// Body: { decision: 'like' | 'pass', viewDurationSeconds: number }
router.post('/review/:likedByUserId', reviewBacklogProfile);

// Get engagement statistics
// GET /api/engagement/stats
router.get('/stats', getUserEngagementStats);

export default router;