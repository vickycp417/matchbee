import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
dotenv.config();

import authRoutes from './routes/auth';
import userRoutes from './routes/user';
import matchRoutes from './routes/match';
import chatRoutes from './routes/chat';
// import adminRoutes from './routes/admin';
import otpRoutes from './routes/otp';
import placeRoutes from './routes/place';
import interestRoutes from './routes/interest';
import filterRoutes from './routes/filter';
import engagementRoutes from './routes/engagement';
import notificationRoutes from './routes/notification';
import healthRoutes from './routes/health';
import modeRoutes from './routes/modes';
import ninjaRoutes from './routes/ninja';
import roamRoutes from './routes/roam';
import backdoorRoutes from './routes/backdoor';
import datingPostRoutes from './routes/datingPostRoutes';
import rewardsRoutes from './routes/rewardsRoutes';
import gamificationRoutes from './routes/gamificationRoutes';
import gamificationAdminRoutes from './routes/gamificationAdminRoutes';
import emergencySwipeRoutes from './routes/emergencySwipeRoutes';
import adsRoutes from './routes/ads';
import secureFilesRoutes from './routes/secureFiles';
import encryptionRoutes from './routes/encryption';
import notificationsRoutes from './routes/notifications';
import unifiedFeaturesRoutes from './routes/unifiedFeatures';
import adminRoutes from './routes/admin';
import photoAnalyticsRoutes from './routes/photoAnalytics';
import { connectDB } from './config/database';
import { ScheduledNotificationService } from './services/notifications/delivery/scheduledNotificationService';
import cron from 'node-cron';
import autoExpireNinjaMatches from './jobs/autoExpireNinjaMatches';
import dailyGamificationReset from './jobs/dailyGamificationReset';




const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Middleware (must be before routes)
app.use(cors({
  origin: true,
  credentials: true,
}));

// Conditional body parsing - skip for multipart/form-data
app.use((req, res, next) => {
  if (req.is('multipart/form-data')) {
    // Skip body parsing for multipart requests - let multer handle it
    return next();
  }
  // Apply JSON and URL-encoded parsing for other requests
  express.json()(req, res, () => {
    express.urlencoded({ extended: true })(req, res, next);
  });
});

// Connect to MongoDB and initialize services
async function initializeApp() {
  await connectDB();
  
  // Initialize notification cron jobs
  ScheduledNotificationService.initialize();

  // Initialize discovery reset service
  try {
    const { discoveryResetService } = await import('./services/ai/discovery/discoveryResetService');
    console.log('Discovery reset service initialized successfully');
  } catch (e) {
    console.error('Failed to initialize discovery reset service:', e);
  }

  // Schedule auto-expiry for ninja matches every 60 minutes (every hour)
  try {
    cron.schedule('0 * * * *', async () => {
      try {
        const result = await autoExpireNinjaMatches();
        if (result && result.expired) {
          console.log(`[autoExpireNinjaMatches] Expired ${result.expired} ninja matches`);
        }
      } catch (e) {
        console.error('Error running autoExpireNinjaMatches:', e);
      }
    });

    console.log('Scheduled autoExpireNinjaMatches to run every 60 minutes (hourly)');
  } catch (e) {
    console.error('Failed to schedule autoExpireNinjaMatches cron job:', e);
  }

  // Schedule daily gamification reset at midnight
  try {
    cron.schedule('0 0 * * *', async () => {
      try {
        const result = await dailyGamificationReset();
        if (result.success) {
          console.log(`[dailyGamificationReset] Reset completed: ${result.swipeResets.reset} users`);
        } else {
          console.error('[dailyGamificationReset] Reset failed');
        }
      } catch (e) {
        console.error('Error running dailyGamificationReset:', e);
      }
    });

    console.log('Scheduled dailyGamificationReset to run daily at midnight');
  } catch (e) {
    console.error('Failed to schedule dailyGamificationReset cron job:', e);
  }
}

// Initialize app
initializeApp().catch(console.error);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', otpRoutes);
app.use('/api/places', placeRoutes);
app.use('/api/interests/', interestRoutes);
app.use('/api/filters', filterRoutes);
app.use('/api/engagement', engagementRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/health', healthRoutes);

// Multi-mode routes
app.use('/api/modes', modeRoutes);
app.use('/api/ninja', ninjaRoutes);
app.use('/api/roam', roamRoutes);
app.use('/api/backdoor', backdoorRoutes);

// Dating posts feature
app.use('/api/dating-posts', datingPostRoutes);

// Rewards system
app.use('/api/rewards', rewardsRoutes);

// Gamification system
app.use('/api/gamification', gamificationRoutes);

// Emergency swipe system
app.use('/api/emergency-swipes', emergencySwipeRoutes);

// Gamification admin routes
app.use('/api/admin/gamification', gamificationAdminRoutes);

// Utility routes
app.use('/api/ads', adsRoutes);
app.use('/api/files', secureFilesRoutes);
app.use('/api/encryption', encryptionRoutes);
app.use('/api/notifications-v2', notificationsRoutes);
app.use('/api/unified', unifiedFeaturesRoutes);

// Photo analytics routes
app.use('/api/photo-analytics', photoAnalyticsRoutes);

// app.use('/api/aiface/', aiFaceRouts)

// Global error handling middleware
// app.use(ErrorHandler.handle());

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on http://0.0.0.0:${PORT}`);
});

export { app };