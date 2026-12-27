import { Request, Response } from 'express';
import { 
  ActivityRewardService,
  WeeklyMilestoneService,
  StreakService
} from '../services/gamification';
import { PointsService } from '../services/gamification/core/pointsService';
import { SwipeManagementService } from '../services/gamification/core/swipeManagementService';

/**
 * Main Gamification Controller
 * Handles dashboard, points management, and swipe purchase endpoints
 */
export class GamificationController {
  private pointsService: PointsService;
  private swipeService: SwipeManagementService;
  private activityService: ActivityRewardService;
  private weeklyService: WeeklyMilestoneService;
  private streakService: StreakService;

  constructor() {
    this.pointsService = new PointsService();
    this.swipeService = new SwipeManagementService();
    this.activityService = new ActivityRewardService(this.pointsService);
    this.weeklyService = new WeeklyMilestoneService(this.pointsService);
    this.streakService = new StreakService(this.pointsService);
  }

  /**
   * Initialize all services
   */
  async initialize(): Promise<void> {
    await Promise.all([
      this.pointsService.initialize(),
      this.swipeService.initialize(),
      this.activityService.initialize(),
      this.weeklyService.initialize(),
      this.streakService.initialize()
    ]);
  }

  /**
   * Get user's gamification dashboard
   * GET /api/gamification/dashboard
   */
  async getDashboard(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      // Get all dashboard data in parallel
      const [balance, streaks, weeklyProgress] = await Promise.all([
        this.pointsService.getUserBalance(userId),
        this.streakService.getUserStreaks(userId),
        this.weeklyService.getWeeklyProgress(userId)
      ]);

      res.json({
        success: true,
        data: {
          balance,
          streaks,
          weeklyProgress,
          timestamp: new Date()
        }
      });

    } catch (error: any) {
      console.error('Error getting gamification dashboard:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to load dashboard',
        message: error.message
      });
    }
  }

  /**
   * Get user's points balance
   * GET /api/gamification/balance
   */
  async getBalance(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const balance = await this.pointsService.getUserBalance(userId);

      res.json({
        success: true,
        data: balance
      });

    } catch (error: any) {
      console.error('Error getting points balance:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get balance',
        message: error.message
      });
    }
  }

  /**
   * Purchase swipes with points
   * POST /api/gamification/purchase-swipes
   */
  async purchaseSwipes(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const { swipeCount } = req.body;

      // Validate swipe count
      if (!swipeCount || swipeCount < 1 || swipeCount > 100) {
        res.status(400).json({
          success: false,
          error: 'Invalid swipe count',
          message: 'Swipe count must be between 1 and 100'
        });
        return;
      }

      const result = await this.pointsService.purchaseSwipes(userId, swipeCount);

      if (!result.success) {
        res.status(400).json({
          success: false,
          error: result.error || 'Purchase failed',
          data: result
        });
        return;
      }

      res.json({
        success: true,
        data: result,
        message: `Successfully purchased ${result.swipesAwarded} swipes for ${result.pointsSpent} points`
      });

    } catch (error: any) {
      console.error('Error purchasing swipes:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to purchase swipes',
        message: error.message
      });
    }
  }

  /**
   * Get transaction history
   * GET /api/gamification/transactions
   */
  async getTransactionHistory(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const transactions = await this.pointsService.getTransactionHistory(userId, limit);

      res.json({
        success: true,
        data: {
          transactions,
          count: transactions.length
        }
      });

    } catch (error: any) {
      console.error('Error getting transaction history:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get transaction history',
        message: error.message
      });
    }
  }

  /**
   * Get user streaks
   * GET /api/gamification/streaks
   */
  async getStreaks(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const streaks = await this.streakService.getUserStreaks(userId);

      res.json({
        success: true,
        data: streaks
      });

    } catch (error: any) {
      console.error('Error getting streaks:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get streaks',
        message: error.message
      });
    }
  }

  /**
   * Award login reward (called internally)
   * POST /api/gamification/login-reward
   */
  async awardLoginReward(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      // Award login reward and update streak
      const [loginReward, streakUpdate] = await Promise.all([
        this.activityService.awardLoginReward(userId),
        this.streakService.updateLoginStreak(userId)
      ]);

      res.json({
        success: true,
        data: {
          loginReward,
          streakUpdate,
          message: loginReward ? 
            `Earned ${loginReward.amount} points for daily login!` : 
            'Login reward already claimed today'
        }
      });

    } catch (error: any) {
      console.error('Error awarding login reward:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to award login reward',
        message: error.message
      });
    }
  }

  /**
   * Get weekly progress and milestones
   * GET /api/gamification/weekly-progress
   */
  async getWeeklyProgress(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const progress = await this.weeklyService.getWeeklyProgress(userId);

      res.json({
        success: true,
        data: progress
      });

    } catch (error: any) {
      console.error('Error getting weekly progress:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get weekly progress',
        message: error.message
      });
    }
  }

  /**
   * Check and award weekly milestones
   * POST /api/gamification/check-weekly-milestones
   */
  async checkWeeklyMilestones(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const milestoneRewards = await this.weeklyService.checkAndAwardWeeklyMilestones(userId);

      res.json({
        success: true,
        data: {
          milestoneRewards,
          count: milestoneRewards.length,
          totalPoints: milestoneRewards.reduce((sum, reward) => sum + reward.amount, 0)
        },
        message: milestoneRewards.length > 0 ? 
          `Congratulations! You've earned ${milestoneRewards.length} weekly milestone rewards!` :
          'No new weekly milestones achieved'
      });

    } catch (error: any) {
      console.error('Error checking weekly milestones:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to check weekly milestones',
        message: error.message
      });
    }
  }

  /**
   * Get swipe information
   * GET /api/gamification/swipes
   */
  async getSwipeInfo(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const [freeSwipes, purchasedSwipes] = await Promise.all([
        this.swipeService.getFreeSwipesRemaining(userId),
        this.swipeService.getPurchasedSwipesRemaining(userId)
      ]);

      res.json({
        success: true,
        data: {
          freeSwipesRemaining: freeSwipes,
          purchasedSwipesRemaining: purchasedSwipes,
          totalSwipesRemaining: freeSwipes + purchasedSwipes,
          swipeCost: 10 // points per swipe
        }
      });

    } catch (error: any) {
      console.error('Error getting swipe info:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get swipe information',
        message: error.message
      });
    }
  }
}

// Export controller instance
export const gamificationController = new GamificationController();