import { Router, Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import serviceAuthMiddleware from '../middleware/auth';
import analysisController from '../controllers/analysisController';

const router = Router();

/**
 * Validation middleware for photo analysis requests
 */
const validatePhotoAnalysisRequest = [
  body('photoUrls')
    .isArray({ min: 1 })
    .withMessage('photoUrls must be a non-empty array'),
  
  body('photoUrls.*')
    .isString()
    .trim()
    .notEmpty()
    .isURL()
    .withMessage('Each photoUrl must be a valid URL string'),
];

/**
 * Validation middleware for face analysis requests
 */
const validateFaceAnalysisRequest = [
  body('photoUrls')
    .isArray({ min: 1 })
    .withMessage('photoUrls must be a non-empty array'),
  
  body('photoUrls.*')
    .isString()
    .trim()
    .notEmpty()
    .isURL()
    .withMessage('Each photoUrl must be a valid URL string'),
];

/**
 * POST /api/analysis/photos
 * Analyze photos for quality and face detection
 * 
 * Request:
 * {
 *   "photoUrls": ["url1", "url2", "url3"]
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "results": [
 *     {
 *       "url": "url1",
 *       "quality": 0.85,
 *       "faceDetected": true,
 *       "brightness": 0.8,
 *       "clarity": 0.9,
 *       "faceRatio": 1.2,
 *       "features": {...}
 *     }
 *   ],
 *   "count": 3
 * }
 */
router.post(
  '/analysis/photos',
  serviceAuthMiddleware,
  validatePhotoAnalysisRequest,
  analysisController.analyzePhotos
);

/**
 * POST /api/analysis/faces
 * Analyze faces in photos for facial features and compatibility
 * 
 * Request:
 * {
 *   "photoUrls": ["url1", "url2"]
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "results": [
 *     {
 *       "url": "url1",
 *       "faceDetected": true,
 *       "features": {
 *         "faceShape": "Oval",
 *         "eyeColor": "Brown",
 *         "noseLengthType": "Average",
 *         "mouthWidthType": "Average",
 *         "eyebrowDistance": "Average",
 *         "lipFullness": "Average",
 *         "eyeOpenness": "Average",
 *         "foreheadHeight": "Average"
 *       },
 *       "faceRatio": 1.2
 *     }
 *   ],
 *   "count": 2
 * }
 */
router.post(
  '/analysis/faces',
  serviceAuthMiddleware,
  validateFaceAnalysisRequest,
  analysisController.analyzeFaces
);

export default router;
