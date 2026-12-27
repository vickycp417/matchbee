import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import config from './config/environment';
import connectDB from './config/database';
import { errorHandler } from './middleware/errorHandler';

dotenv.config();

const app: Express = express();

/**
 * Middleware Setup
 */

// CORS configuration
app.use(cors({
  origin: true,
  credentials: true,
}));

// Body parsing middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.is('multipart/form-data')) {
    return next();
  }
  express.json()(req, res, () => {
    express.urlencoded({ extended: true })(req, res, next);
  });
});

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[Worker Service] ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
  });
  next();
});

/**
 * Health Check Route (before DB connection)
 */
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'Worker Service is running',
    service: 'worker-service',
    timestamp: new Date().toISOString()
  });
});

/**
 * Initialize Application
 */
const initializeApp = async (): Promise<void> => {
  try {
    // Connect to MongoDB
    await connectDB();
    console.log('[Worker Service] Database initialization complete');

    // Import and initialize routes
    const eventRoutes = require('./routes/events').default;
    const notificationRoutes = require('./routes/notifications').default;
    const gamificationRoutes = require('./routes/gamification').default;
    const jobRoutes = require('./routes/jobs').default;
    const healthRoutes = require('./routes/health').default;
    
    app.use('/api/events', eventRoutes);
    app.use('/api/notifications', notificationRoutes);
    app.use('/api/gamification', gamificationRoutes);
    app.use('/api/jobs', jobRoutes);
    app.use('/api/health', healthRoutes);

    console.log('[Worker Service] Routes initialized');

    // Start job scheduler
    const { startJobScheduler } = require('./services/jobs/jobScheduler');
    startJobScheduler();
    console.log('[Worker Service] Job scheduler started');
  } catch (error) {
    console.error('[Worker Service] Initialization error:', error);
    process.exit(1);
  }
};

/**
 * Error Handling Middleware (must be last)
 */
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  errorHandler(err, req, res, next);
});

/**
 * 404 Handler
 */
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    code: 'NOT_FOUND',
    path: req.path
  });
});

/**
 * Start Server
 */
const startServer = async (): Promise<void> => {
  try {
    await initializeApp();

    const server = app.listen(config.port, '0.0.0.0', () => {
      console.log(`[Worker Service] Server running on http://0.0.0.0:${config.port}`);
      console.log(`[Worker Service] Environment: ${config.nodeEnv}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('[Worker Service] SIGTERM received, shutting down gracefully');
      const { stopJobScheduler } = require('./services/jobs/jobScheduler');
      stopJobScheduler();
      server.close(() => {
        console.log('[Worker Service] Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      console.log('[Worker Service] SIGINT received, shutting down gracefully');
      const { stopJobScheduler } = require('./services/jobs/jobScheduler');
      stopJobScheduler();
      server.close(() => {
        console.log('[Worker Service] Server closed');
        process.exit(0);
      });
    });
  } catch (error) {
    console.error('[Worker Service] Failed to start server:', error);
    process.exit(1);
  }
};

// Start the server if this is the main module
if (require.main === module) {
  startServer();
}

export { app };
