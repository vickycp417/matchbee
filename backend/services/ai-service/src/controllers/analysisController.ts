import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import { asyncHandler, createApiError } from '../middleware/errorHandler';
import { processImage } from '../services/analysis/faceAnalysisService';
import { calculatePhotoQuality } from '../services/analysis/photoQualityService';

/**
 * Analysis Controller
 * Handles photo and face analysis requests from Core API
 */
class AnalysisController {
  /**
   * Analyze photos for quality and face detection
   * POST /api/analysis/photos
   * 
   * Request body:
   * {
   *   photoUrls: string[]
   * }
   * 
   * Response:
   * {
   *   success: true,
   *   results: [
   *     {
   *       url: string,
   *       quality: number (0-1),
   *       faceDetected: boolean,
   *       brightness: number (0-1),
   *       clarity: number (0-1)
   *     }
   *   ]
   * }
   */
  analyzePhotos = asyncHandler(
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw createApiError(
          'Validation failed',
          400,
          'VALIDATION_ERROR',
          errors.array()
        );
      }

      const { photoUrls } = req.body;

      // Analyze each photo
      const results = await Promise.all(
        photoUrls.map(async (url: string) => {
          try {
            // Process image for face detection and features
            const faceAnalysis = await processImage(url);
            
            // Calculate photo quality metrics
            const qualityMetrics = await calculatePhotoQuality(url);

            return {
              url,
              quality: qualityMetrics.overallQuality,
              faceDetected: faceAnalysis.faceRatio !== null,
              brightness: qualityMetrics.brightness,
              clarity: qualityMetrics.clarity,
              faceRatio: faceAnalysis.faceRatio,
              features: faceAnalysis.features
            };
          } catch (error) {
            console.error(`[Analysis] Error analyzing photo ${url}:`, error);
            return {
              url,
              quality: 0,
              faceDetected: false,
              brightness: 0,
              clarity: 0,
              error: 'Failed to analyze photo'
            };
          }
        })
      );

      res.status(200).json({
        success: true,
        results,
        count: results.length
      });
    }
  );

  /**
   * Analyze faces in photos for facial features and compatibility
   * POST /api/analysis/faces
   * 
   * Request body:
   * {
   *   photoUrls: string[]
   * }
   * 
   * Response:
   * {
   *   success: true,
   *   results: [
   *     {
   *       url: string,
   *       faceDetected: boolean,
   *       features: {
   *         faceShape: string,
   *         eyeColor: string,
   *         noseLengthType: string,
   *         mouthWidthType: string,
   *         eyebrowDistance: string,
   *         lipFullness: string,
   *         eyeOpenness: string,
   *         foreheadHeight: string
   *       }
   *     }
   *   ]
   * }
   */
  analyzeFaces = asyncHandler(
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw createApiError(
          'Validation failed',
          400,
          'VALIDATION_ERROR',
          errors.array()
        );
      }

      const { photoUrls } = req.body;

      // Analyze faces in each photo
      const results = await Promise.all(
        photoUrls.map(async (url: string) => {
          try {
            const faceAnalysis = await processImage(url);

            return {
              url,
              faceDetected: faceAnalysis.faceRatio !== null,
              features: faceAnalysis.features,
              faceRatio: faceAnalysis.faceRatio
            };
          } catch (error) {
            console.error(`[Analysis] Error analyzing face in ${url}:`, error);
            return {
              url,
              faceDetected: false,
              features: {
                faceShape: 'Unknown',
                eyeColor: 'Unknown',
                noseLengthType: 'Unknown',
                mouthWidthType: 'Unknown',
                eyebrowDistance: 'Unknown',
                lipFullness: 'Unknown',
                eyeOpenness: 'Unknown',
                foreheadHeight: 'Unknown'
              },
              error: 'Failed to analyze face'
            };
          }
        })
      );

      res.status(200).json({
        success: true,
        results,
        count: results.length
      });
    }
  );
}

export default new AnalysisController();
