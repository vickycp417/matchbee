import express from 'express';
import mongoose from 'mongoose';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = express.Router();

// Apply API encryption middleware to health routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: false, // Health checks typically don't need request encryption
  skipRoutes: [], 
  skipMethods: ['OPTIONS']
}));

// Add encryption headers
router.use(addEncryptionHeaders());

/**
 * @route   GET /health
 * @desc    Health check endpoint for the application
 * @access  Public
 */
router.get('/', async (req, res) => {
  try {
    // Check database connection
    const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    
    // Basic health check response
    const healthCheck = {
      status: 'ok',
      timestamp: new Date(),
      uptime: process.uptime(),
      database: {
        status: dbStatus
      },
      environment: process.env.NODE_ENV
    };
    
    res.status(200).json(healthCheck);
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(500).json({
      status: 'error',
      message: 'Health check failed',
      timestamp: new Date()
    });
  }
});

export default router;
