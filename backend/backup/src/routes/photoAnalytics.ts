import express from 'express';
import {
  trackPhotoView,
  sendPhotoCompliment,
  respondToCompliment,
  getUserPhotoAnalytics,
  getMainPhotoRecommendation,
  setMainPhoto,
  getReceivedCompliments,
  getSentCompliments,
  markComplimentsAsSeen
} from '../controllers/photoAnalyticsController';
import authMiddleware from '../middleware/auth';

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Photo view tracking
router.post('/track-view', trackPhotoView);

// Photo compliments
router.post('/compliment', sendPhotoCompliment);
router.put('/compliment/:complimentId/respond', respondToCompliment);
router.get('/compliments/received', getReceivedCompliments);
router.get('/compliments/sent', getSentCompliments);
router.put('/compliments/mark-seen', markComplimentsAsSeen);

// Photo analytics
router.get('/analytics', getUserPhotoAnalytics);
router.get('/recommendation', getMainPhotoRecommendation);
router.put('/main-photo', setMainPhoto);

export default router;