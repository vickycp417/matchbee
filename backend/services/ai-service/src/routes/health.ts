import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { getFaceModelStatus } from '../services/analysis/faceModelStatus';

const router = Router();

router.get('/health', (_req: Request, res: Response) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  const faceModels = getFaceModelStatus();
  const healthy = databaseConnected;

  res.status(healthy ? 200 : 503).json({
    success: healthy,
    service: 'ai-service',
    timestamp: new Date().toISOString(),
    database: {
      connected: databaseConnected,
      status: ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown',
    },
    models: { faceDetection: faceModels },
    message: healthy ? 'AI service is ready' : 'Database is unavailable',
  });
});

export default router;
