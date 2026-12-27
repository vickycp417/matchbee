/**
 * API Gateway
 * Routes all requests to appropriate microservices
 * Provides a single entry point for the UI
 */

import { Router, Request, Response, NextFunction } from 'express';
import axios from 'axios';
import Logger from '../utils/logger';

const logger = new Logger('APIGateway');

const router = Router();

// Service URLs
const SERVICES = {
  AI: process.env.AI_SERVICE_URL || 'http://localhost:5001',
  WORKER: process.env.WORKER_SERVICE_URL || 'http://localhost:5002',
};

/**
 * Forward request to AI Service
 */
router.all('/api/recommendations*', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info(`[Gateway] Forwarding to AI Service: ${req.method} ${req.path}`);
    
    const response = await axios({
      method: req.method as any,
      url: `${SERVICES.AI}${req.path}`,
      data: req.body,
      headers: {
        ...req.headers,
        'X-Forwarded-For': req.ip,
        'X-Forwarded-Proto': req.protocol,
      },
      validateStatus: () => true, // Don't throw on any status
    });

    res.status(response.status).json(response.data);
  } catch (error) {
    logger.error(`[Gateway] Error forwarding to AI Service: ${req.path}`, error as Error);
    res.status(503).json({
      success: false,
      message: 'AI Service unavailable',
      code: 'SERVICE_UNAVAILABLE',
    });
  }
});

/**
 * Forward request to AI Service - Analysis endpoints
 */
router.all('/api/analysis*', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info(`[Gateway] Forwarding to AI Service: ${req.method} ${req.path}`);
    
    const response = await axios({
      method: req.method as any,
      url: `${SERVICES.AI}${req.path}`,
      data: req.body,
      headers: {
        ...req.headers,
        'X-Forwarded-For': req.ip,
        'X-Forwarded-Proto': req.protocol,
      },
      validateStatus: () => true,
    });

    res.status(response.status).json(response.data);
  } catch (error) {
    logger.error(`[Gateway] Error forwarding to AI Service: ${req.path}`, error as Error);
    res.status(503).json({
      success: false,
      message: 'AI Service unavailable',
      code: 'SERVICE_UNAVAILABLE',
    });
  }
});

/**
 * Forward request to AI Service - Discovery endpoints
 */
router.all('/api/discovery*', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info(`[Gateway] Forwarding to AI Service: ${req.method} ${req.path}`);
    
    const response = await axios({
      method: req.method as any,
      url: `${SERVICES.AI}${req.path}`,
      data: req.body,
      headers: {
        ...req.headers,
        'X-Forwarded-For': req.ip,
        'X-Forwarded-Proto': req.protocol,
      },
      validateStatus: () => true,
    });

    res.status(response.status).json(response.data);
  } catch (error) {
    logger.error(`[Gateway] Error forwarding to AI Service: ${req.path}`, error as Error);
    res.status(503).json({
      success: false,
      message: 'AI Service unavailable',
      code: 'SERVICE_UNAVAILABLE',
    });
  }
});

/**
 * Forward request to Worker Service - Events endpoints
 */
router.all('/api/events*', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info(`[Gateway] Forwarding to Worker Service: ${req.method} ${req.path}`);
    
    const response = await axios({
      method: req.method as any,
      url: `${SERVICES.WORKER}${req.path}`,
      data: req.body,
      headers: {
        ...req.headers,
        'X-Forwarded-For': req.ip,
        'X-Forwarded-Proto': req.protocol,
      },
      validateStatus: () => true,
    });

    res.status(response.status).json(response.data);
  } catch (error) {
    logger.error(`[Gateway] Error forwarding to Worker Service: ${req.path}`, error as Error);
    res.status(503).json({
      success: false,
      message: 'Worker Service unavailable',
      code: 'SERVICE_UNAVAILABLE',
    });
  }
});

/**
 * Forward request to Worker Service - Notifications endpoints
 */
router.all('/api/notifications*', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info(`[Gateway] Forwarding to Worker Service: ${req.method} ${req.path}`);
    
    const response = await axios({
      method: req.method as any,
      url: `${SERVICES.WORKER}${req.path}`,
      data: req.body,
      headers: {
        ...req.headers,
        'X-Forwarded-For': req.ip,
        'X-Forwarded-Proto': req.protocol,
      },
      validateStatus: () => true,
    });

    res.status(response.status).json(response.data);
  } catch (error) {
    logger.error(`[Gateway] Error forwarding to Worker Service: ${req.path}`, error as Error);
    res.status(503).json({
      success: false,
      message: 'Worker Service unavailable',
      code: 'SERVICE_UNAVAILABLE',
    });
  }
});

/**
 * Forward request to Worker Service - Gamification endpoints
 */
router.all('/api/gamification*', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info(`[Gateway] Forwarding to Worker Service: ${req.method} ${req.path}`);
    
    const response = await axios({
      method: req.method as any,
      url: `${SERVICES.WORKER}${req.path}`,
      data: req.body,
      headers: {
        ...req.headers,
        'X-Forwarded-For': req.ip,
        'X-Forwarded-Proto': req.protocol,
      },
      validateStatus: () => true,
    });

    res.status(response.status).json(response.data);
  } catch (error) {
    logger.error(`[Gateway] Error forwarding to Worker Service: ${req.path}`, error as Error);
    res.status(503).json({
      success: false,
      message: 'Worker Service unavailable',
      code: 'SERVICE_UNAVAILABLE',
    });
  }
});

/**
 * Forward request to Worker Service - Jobs endpoints
 */
router.all('/api/jobs*', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info(`[Gateway] Forwarding to Worker Service: ${req.method} ${req.path}`);
    
    const response = await axios({
      method: req.method as any,
      url: `${SERVICES.WORKER}${req.path}`,
      data: req.body,
      headers: {
        ...req.headers,
        'X-Forwarded-For': req.ip,
        'X-Forwarded-Proto': req.protocol,
      },
      validateStatus: () => true,
    });

    res.status(response.status).json(response.data);
  } catch (error) {
    logger.error(`[Gateway] Error forwarding to Worker Service: ${req.path}`, error as Error);
    res.status(503).json({
      success: false,
      message: 'Worker Service unavailable',
      code: 'SERVICE_UNAVAILABLE',
    });
  }
});

export default router;
