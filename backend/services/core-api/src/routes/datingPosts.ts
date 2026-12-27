import express, { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as datingPostController from '../controllers/datingPostController';

const router: Router = express.Router();

/**
 * Dating Posts Routes
 * Public endpoints for dating post features
 */

// Get dating posts feed (public)
router.get('/feed', datingPostController.getFeed);

// Get user's own posts (requires auth)
router.get('/user', authMiddleware, datingPostController.getUserPosts);

// Get pending approvals for moderation (requires auth)
router.get('/pending-approvals', authMiddleware, datingPostController.getPendingApprovals);

// Create a new dating post (requires auth)
router.post('/', authMiddleware, datingPostController.createPost);

// Get post details (public)
router.get('/:postId', datingPostController.getPostDetails);

// Like/unlike a post (requires auth)
router.post('/:postId/like', authMiddleware, datingPostController.toggleLike);
router.delete('/:postId/like', authMiddleware, datingPostController.toggleLike);

// Apply to a post (requires auth)
router.post('/:postId/apply', authMiddleware, datingPostController.applyToPost);

// Admin endpoints
router.post('/:postId/approve', authMiddleware, datingPostController.approvePost);
router.post('/:postId/reject', authMiddleware, datingPostController.rejectPost);

export default router;
