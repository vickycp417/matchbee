import { Router, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

const router = Router();

/**
 * Health Check Status Interface
 */
interface HealthCheckStatus {
  success: boolean;
  service: string;
  timestamp: string;
  database: {
    connected: boolean;
    status: string;
  };
  models: {
    faceDetection: {
      available: boolean;
      status: string;
    };
    photoScoring: {
      available: boolean;
      status: string;
    };
  };
  message: string;
}

/**
 * Check database connectivity
 */
const checkDatabaseConnectivity = async (): Promise<{ connected: boolean; status: string }> => {
  try {
    const readyState = mongoose.connection.readyState;
    
    // readyState: 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
    const connected = readyState === 1;
    const statusMap: { [key: number]: string } = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting'
    };
    
    return {
      connected,
      status: statusMap[readyState] || 'unknown'
    };
  } catch (error) {
    console.error('[Health Check] Database connectivity check failed:', error);
    return {
      connected: false,
      status: 'error'
    };
  }
};

/**
 * Check face detection model availability
 */
const checkFaceDetectionModels = async (): Promise<{ available: boolean; status: string }> => {
  try {
    // Import face-api to check if models are loaded
    const faceapi = require('face-api.js');
    
    // Check if the required nets are available
    const requiredNets = ['ssdMobilenetv1', 'faceLandmark68Net', 'faceRecognitionNet'];
    const allAvailable = requiredNets.every((net: string) => {
      return faceapi.nets && faceapi.nets[net];
    });
    
    if (allAvailable) {
      return {
        available: true,
        status: 'ready'
      };
    } else {
      return {
        available: false,
        status: 'not_loaded'
      };
    }
  } catch (error) {
    console.error('[Health Check] Face detection model check failed:', error);
    return {
      available: false,
      status: 'error'
    };
  }
};

/**
 * Check photo scoring ML availability
 */
const checkPhotoScoringML = async (): Promise<{ available: boolean; status: string }> => {
  try {
    // Photo scoring ML is a custom service that doesn't require external model loading
    // It uses analytics data from the database
    // Check if we can access the PhotoAnalytics models
    const PhotoStats = require('../models/PhotoAnalytics')?.PhotoStats;
    
    if (PhotoStats) {
      return {
        available: true,
        status: 'ready'
      };
    } else {
      return {
        available: false,
        status: 'not_loaded'
      };
    }
  } catch (error) {
    console.error('[Health Check] Photo scoring ML check failed:', error);
    return {
      available: false,
      status: 'error'
    };
  }
};

/**
 * GET /api/health
 * Comprehensive health check endpoint
 * 
 * Returns:
 * - 200 OK if service is healthy (database connected and models available)
 * - 503 Service Unavailable if database is disconnected or critical models are unavailable
 */
router.get('/health', async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Check database connectivity
    const dbStatus = await checkDatabaseConnectivity();
    
    // Check model availability
    const faceModelsStatus = await checkFaceDetectionModels();
    const photoScoringStatus = await checkPhotoScoringML();
    
    // Determine overall health
    const isHealthy = dbStatus.connected && faceModelsStatus.available;
    const statusCode = isHealthy ? 200 : 503;
    
    const response: HealthCheckStatus = {
      success: isHealthy,
      service: 'ai-service',
      timestamp: new Date().toISOString(),
      database: {
        connected: dbStatus.connected,
        status: dbStatus.status
      },
      models: {
        faceDetection: {
          available: faceModelsStatus.available,
          status: faceModelsStatus.status
        },
        photoScoring: {
          available: photoScoringStatus.available,
          status: photoScoringStatus.status
        }
      },
      message: isHealthy 
        ? 'AI Service is healthy' 
        : 'AI Service is degraded'
    };
    
    res.status(statusCode).json(response);
  } catch (error) {
    console.error('[Health Check] Unexpected error during health check:', error);
    
    const response: HealthCheckStatus = {
      success: false,
      service: 'ai-service',
      timestamp: new Date().toISOString(),
      database: {
        connected: false,
        status: 'error'
      },
      models: {
        faceDetection: {
          available: false,
          status: 'error'
        },
        photoScoring: {
          available: false,
          status: 'error'
        }
      },
      message: 'AI Service health check failed'
    };
    
    res.status(503).json(response);
  }
});

export default router;
