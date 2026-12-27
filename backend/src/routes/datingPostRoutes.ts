import express from 'express';
import multer from 'multer';
import {
    createDatingPost,
    approveDatingPost,
    getDatingPostsFeed,
    togglePostLike,
    addCommentToPost,
    getUserDatingPosts,
    getMatchedPartners,
    getPendingApprovals
} from '../controllers/datingPostController';
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import { profileEncryptionMiddleware } from '../middleware/security/profileEncryptionMiddleware';

const router = express.Router();

// Apply encryption middleware to all routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // No routes to skip for dating posts
  requireEncryption: false // Allow gradual rollout
}));

// Apply profile-specific encryption for dating post data
router.use(profileEncryptionMiddleware({
  enabled: true,
  encryptRequestProfiles: true,
  encryptResponseProfiles: true,
  skipRoutes: [],
  profileFields: ['profile', 'user', 'author', 'partner', 'creator'],
  logSanitized: true
}));

// Add encryption headers
router.use(addEncryptionHeaders());

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit
        files: 5 // Maximum 5 files per post
    },
    fileFilter: (req, file, cb) => {
        // Allow images and videos
        if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image and video files are allowed!'));
        }
    }
});

// Middleware - all routes require authentication
router.use(authMiddleware);

// POST /api/dating-posts/create - Create a new dating post
router.post('/create', upload.array('media', 5), createDatingPost);

// POST /api/dating-posts/:postId/approve - Approve a dating post (partner approval)
router.post('/:postId/approve', approveDatingPost);

// GET /api/dating-posts/feed - Get dating posts feed with filters
router.get('/feed', getDatingPostsFeed);

// POST /api/dating-posts/:postId/like - Like/unlike a dating post
router.post('/:postId/like', togglePostLike);

// POST /api/dating-posts/:postId/comment - Add comment to a dating post
router.post('/:postId/comment', addCommentToPost);

// GET /api/dating-posts/user - Get user's dating posts
router.get('/user', getUserDatingPosts);

// GET /api/dating-posts/matched-partners - Get matched users for partner selection
router.get('/matched-partners', getMatchedPartners);

// GET /api/dating-posts/pending-approvals - Get pending approval requests for user
router.get('/pending-approvals', getPendingApprovals);

// Error handling middleware for multer
router.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ message: 'File too large. Maximum size is 50MB' });
        }
        if (error.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({ message: 'Too many files. Maximum 5 files allowed' });
        }
        return res.status(400).json({ message: 'File upload error: ' + error.message });
    }
    
    if (error.message === 'Only image and video files are allowed!') {
        return res.status(400).json({ message: error.message });
    }
    
    next(error);
});

export default router;