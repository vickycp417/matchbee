import { Request, Response } from 'express';
import { EmergencySwipeService } from '../services/gamification/content/emergencySwipeService';
import { 
  EmergencySwipeReward,
  EmergencyOption,
  UsageLimits
} from '../services/gamification/content/interfaces';

/**
 * Emergency Swipe Controller
 * Handles alternative ways to earn swipes when users run out of points and free swipes
 */
export class EmergencySwipeController {
  private emergencySwipeService: EmergencySwipeService;

  constructor() {
    this.emergencySwipeService = new EmergencySwipeService();
  }

  /**
   * Initialize the service
   */
  async initialize(): Promise<void> {
    await this.emergencySwipeService.initialize();
  }

  /**
   * Get available emergency options for a user
   * GET /api/emergency-swipes/options
   */
  async getEmergencyOptions(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const options = await this.emergencySwipeService.getEmergencyOptions(userId);
      
      res.json({
        success: true,
        data: {
          options,
          message: 'Emergency swipe options retrieved successfully'
        }
      });

    } catch (error: any) {
      console.error('Error getting emergency options:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to get emergency options'
      });
    }
  }

  /**
   * Check usage limits for emergency methods
   * GET /api/emergency-swipes/limits
   */
  async getUsageLimits(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const limits = await this.emergencySwipeService.checkUsageLimits(userId);
      
      res.json({
        success: true,
        data: {
          limits,
          message: 'Usage limits retrieved successfully'
        }
      });

    } catch (error: any) {
      console.error('Error getting usage limits:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to get usage limits'
      });
    }
  }

  /**
   * Award swipes for watching an advertisement
   * POST /api/emergency-swipes/watch-ad
   */
  async watchAdForSwipes(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const { adId } = req.body;

      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      if (!adId) {
        res.status(400).json({ error: 'Ad ID is required' });
        return;
      }

      const reward = await this.emergencySwipeService.watchAdForSwipes(userId, adId);
      
      res.json({
        success: true,
        data: {
          reward,
          message: `Congratulations! You earned ${reward.swipesAwarded} swipes by watching the ad.`
        }
      });

    } catch (error: any) {
      console.error('Error processing ad reward:', error);
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to process ad reward'
      });
    }
  }

  /**
   * Award swipes for completing a mini-challenge
   * POST /api/emergency-swipes/mini-challenge
   */
  async completeMiniChallenge(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const { challengeId } = req.body;

      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      if (!challengeId) {
        res.status(400).json({ error: 'Challenge ID is required' });
        return;
      }

      const reward = await this.emergencySwipeService.completeMiniChallenge(userId, challengeId);
      
      res.json({
        success: true,
        data: {
          reward,
          message: `Great job! You earned ${reward.swipesAwarded} swipes by completing the challenge.`
        }
      });

    } catch (error: any) {
      console.error('Error processing mini-challenge reward:', error);
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to process mini-challenge reward'
      });
    }
  }

  /**
   * Award swipes for uploading content
   * POST /api/emergency-swipes/upload-content
   */
  async uploadContentForSwipes(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const { contentId } = req.body;

      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      if (!contentId) {
        res.status(400).json({ error: 'Content ID is required' });
        return;
      }

      const reward = await this.emergencySwipeService.uploadContentForSwipes(userId, contentId);
      
      res.json({
        success: true,
        data: {
          reward,
          message: `Awesome! You earned ${reward.swipesAwarded} swipes by uploading quality content.`
        }
      });

    } catch (error: any) {
      console.error('Error processing content upload reward:', error);
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to process content upload reward'
      });
    }
  }

  /**
   * Award swipes for friend referral
   * POST /api/emergency-swipes/refer-friend
   */
  async referFriendForSwipes(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const { referredUserId } = req.body;

      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      if (!referredUserId) {
        res.status(400).json({ error: 'Referred user ID is required' });
        return;
      }

      const reward = await this.emergencySwipeService.referFriendForSwipes(userId, referredUserId);
      
      res.json({
        success: true,
        data: {
          reward,
          message: `Fantastic! You earned ${reward.swipesAwarded} swipes by referring a friend.`
        }
      });

    } catch (error: any) {
      console.error('Error processing referral reward:', error);
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to process referral reward'
      });
    }
  }
  /**
   * Get emergency swipe statistics
   * GET /api/emergency-swipes/stats
   */
  async getEmergencyStats(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const [options, limits] = await Promise.all([
        this.emergencySwipeService.getEmergencyOptions(userId),
        this.emergencySwipeService.checkUsageLimits(userId)
      ]);

      const stats = {
        availableOptions: options.filter(opt => opt.available).length,
        totalOptions: options.length,
        dailyUsage: {
          ads: limits.ads.used,
          miniChallenges: limits.miniChallenges.used,
          contentUploads: limits.contentUploads.used,
          referrals: limits.referrals.used
        },
        remainingLimits: {
          ads: limits.ads.remaining,
          miniChallenges: limits.miniChallenges.remaining,
          contentUploads: limits.contentUploads.remaining,
          referrals: limits.referrals.remaining
        }
      };

      res.json({
        success: true,
        data: stats
      });

    } catch (error: any) {
      console.error('Error getting emergency stats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get emergency statistics',
        message: error.message
      });
    }
  }
}

// Export controller instance
export const emergencySwipeController = new EmergencySwipeController();