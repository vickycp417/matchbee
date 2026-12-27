import { 
  IQuizService, 
  DailyQuiz, 
  QuizResult, 
  QuizStreak, 
  QuizHistory,
  UserContext 
} from './interfaces';
import { QuizGeneratorService } from './quizGeneratorService';
import { QuizManagementService } from './quizManagementService';
import DailyQuizModel from '../../../models/DailyQuiz';
import UserGamificationModel from '../../../models/UserGamification';

export class QuizService implements IQuizService {
  private generatorService: QuizGeneratorService;
  private managementService: QuizManagementService;
  
  constructor() {
    this.generatorService = new QuizGeneratorService();
    this.managementService = new QuizManagementService();
  }
  
  /**
   * Generate or get today's daily quiz for a user
   */
  async generateDailyQuiz(userId: string): Promise<DailyQuiz> {
    try {
      // Check if user already has a quiz for today
      const existingQuiz = await this.managementService.getDailyQuiz(userId);
      
      if (existingQuiz) {
        return existingQuiz;
      }
      
      // Generate new quiz
      const userContext = await this.getUserContext(userId);
      const quiz = await this.generatorService.generateAIQuiz(userId, userContext);
      
      // Save quiz to database
      await this.saveQuizToDatabase(quiz);
      
      return quiz;
    } catch (error) {
      console.error('Error generating daily quiz:', error);
      throw error;
    }
  }
  
  /**
   * Submit quiz answer
   */
  async submitQuizAnswer(userId: string, quizId: string, answer: string): Promise<QuizResult> {
    return this.managementService.processQuizAnswer(userId, quizId, answer);
  }
  
  /**
   * Get quiz streak information
   */
  async getQuizStreak(userId: string): Promise<QuizStreak> {
    return this.managementService.updateQuizStreak(userId, true); // Just get current streak
  }
  
  /**
   * Skip today's quiz
   */
  async skipQuiz(userId: string, quizId: string): Promise<void> {
    return this.managementService.handleQuizSkip(userId, quizId);
  }
  
  /**
   * Get quiz history for a user
   */
  async getQuizHistory(userId: string, limit: number = 30): Promise<QuizHistory[]> {
    try {
      const quizzes = await DailyQuizModel.find({ userId }).sort({ createdAt: -1 }).limit(limit);
      
      return quizzes.map((quiz: any) => ({
        date: quiz.date,
        question: quiz.question,
        userAnswer: this.getAnswerText(quiz.options, quiz.userAnswer),
        correctAnswer: this.getCorrectAnswerText(quiz.options),
        isCorrect: quiz.isCorrect || false,
        pointsAwarded: quiz.pointsAwarded,
        mode: quiz.mode
      }));
    } catch (error) {
      console.error('Error getting quiz history:', error);
      throw error;
    }
  }
  
  /**
   * Get today's quiz status for a user
   */
  async getTodayQuizStatus(userId: string): Promise<{
    hasQuiz: boolean;
    quiz?: DailyQuiz;
    isCompleted: boolean;
    isExpired: boolean;
  }> {
    try {
      const quiz = await this.managementService.getDailyQuiz(userId);
      
      if (!quiz) {
        return {
          hasQuiz: false,
          isCompleted: false,
          isExpired: false
        };
      }
      
      const isCompleted = quiz.status === 'answered' || quiz.status === 'skipped';
      const isExpired = quiz.status === 'expired' || new Date() > quiz.expiresAt;
      
      return {
        hasQuiz: true,
        quiz,
        isCompleted,
        isExpired
      };
    } catch (error) {
      console.error('Error getting today quiz status:', error);
      throw error;
    }
  }
  
  /**
   * Clean up expired quizzes (should be called by a cron job)
   */
  async cleanupExpiredQuizzes(): Promise<void> {
    return this.managementService.cleanupExpiredQuizzes();
  }
  
  /**
   * Get quiz analytics for a user
   */
  async getUserQuizAnalytics(userId: string): Promise<{
    totalAnswered: number;
    totalCorrect: number;
    accuracy: number;
    currentStreak: number;
    longestStreak: number;
    averagePointsPerQuiz: number;
    favoriteMode: string;
  }> {
    try {
      const userGamification = await UserGamificationModel.findOne({ userId });
      const quizStreak = await this.getQuizStreak(userId);
      
      if (!userGamification) {
        return {
          totalAnswered: 0,
          totalCorrect: 0,
          accuracy: 0,
          currentStreak: 0,
          longestStreak: 0,
          averagePointsPerQuiz: 0,
          favoriteMode: 'swipesizzle'
        };
      }
      
      const totalAnswered = userGamification.statistics.totalQuizzesAnswered;
      const totalCorrect = userGamification.statistics.totalQuizzesCorrect;
      const accuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
      
      // Calculate average points per quiz
      const recentQuizzes = await DailyQuizModel.find({
        userId,
        status: 'answered'
      }).limit(10).sort({ date: -1 });
      
      const averagePointsPerQuiz = recentQuizzes.length > 0 
        ? Math.round(recentQuizzes.reduce((sum, quiz) => sum + quiz.pointsAwarded, 0) / recentQuizzes.length)
        : 0;
      
      // Find favorite mode
      const modeStats = await DailyQuizModel.aggregate([
        { $match: { userId: userId, status: 'answered' } },
        { $group: { _id: '$mode', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 1 }
      ]);
      
      const favoriteMode = modeStats.length > 0 ? modeStats[0]._id : 'swipesizzle';
      
      return {
        totalAnswered,
        totalCorrect,
        accuracy,
        currentStreak: quizStreak.currentStreak,
        longestStreak: quizStreak.longestStreak,
        averagePointsPerQuiz,
        favoriteMode
      };
    } catch (error) {
      console.error('Error getting user quiz analytics:', error);
      throw error;
    }
  }
  
  /**
   * Get user context for quiz personalization
   */
  private async getUserContext(userId: string): Promise<UserContext> {
    try {
      const userGamification = await UserGamificationModel.findOne({ userId });
      
      // Default context if user gamification not found
      const defaultContext: UserContext = {
        gender: 'unknown',
        lookingFor: ['friendship', 'relationship'],
        interests: [],
        ageRange: '18-99',
        preferredModes: ['swipesizzle'],
        recentActivity: []
      };
      
      if (!userGamification) {
        return defaultContext;
      }
      
      // Build context from user gamification data
      const context: UserContext = {
        gender: 'unknown',
        lookingFor: ['friendship', 'relationship'],
        interests: [],
        ageRange: '18-99',
        preferredModes: userGamification.preferences?.preferredModes || ['swipesizzle'],
        recentActivity: this.getRecentActivity(userGamification)
      };
      
      return context;
    } catch (error) {
      console.error('Error getting user context:', error);
      // Return default context on error
      return {
        gender: 'unknown',
        lookingFor: ['friendship', 'relationship'],
        interests: [],
        ageRange: '18-99',
        preferredModes: ['swipesizzle'],
        recentActivity: []
      };
    }
  }
  
  /**
   * Get recent activity for user context
   */
  private getRecentActivity(userGamification: any): string[] {
    const activities: string[] = [];
    
    // Get recent daily activities
    const recentDays = userGamification.dailyActivity
      .slice(-7) // Last 7 days
      .sort((a: any, b: any) => b.date.getTime() - a.date.getTime());
    
    for (const day of recentDays) {
      if (day.challengesCompleted > 0) {
        activities.push('completed_challenges');
      }
      if (day.contentUploaded > 0) {
        activities.push('uploaded_content');
      }
      if (day.swipesPurchased > 0) {
        activities.push('purchased_swipes');
      }
      if (day.quizCompleted) {
        activities.push('completed_quiz');
      }
    }
    
    return [...new Set(activities)]; // Remove duplicates
  }
  
  /**
   * Save quiz to database
   */
  private async saveQuizToDatabase(quiz: DailyQuiz): Promise<void> {
    try {
      const dailyQuiz = new DailyQuizModel({
        userId: quiz.userId,
        date: quiz.date,
        question: quiz.question,
        options: quiz.options,
        mode: quiz.mode,
        category: 'general', // Default category
        difficulty: 'medium', // Default difficulty
        userContext: quiz.personalizedFor,
        status: quiz.status,
        pointsAwarded: quiz.pointsAwarded,
        streakBonus: 0,
        expiresAt: quiz.expiresAt,
        generatedBy: quiz.generatedBy,
        analytics: {
          timeToAnswer: undefined,
          viewCount: 0,
          lastViewed: new Date()
        }
      });
      
      await dailyQuiz.save();
    } catch (error) {
      console.error('Error saving quiz to database:', error);
      throw error;
    }
  }
  
  /**
   * Get answer text from options
   */
  private getAnswerText(options: any[], answerId?: string): string {
    if (!answerId) {
      return 'Not answered';
    }
    
    const option = options.find(opt => opt.id === answerId);
    return option ? option.text : 'Unknown answer';
  }
  
  /**
   * Get correct answer text from options
   */
  private getCorrectAnswerText(options: any[]): string {
    const correctOption = options.find(opt => opt.isCorrect);
    return correctOption ? correctOption.text : 'No correct answer found';
  }
}