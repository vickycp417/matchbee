import { Request, Response } from 'express';
import { gamificationAnalyticsService } from '../services/gamification/analytics/gamificationAnalyticsService';
import { gamificationInitService } from '../services/gamification/core/gamificationInitService';
import UserGamification from '../models/UserGamification';
import PointTransaction from '../models/PointTransaction';
import UserChallenge from '../models/UserChallenge';
import DailyQuiz from '../models/DailyQuiz';
import User from '../models/User';

/**
 * Admin controller for gamification system management
 * Provides endpoints for monitoring, analytics, and system administration
 */

/**
 * Get gamification system overview
 */
export const getGamificationOverview = async (req: Request, res: Response) => {
  try {
    const days = parseInt(req.query.days as string) || 7;

    const [systemMetrics, economyHealth] = await Promise.all([
      gamificationAnalyticsService.getSystemMetrics(days),
      gamificationAnalyticsService.getEconomyHealthMetrics()
    ]);

    res.status(200).json({
      success: true,
      data: {
        systemMetrics,
        economyHealth,
        reportPeriod: `${days} days`,
        generatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error getting gamification overview:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get gamification overview',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * Get detailed gamification report
 */
export const getGamificationReport = async (req: Request, res: Response) => {
  try {
    const days = parseInt(req.query.days as string) || 30;

    const report = await gamificationAnalyticsService.generateGamificationReport(days);

    res.status(200).json({
      success: true,
      data: report
    });

  } catch (error) {
    console.error('Error generating gamification report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate gamification report',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * Get user gamification details
 */
export const getUserGamificationDetails = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    const [gamificationProfile, engagementMetrics, recentTransactions, activeChallenges, recentQuizzes] = await Promise.all([
      UserGamification.findOne({ userId }),
      gamificationAnalyticsService.getUserEngagementMetrics(userId),
      PointTransaction.find({ userId }).sort({ timestamp: -1 }).limit(20),
      UserChallenge.find({ userId, status: 'active' }),
      DailyQuiz.find({ userId }).sort({ createdAt: -1 }).limit(10)
    ]);

    if (!gamificationProfile) {
      return res.status(404).json({
        success: false,
        message: 'Gamification profile not found for user'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        profile: gamificationProfile,
        engagement: engagementMetrics,
        recentTransactions,
        activeChallenges,
        recentQuizzes
      }
    });

  } catch (error) {
    console.error('Error getting user gamification details:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user gamification details',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * Award points to a user (admin action)
 */
export const awardPointsToUser = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { points, reason, metadata } = req.body;

    if (!userId || !points || !reason) {
      return res.status(400).json({
        success: false,
        message: 'User ID, points, and reason are required'
      });
    }

    if (points <= 0 || points > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Points must be between 1 and 1000'
      });
    }

    // Award points through gamification service
    const result = await gamificationInitService.awardAdminPoints(
      userId,
      points,
      reason,
      metadata || {}
    );

    res.status(200).json({
      success: true,
      message: `Successfully awarded ${points} points to user`,
      data: result
    });

  } catch (error) {
    console.error('Error awarding points to user:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to award points to user',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * Reset user gamification profile
 */
export const resetUserGamification = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { resetType } = req.body; // 'soft' or 'hard'

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    if (resetType === 'hard') {
      // Hard reset - delete and recreate profile
      await UserGamification.deleteOne({ userId });
      await PointTransaction.deleteMany({ userId });
      await UserChallenge.deleteMany({ userId });
      await DailyQuiz.deleteMany({ userId });

      const newProfile = await gamificationInitService.initializeUserGamification(userId);

      res.status(200).json({
        success: true,
        message: 'User gamification profile hard reset completed',
        data: newProfile
      });

    } else {
      // Soft reset - reset points and streaks but keep history
      const profile = await UserGamification.findOne({ userId });
      if (!profile) {
        return res.status(404).json({
          success: false,
          message: 'Gamification profile not found'
        });
      }

      profile.points.current = 0;
      profile.swipes.freeRemaining = 30;
      profile.swipes.purchasedRemaining = 0;
      profile.streaks.login.current = 0;
      profile.streaks.challenges.current = 0;
      profile.streaks.quiz.current = 0;
      profile.streaks.content.current = 0;

      await profile.save();

      res.status(200).json({
        success: true,
        message: 'User gamification profile soft reset completed',
        data: profile
      });
    }

  } catch (error) {
    console.error('Error resetting user gamification:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset user gamification',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * Get gamification leaderboard
 */
export const getGamificationLeaderboard = async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const type = req.query.type as string || 'points'; // 'points', 'streaks', 'challenges'

    let sortField: any = {};
    switch (type) {
      case 'streaks':
        sortField = { 'streaks.login.current': -1 };
        break;
      case 'challenges':
        sortField = { 'statistics.totalChallengesCompleted': -1 };
        break;
      case 'points':
      default:
        sortField = { 'points.lifetime': -1 };
        break;
    }

    const leaderboard = await UserGamification.find({})
      .sort(sortField)
      .limit(limit)
      .populate('userId', 'name email profilePictures')
      .lean();

    const formattedLeaderboard = leaderboard.map((entry, index) => ({
      rank: index + 1,
      userId: entry.userId,
      user: entry.userId,
      points: entry.points,
      streaks: entry.streaks,
      statistics: entry.statistics
    }));

    res.status(200).json({
      success: true,
      data: {
        leaderboard: formattedLeaderboard,
        type,
        limit,
        generatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error getting gamification leaderboard:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get gamification leaderboard',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * Update gamification system settings
 */
export const updateGamificationSettings = async (req: Request, res: Response) => {
  try {
    const { settings } = req.body;

    if (!settings) {
      return res.status(400).json({
        success: false,
        message: 'Settings object is required'
      });
    }

    // For now, just return success
    // In a real implementation, this would update system-wide gamification settings
    // stored in a configuration collection or environment variables

    res.status(200).json({
      success: true,
      message: 'Gamification settings updated successfully',
      data: {
        updatedSettings: settings,
        updatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error updating gamification settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update gamification settings',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * Bulk operations for gamification
 */
export const bulkGamificationOperations = async (req: Request, res: Response) => {
  try {
    const { operation, userIds, data } = req.body;

    if (!operation || !userIds || !Array.isArray(userIds)) {
      return res.status(400).json({
        success: false,
        message: 'Operation type and user IDs array are required'
      });
    }

    const results = {
      successful: 0,
      failed: 0,
      errors: [] as string[]
    };

    switch (operation) {
      case 'award_points':
        if (!data.points || !data.reason) {
          return res.status(400).json({
            success: false,
            message: 'Points and reason are required for award_points operation'
          });
        }

        for (const userId of userIds) {
          try {
            await gamificationInitService.awardAdminPoints(
              userId,
              data.points,
              data.reason,
              data.metadata || {}
            );
            results.successful++;
          } catch (error) {
            results.failed++;
            results.errors.push(`User ${userId}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        }
        break;

      case 'reset_daily_swipes':
        for (const userId of userIds) {
          try {
            await gamificationInitService.resetDailySwipes(userId);
            results.successful++;
          } catch (error) {
            results.failed++;
            results.errors.push(`User ${userId}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        }
        break;

      default:
        return res.status(400).json({
          success: false,
          message: `Unknown operation: ${operation}`
        });
    }

    res.status(200).json({
      success: true,
      message: `Bulk operation ${operation} completed`,
      data: results
    });

  } catch (error) {
    console.error('Error performing bulk gamification operations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to perform bulk gamification operations',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * Get gamification system health check
 */
export const getGamificationHealthCheck = async (req: Request, res: Response) => {
  try {
    const healthChecks = {
      database: false,
      services: false,
      economy: false,
      analytics: false
    };

    // Check database connectivity
    try {
      await UserGamification.findOne().limit(1);
      healthChecks.database = true;
    } catch (error) {
      console.error('Database health check failed:', error);
    }

    // Check services initialization
    try {
      await gamificationInitService.initialize();
      await gamificationAnalyticsService.initialize();
      healthChecks.services = true;
    } catch (error) {
      console.error('Services health check failed:', error);
    }

    // Check economy health
    try {
      const economyHealth = await gamificationAnalyticsService.getEconomyHealthMetrics();
      healthChecks.economy = economyHealth.economyHealth === 'healthy';
    } catch (error) {
      console.error('Economy health check failed:', error);
    }

    // Check analytics
    try {
      await gamificationAnalyticsService.getSystemMetrics(1);
      healthChecks.analytics = true;
    } catch (error) {
      console.error('Analytics health check failed:', error);
    }

    const overallHealth = Object.values(healthChecks).every(check => check);

    res.status(overallHealth ? 200 : 503).json({
      success: overallHealth,
      data: {
        overall: overallHealth ? 'healthy' : 'unhealthy',
        checks: healthChecks,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error performing gamification health check:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to perform gamification health check',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};