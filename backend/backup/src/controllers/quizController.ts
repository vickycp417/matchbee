import { Request, Response } from 'express';
import { 
  QuizService,
  QuizGeneratorService,
  QuizManagementService,
  DailyQuiz,
  QuizResult,
  QuizStreak,
  QuizHistory
} from '../services/gamification';

/**
 * Quiz Controller
 * Handles daily quiz functionality, answer submission, and history
 */
export class QuizController {
  private quizService: QuizService;
  private generatorService: QuizGeneratorService;
  private managementService: QuizManagementService;

  constructor() {
    this.quizService = new QuizService();
    this.generatorService = new QuizGeneratorService();
    this.managementService = new QuizManagementService();
  }

  /**
   * Initialize all services
   */
  async initialize(): Promise<void> {
    // Services should be initialized when needed
    // The base services handle their own initialization
  }

  /**
   * Get today's daily quiz
   * GET /api/quiz/daily
   */
  async getDailyQuiz(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      // Check if user already has a quiz for today
      let quiz = await this.managementService.getDailyQuiz(userId);

      // Generate new quiz if none exists
      if (!quiz) {
        quiz = await this.quizService.generateDailyQuiz(userId);
      }

      // Remove correct answer information from response
      const sanitizedQuiz = {
        ...quiz,
        options: quiz.options.map(option => ({
          id: option.id,
          text: option.text
          // isCorrect field is removed for security
        }))
      };

      res.json({
        success: true,
        data: sanitizedQuiz
      });

    } catch (error: any) {
      console.error('Error getting daily quiz:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get daily quiz',
        message: error.message
      });
    }
  }

  /**
   * Submit quiz answer
   * POST /api/quiz/:quizId/answer
   */
  async submitAnswer(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const { quizId } = req.params;
      const { answer } = req.body;

      if (!quizId) {
        res.status(400).json({
          success: false,
          error: 'Quiz ID is required'
        });
        return;
      }

      if (!answer) {
        res.status(400).json({
          success: false,
          error: 'Answer is required'
        });
        return;
      }

      const result = await this.quizService.submitQuizAnswer(userId, quizId, answer);

      res.json({
        success: true,
        data: result,
        message: result.isCorrect ? 
          `Correct! Earned ${result.pointsAwarded} points!` :
          `Good try! Earned ${result.pointsAwarded} participation points!`
      });

    } catch (error: any) {
      console.error('Error submitting quiz answer:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to submit answer',
        message: error.message
      });
    }
  }

  /**
   * Skip today's quiz
   * POST /api/quiz/:quizId/skip
   */
  async skipQuiz(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const { quizId } = req.params;

      if (!quizId) {
        res.status(400).json({
          success: false,
          error: 'Quiz ID is required'
        });
        return;
      }

      await this.quizService.skipQuiz(userId, quizId);

      res.json({
        success: true,
        message: 'Quiz skipped successfully'
      });

    } catch (error: any) {
      console.error('Error skipping quiz:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to skip quiz',
        message: error.message
      });
    }
  }

  /**
   * Get quiz streak information
   * GET /api/quiz/streak
   */
  async getQuizStreak(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const streak = await this.quizService.getQuizStreak(userId);

      res.json({
        success: true,
        data: streak
      });

    } catch (error: any) {
      console.error('Error getting quiz streak:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get quiz streak',
        message: error.message
      });
    }
  }

  /**
   * Get quiz history
   * GET /api/quiz/history
   */
  async getQuizHistory(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 30;
      const history = await this.quizService.getQuizHistory(userId, limit);

      res.json({
        success: true,
        data: {
          history,
          count: history.length
        }
      });

    } catch (error: any) {
      console.error('Error getting quiz history:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get quiz history',
        message: error.message
      });
    }
  }

  /**
   * Generate a new quiz (for testing/admin)
   * POST /api/quiz/generate
   */
  async generateQuiz(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const quiz = await this.quizService.generateDailyQuiz(userId);

      // Remove correct answer information from response
      const sanitizedQuiz = {
        ...quiz,
        options: quiz.options.map(option => ({
          id: option.id,
          text: option.text
        }))
      };

      res.json({
        success: true,
        data: sanitizedQuiz,
        message: 'New quiz generated successfully'
      });

    } catch (error: any) {
      console.error('Error generating quiz:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate quiz',
        message: error.message
      });
    }
  }

  /**
   * Get quiz statistics
   * GET /api/quiz/stats
   */
  async getQuizStats(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const [streak, history] = await Promise.all([
        this.quizService.getQuizStreak(userId),
        this.quizService.getQuizHistory(userId, 100) // Get more for stats
      ]);

      const stats = {
        currentStreak: streak.currentStreak,
        longestStreak: streak.longestStreak,
        totalQuizzesAnswered: streak.totalQuizzesAnswered,
        correctAnswers: streak.correctAnswers,
        accuracy: streak.accuracy,
        skipsUsed: streak.skipsUsed,
        skipsRemaining: streak.skipsRemaining,
        recentPerformance: history.slice(0, 7).map(h => ({
          date: h.date,
          isCorrect: h.isCorrect,
          pointsAwarded: h.pointsAwarded
        }))
      };

      res.json({
        success: true,
        data: stats
      });

    } catch (error: any) {
      console.error('Error getting quiz stats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get quiz statistics',
        message: error.message
      });
    }
  }

  /**
   * Check quiz status (has user answered today?)
   * GET /api/quiz/status
   */
  async getQuizStatus(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }

      const quiz = await this.managementService.getDailyQuiz(userId);

      const status = {
        hasQuizToday: !!quiz,
        quizStatus: quiz?.status || 'none',
        canAnswer: quiz?.status === 'pending',
        canSkip: quiz?.status === 'pending',
        pointsAwarded: quiz?.pointsAwarded || 0,
        answeredAt: quiz?.answeredAt || null
      };

      res.json({
        success: true,
        data: status
      });

    } catch (error: any) {
      console.error('Error getting quiz status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get quiz status',
        message: error.message
      });
    }
  }

  /**
   * Cleanup expired quizzes (admin endpoint)
   * POST /api/quiz/cleanup
   */
  async cleanupExpiredQuizzes(req: Request, res: Response): Promise<void> {
    try {
      // This could be restricted to admin users
      await this.managementService.cleanupExpiredQuizzes();

      res.json({
        success: true,
        message: 'Expired quizzes cleaned up successfully'
      });

    } catch (error: any) {
      console.error('Error cleaning up expired quizzes:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to cleanup expired quizzes',
        message: error.message
      });
    }
  }
}

// Export controller instance
export const quizController = new QuizController();