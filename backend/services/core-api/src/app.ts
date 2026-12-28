import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from root .env file
// app.ts is at services/core-api/src/app.ts, so we need to go up 3 levels
const envPath = path.join(__dirname, '../../../.env');
console.log('[dotenv] Loading .env from:', envPath);
const envResult = dotenv.config({ path: envPath });
const envError = envResult.error as NodeJS.ErrnoException | undefined;
if (envError && envError.code !== 'ENOENT') {
  console.warn('[dotenv] Error loading .env:', envError.message);
} else {
  console.log('[dotenv] Successfully loaded .env file');
}

import config from './config/environment';
import connectDB from './config/database';
import { connectRedis, redisClient } from './config/redis';
import { errorHandler } from './middleware/errorHandler';
import { configureSecurityHeaders } from './middleware/security/securityHeaders';
import { auditLogger, initializeAuditLogger } from './middleware/security/auditLogger';

const app: Express = express();

/**
 * Middleware Setup
 */

// Initialize audit logging
initializeAuditLogger();

// Apply security headers first
configureSecurityHeaders(app);

// CORS configuration - Restricted to allowed origins for local development
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:8080')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const isLocalDevelopmentOrigin = (origin: string): boolean => {
  try {
    const url = new URL(origin);
    return url.protocol === 'http:' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
  } catch {
    return false;
  }
};

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl)
    if (!origin) return callback(null, true);

    const isAllowedOrigin = allowedOrigins.includes(origin) ||
      (process.env.NODE_ENV !== 'production' && isLocalDevelopmentOrigin(origin));

    if (isAllowedOrigin) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Request-ID',
    'X-Content-Encrypted',
    'X-Encryption-Key-Id',
    'X-Encryption-Supported',
    'X-Encryption-Version',
    'X-Key-Rotation-Interval',
  ],
  maxAge: 86400 // 24 hours
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Apply audit logging middleware
app.use(auditLogger);

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  console.log(`[Core API] Incoming request: ${req.method} ${req.path}`);
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[Core API] ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
  });
  next();
});

/**
 * Health Check Route (before DB connection)
 */
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'Core API is running',
    service: 'core-api',
    timestamp: new Date().toISOString()
  });
});

/**
 * Test route to verify routing works
 */
app.get('/test-direct', (req: Request, res: Response) => {
  res.json({ message: 'Direct route works' });
});

/**
 * Initialize Application
 */
const initializeApp = async (): Promise<void> => {
  try {
    // Connect to MongoDB
    await connectDB();
    console.log('[Core API] Database initialization complete');

    await connectRedis();
    console.log('[Core API] Redis connection ready');

    // Import and initialize routes
    const authRoutes = require('./routes/auth').default;
    console.log('[Core API] Auth routes loaded:', typeof authRoutes);
    
    // Register auth routes
    app.use('/api/auth', authRoutes);
    console.log('[Core API] Auth routes registered at /api/auth');
    
    const userRoutes = require('./routes/user').default;
    const filterRoutes = require('./routes/filter').default;
    const modeRoutes = require('./routes/modes').default;
    const ninjaRoutes = require('./routes/ninja').default;
    const roamRoutes = require('./routes/roam').default;
    const backdoorRoutes = require('./routes/backdoor').default;
    const healthRoutes = require('./routes/health').default;
    const otpRoutes = require('./routes/otp').default;
    const placeRoutes = require('./routes/place').default;
    const interestRoutes = require('./routes/interest').default;
    const matchRoutes = require('./routes/match').default;
    // Chat stays disabled until full abuse moderation and privacy behavior are reviewed.
    const datingPostsRoutes = require('./routes/datingPosts').default;
    const rewardsRoutes = require('./routes/rewards').default;
    
    app.use('/api/users', userRoutes);
    app.use('/api/filters', filterRoutes);
    app.use('/api/modes', modeRoutes);
    app.use('/api/ninja', ninjaRoutes);
    app.use('/api/roam', roamRoutes);
    app.use('/api/backdoor', backdoorRoutes);
    app.use('/api/health', healthRoutes);
    app.use('/api/otp', otpRoutes);
    app.use('/api/places', placeRoutes);
    app.use('/api/interests', interestRoutes);
    app.use('/api/matches', matchRoutes);
    app.use('/api/dating-posts', datingPostsRoutes);
    app.use('/api/rewards', rewardsRoutes);
    // app.use('/api/chats', chatRoutes);

    // Import and initialize API Gateway (routes to other microservices)
    const apiGateway = require('./gateway/apiGateway').default;
    app.use('/', apiGateway);

    console.log('[Core API] Routes initialized');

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

    // Start event processor for Worker Service events
    const { startEventProcessor } = require('./services/match/eventProcessor');
    startEventProcessor();
    console.log('[Core API] Event processor started');
  } catch (error) {
    console.error('[Core API] Initialization error:', error);
    process.exit(1);
  }
};

/**
 * Start Server
 */
const startServer = async (): Promise<void> => {
  try {
    await initializeApp();

    const server = app.listen(config.port, '0.0.0.0', () => {
      console.log(`[Core API] Server running on http://0.0.0.0:${config.port}`);
      console.log(`[Core API] Environment: ${config.nodeEnv}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('[Core API] SIGTERM received, shutting down gracefully');
      const { stopEventProcessor } = require('./services/match/eventProcessor');
      stopEventProcessor();
      server.close(() => {
        void redisClient.quit();
        console.log('[Core API] Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      console.log('[Core API] SIGINT received, shutting down gracefully');
      const { stopEventProcessor } = require('./services/match/eventProcessor');
      stopEventProcessor();
      server.close(() => {
        void redisClient.quit();
        console.log('[Core API] Server closed');
        process.exit(0);
      });
    });
  } catch (error) {
    console.error('[Core API] Failed to start server:', error);
    process.exit(1);
  }
};

// Start the server if this is the main module
if (require.main === module) {
  startServer();
}

export { app };
