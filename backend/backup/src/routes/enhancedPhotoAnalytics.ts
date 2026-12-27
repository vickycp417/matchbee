import express from 'express';
import {
  getUserPhotoAnalytics,
  getMainPhotoRecommendation,
  setMainPhoto,
  getReceivedCompliments,
  getSentCompliments,
  markComplimentsAsSeen,
  trackPhotoView,
  sendPhotoCompliment,
  respondToCompliment
} from '../controllers/photoAnalyticsController';
import { authenticateToken } from '../middleware/auth';
import photoScoringML from '../services/ai/photoScoringML';
import smartNotificationService from '../services/ai/smartNotificationService';
import { extractAdvancedFacialFeatures, calculateEnhancedFacialCompatibility } from '../services/ai/analysis/advancedFaceAnalysisService';
import User from '../models/User';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Existing photo analytics routes (re-exported)
router.post('/track-view', trackPhotoView);
router.post('/compliment', sendPhotoCompliment);
router.put('/compliment/:complimentId/respond', respondToCompliment);
router.get('/compliments/received', getReceivedCompliments);
router.get('/compliments/sent', getSentCompliments);
router.put('/compliments/mark-seen', markComplimentsAsSeen);
router.get('/analytics', getUserPhotoAnalytics);
router.get('/recommendation', getMainPhotoRecommendation);
router.put('/main-photo', setMainPhoto);

// NEW AI-ENHANCED ENDPOINTS

/**
 * Get AI-powered photo analytics with ML scoring
 * GET /api/photo-analytics/ai/comprehensive
 */
router.get('/ai/comprehensive', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const [basicAnalytics, mlScores, optimalOrder] = await Promise.all([
      getUserPhotoAnalytics(req, res), // Use existing function
      photoScoringML.scoreAllUserPhotos(userId),
      photoScoringML.getOptimalPhotoOrder(userId)
    ]);

    res.json({
      success: true,
      analytics: {
        basic: basicAnalytics,
        ml: {
          scores: mlScores,
          optimalOrder,
          summary: {
            totalPhotos: mlScores.length,
            averageScore: mlScores.reduce((sum, s) => sum + s.score.overallScore, 0) / mlScores.length,
            bestPerformingPhoto: mlScores[0]?.photoUrl,
            improvementPotential: optimalOrder.improvementPotential
          }
        }
      }
    });
  } catch (error) {
    console.error('Error in AI comprehensive analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Get AI compliment suggestions
 * GET /api/photo-analytics/ai/compliment-suggestions?photoUrl=...&targetUserId=...
 */
router.get('/ai/compliment-suggestions', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    const { photoUrl, targetUserId } = req.query;

    if (!photoUrl || !targetUserId) {
      return res.status(400).json({ error: 'photoUrl and targetUserId are required' });
    }

    const suggestions = await smartNotificationService.generateAIComplimentSuggestions(
      photoUrl as string,
      userId,
      targetUserId as string
    );

    res.json({
      success: true,
      suggestions: suggestions.slice(0, 5)
    });
  } catch (error) {
    console.error('Error generating AI compliment suggestions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Get ML photo performance prediction
 * GET /api/photo-analytics/ai/performance-prediction
 */
router.get('/ai/performance-prediction', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    const prediction = await photoScoringML.predictPhotoPerformance(userId);

    res.json({
      success: true,
      prediction
    });
  } catch (error) {
    console.error('Error getting performance prediction:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Get facial compatibility with another user
 * GET /api/photo-analytics/ai/facial-compatibility?targetUserId=...
 */
router.get('/ai/facial-compatibility', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    const { targetUserId } = req.query;

    if (!targetUserId) {
      return res.status(400).json({ error: 'targetUserId is required' });
    }

    const [user, targetUser] = await Promise.all([
      User.findById(userId),
      User.findById(targetUserId)
    ]);

    if (!user?.profilePictures?.[0] || !targetUser?.profilePictures?.[0]) {
      return res.status(400).json({ error: 'Both users must have profile pictures' });
    }

    const [userFeatures, targetFeatures] = await Promise.all([
      extractAdvancedFacialFeatures(user.profilePictures[0]),
      extractAdvancedFacialFeatures(targetUser.profilePictures[0])
    ]);

    if (!userFeatures || !targetFeatures) {
      return res.status(400).json({ error: 'Could not analyze facial features' });
    }

    const compatibility = await calculateEnhancedFacialCompatibility(userFeatures, targetFeatures);

    res.json({
      success: true,
      compatibility
    });
  } catch (error) {
    console.error('Error calculating facial compatibility:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Analyze specific photo with AI
 * POST /api/photo-analytics/ai/analyze-photo
 */
router.post('/ai/analyze-photo', async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    const { photoUrl } = req.body;

    if (!photoUrl) {
      return res.status(400).json({ error: 'photoUrl is required' });
    }

    const user = await User.findById(userId);
    if (!user?.profilePictures?.includes(photoUrl)) {
      return res.status(403).json({ error: 'You can only analyze your own photos' });
    }

    const [mlScore, faceFeatures] = await Promise.all([
      photoScoringML.calculateMLPhotoScore(userId, photoUrl),
      extractAdvancedFacialFeatures(photoUrl)
    ]);

    res.json({
      success: true,
      analysis: {
        photoUrl,
        mlScore,
        faceFeatures,
        recommendations: mlScore.recommendations
      }
    });
  } catch (error) {
    console.error('Error analyzing photo with AI:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;