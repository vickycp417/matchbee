import { Request, Response } from 'express';
import { 
  ChallengeService,
  ChallengeGeneratorService,
  ChallengeProgressService
} from '../services/gamification';
import {
  Challenge,
  MegaChallenge,
  UserChallenges,
  ChallengeCompletion,
  ChallengeStreak,
  ChallengeProgress
} from '../services/gamification/challenges/interfaces';

/**
 * Challenge Controller
 * Handles challenge management, progress tracking, and completion
 */
export class ChallengeController {
  private challengeService: ChallengeService;
  private generatorService: ChallengeGeneratorService;
  private progressService: ChallengeProgressService;

  constructor() {
    this.challengeService = new ChallengeService();
    this.generatorService = new ChallengeGeneratorService();
    this.progressService = new ChallengeProgressService();
  }

  /**
   * Initialize all services
   */
  async initialize(): Promise<void> {
    // Services should be initialized when needed
    // The base services handle their own initialization
  }

  /**
   * Get user's current challenges
   * GET /api/challenges
   */
  async getUserChallenges(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const userChallenges = await this.challengeService.getUserChallenges(userId);

      res.json({
        success: true,
        data: userChallenges
      });

    } catch (error: any) {
      console.error('Error getting user challenges:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get challenges',
        message: error.message
      });
    }
  }

  /**
   * Generate new daily challenges
   * POST /api/challenges/generate-daily
   */
  async generateDailyChallenges(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const challenges = await this.challengeService.generateDailyCharlenges(userId);

      res.json({
        success: true,
        data: {
          challenges,
          count: challenges.length
        },
        message: `Generated ${challenges.length} new daily challenges`
      });

    } catch (error: any) {
      console.error('Error generating daily challenges:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate daily challenges',
        message: error.message
      });
    }
  }

  /**
   * Generate weekly mega challenges
   * POST /api/challenges/generate-weekly
   */
  async generateWeeklyChallenges(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const megaChallenges = await this.challengeService.generateWeeklyMegaChallenges(userId);

      res.json({
        success: true,
        data: {
          challenges: megaChallenges,
          count: megaChallenges.length
        },
        message: `Generated ${megaChallenges.length} new weekly mega challenges`
      });

    } catch (error: any) {
      console.error('Error generating weekly challenges:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate weekly challenges',
        message: error.message
      });
    }
  }

  /**
   * Update challenge progress
   * PUT /api/challenges/:challengeId/progress
   */
  async updateChallengeProgress(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const { challengeId } = req.params;
      const { progress } = req.body;

      if (!challengeId) {
        res.status(400).json({
          success: false,
          error: 'Challenge ID is required'
        });
        return;
      }

      if (!progress) {
        res.status(400).json({
          success: false,
          error: 'Progress data is required'
        });
        return;
      }

      await this.challengeService.updateChallengeProgress(userId, challengeId, progress);

      // Check if challenge is now complete
      const isComplete = await this.progressService.checkChallengeCompletion(userId, challengeId);
      
      let completion: ChallengeCompletion | null = null;
      if (isComplete) {
        completion = await this.challengeService.completeChallenge(userId, challengeId);
      }

      res.json({
        success: true,
        data: {
          challengeId,
          progress,
          isComplete,
          completion
        },
        message: isComplete ? 
          `Challenge completed! Earned ${completion?.pointsAwarded} points!` :
          'Challenge progress updated'
      });

    } catch (error: any) {
      console.error('Error updating challenge progress:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update challenge progress',
        message: error.message
      });
    }
  }

  /**
   * Complete a challenge
   * POST /api/challenges/:challengeId/complete
   */
  async completeChallenge(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const { challengeId } = req.params;

      if (!challengeId) {
        res.status(400).json({
          success: false,
          error: 'Challenge ID is required'
        });
        return;
      }

      const completion = await this.challengeService.completeChallenge(userId, challengeId);

      res.json({
        success: true,
        data: completion,
        message: `Challenge completed! Earned ${completion.pointsAwarded} points with ${completion.streakBonus} streak bonus!`
      });

    } catch (error: any) {
      console.error('Error completing challenge:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to complete challenge',
        message: error.message
      });
    }
  }

  /**
   * Get challenge streak information
   * GET /api/challenges/streak
   */
  async getChallengeStreak(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const streak = await this.challengeService.getChallengeStreak(userId);

      res.json({
        success: true,
        data: streak
      });

    } catch (error: any) {
      console.error('Error getting challenge streak:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get challenge streak',
        message: error.message
      });
    }
  }

  /**
   * Track challenge-related action (internal endpoint)
   * POST /api/challenges/track-action
   */
  async trackAction(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const { action, metadata } = req.body;

      if (!action) {
        res.status(400).json({
          success: false,
          error: 'Action is required'
        });
        return;
      }

      await this.progressService.trackProgress(userId, action, metadata);

      res.json({
        success: true,
        message: 'Action tracked successfully'
      });

    } catch (error: any) {
      console.error('Error tracking challenge action:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to track action',
        message: error.message
      });
    }
  }

  /**
   * Get challenge templates (for admin/debugging)
   * GET /api/challenges/templates
   */
  async getChallengeTemplates(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const templates = await this.generatorService.getPersonalizedTemplates(userId);

      res.json({
        success: true,
        data: {
          templates,
          count: templates.length
        }
      });

    } catch (error: any) {
      console.error('Error getting challenge templates:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get challenge templates',
        message: error.message
      });
    }
  }

  /**
   * Get challenge statistics
   * GET /api/challenges/stats
   */
  async getChallengeStats(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const [userChallenges, streak] = await Promise.all([
        this.challengeService.getUserChallenges(userId),
        this.challengeService.getChallengeStreak(userId)
      ]);

      const stats = {
        totalActive: userChallenges.daily.length + userChallenges.weekly.length + userChallenges.mega.length,
        completedToday: userChallenges.completedToday,
        completedThisWeek: userChallenges.completedThisWeek,
        currentStreak: streak.current,
        longestStreak: streak.longest,
        nextMilestone: streak.nextMilestone,
        bonusMultiplier: streak.bonusMultiplier
      };

      res.json({
        success: true,
        data: stats
      });

    } catch (error: any) {
      console.error('Error getting challenge stats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get challenge statistics',
        message: error.message
      });
    }
  }
}

// Export controller instance
export const challengeController = new ChallengeController();