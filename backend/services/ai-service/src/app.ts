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
    console.log(`[AI Service] ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
  });
  next();
});

/**
 * Health Check Route (before DB connection)
 */
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'AI Service is running',
    service: 'ai-service',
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
    console.log('[AI Service] Database initialization complete');

    console.log('[AI Service] Face detection models will load on the first analysis request');

    console.log('[AI Service] Routes initialized');
  } catch (error) {
    console.error('[AI Service] Initialization error:', error);
    process.exit(1);
  }
};

// Import and initialize routes (synchronously for testing)
const recommendationsRouter = require('./routes/recommendations').default;
const analysisRouter = require('./routes/analysis').default;
const discoveryRouter = require('./routes/discovery').default;
const healthRouter = require('./routes/health').default;

app.use('/api', recommendationsRouter);
app.use('/api', analysisRouter);
app.use('/api', discoveryRouter);
app.use('/api', healthRouter);

// Error Handling Middleware (must be after routes)
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  errorHandler(err, req, res, next);
});

// 404 Handler (must be last)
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
      console.log(`[AI Service] Server running on http://0.0.0.0:${config.port}`);
      console.log(`[AI Service] Environment: ${config.nodeEnv}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('[AI Service] SIGTERM received, shutting down gracefully');
      server.close(() => {
        console.log('[AI Service] Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      console.log('[AI Service] SIGINT received, shutting down gracefully');
      server.close(() => {
        console.log('[AI Service] Server closed');
        process.exit(0);
      });
    });
  } catch (error) {
    console.error('[AI Service] Failed to start server:', error);
    process.exit(1);
  }
};

// Start the server if this is the main module
if (require.main === module) {
  startServer();
}

export { app };
