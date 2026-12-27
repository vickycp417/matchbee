import { Router } from 'express';
import multer from 'multer';
import {
  createUserProfile,
  updateUserProfile,
  getUserProfile,
  deleteUserProfile,
  blockUser,
  reportUser,
  getNearbyUsers,
  updateActivity,
  recalculateProfileScore,
  getActivityStats,
  updateUserLocation,
  updateProfilePictures,
  uploadPictures
} from '../controllers/userController';
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, requireEncryption, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = Router();
const upload = multer({ dest: 'uploads/' }); // Temporary storage

// Apply encryption middleware to all user routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // Don't skip any user routes
  skipMethods: [] // Don't skip any methods
}));

// Route to create a user profile (use multer for multipart/form-data)
// Note: File uploads skip encryption for multipart data but responses are encrypted
router.post(
  '/register',
  authMiddleware,
  upload.fields([
    { name: 'profilePictures', maxCount: 5 },
    { name: 'selfie', maxCount: 1 }
  ]),
  async (req, res) => {
    await createUserProfile(req, res);
  }
);

// Route to discover nearby users - encrypted response
router.get('/nearby', authMiddleware, async (req, res) => {
  await getNearbyUsers(req, res);
});

// Route to update user activity - encrypted request/response
router.post('/activity', authMiddleware, requireEncryption(), async (req, res) => {
  await updateActivity(req, res);
});

// Route to recalculate profile score - encrypted request/response
router.post('/profile-score', authMiddleware, requireEncryption(), async (req, res) => {
  await recalculateProfileScore(req, res);
});

// Route to get activity statistics - encrypted response
router.get('/activity-stats', authMiddleware, async (req, res) => {
  await getActivityStats(req, res);
});

// Route to update user location - encrypted request/response
router.put('/location', authMiddleware, requireEncryption(), async (req, res) => {
  await updateUserLocation(req, res);
});

// Route to update profile pictures - file upload, encrypted response
router.put('/pictures', authMiddleware, upload.fields([
  { name: 'profilePictures', maxCount: 5 }
]), async (req, res) => {
  await updateProfilePictures(req, res);
});

// Route to upload multiple pictures (max 5) - file upload, encrypted response
router.post('/upload-pictures', authMiddleware, upload.fields([
  { name: 'pictures', maxCount: 5 }
]), async (req, res) => {
  await uploadPictures(req, res);
});

// Route to block a user - encrypted request/response
router.post('/block/:userId', authMiddleware, requireEncryption(), async (req, res) => {
  await blockUser(req, res);
});

// Route to report a user - encrypted request/response
router.post('/report/:userId', authMiddleware, requireEncryption(), async (req, res) => {
  await reportUser(req, res);
});

// Route to update a user profile - encrypted request/response
router.put('/:userId', authMiddleware, requireEncryption(), async (req, res) => {
  await updateUserProfile(req, res);
});

// Route to get a user profile - encrypted response
router.get('/:userId', authMiddleware, async (req, res) => {
  await getUserProfile(req, res);
});

// Route to delete a user profile - encrypted response
router.delete('/:userId', authMiddleware, async (req, res) => {
  await deleteUserProfile(req, res);
});

export default router;
