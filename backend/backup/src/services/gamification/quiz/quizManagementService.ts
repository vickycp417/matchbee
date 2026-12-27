import { 
  IQuizManagementService, 
  DailyQuiz, 
  QuizResult, 
  QuizStreak 
} from './interfaces';
import DailyQuizModel from '../../../models/DailyQuiz';
import UserGamificationModel from '../../../models/UserGamification';
import { PointsService } from '../core/pointsService';
import { StreakService } from '../core/streakService';

export class QuizManagementService implements IQuizManagementService {
  private pointsService: PointsService;
  private streakService: StreakService;
  
  constructor() {
    this.pointsService = new PointsService();
    this.streakService = new StreakService(new (require('../core/pointsService')).PointsService());
  }
  
  /**
   * Get today's quiz for a user
   */
  async getDailyQuiz(userId: string): Promise<DailyQuiz | null> {
    try {
      const quiz = await DailyQuizModel.findTodayQuiz(userId);
      
      if (!quiz) {
        return null;
      }
      
      // Add view tracking
      quiz.addView();
      await quiz.save();
      
      return this.convertToQuizInterface(quiz);
    } catch (error) {
      console.error('Error getting daily quiz:', error);
      throw error;
    }
  }
  
  /**
   * Process quiz answer and award points
   */
  async processQuizAnswer(userId: string, quizId: string, answer: string): Promise<QuizResult> {
    try {
      const quiz = await DailyQuizModel.findOne({
        userId,
        _id: quizId,
        status: 'pending'
      });
      
      if (!quiz) {
        throw new Error('Quiz not found or already answered');
      }
      
      if (quiz.isExpired()) {
        quiz.status = 'expired';
        await quiz.save();
        throw new Error('Quiz has expired');
      }
      
      // Submit the answer
      const isCorrect = quiz.submitAnswer(answer);
      
      // Calculate points
      const basePoints = isCorrect ? 30 : 10; // 30 for correct, 10 for participation
      
      // Update streak and get bonus
      const streakData = await this.streakService.updateQuizStreak(userId, isCorrect);
      const streakBonus = this.calculateStreakBonus(streakData.current, isCorrect);
      
      const totalPoints = basePoints + streakBonus;
      
      // Update quiz with points
      quiz.pointsAwarded = totalPoints;
      quiz.streakBonus = streakBonus;
      await quiz.save();
      
      // Award points to user
      await this.pointsService.awardPoints(
        userId,
        totalPoints,
        `Daily quiz ${isCorrect ? 'correct' : 'participation'}`,
        {
          quizId: quiz._id.toString(),
          isCorrect,
          basePoints,
          streakBonus,
          mode: quiz.mode
        }
      );
      
      // Update user gamification stats
      await this.updateUserQuizStats(userId, isCorrect);
      
      const result: QuizResult = {
        quizId: quiz._id.toString(),
        userId,
        isCorrect,
        pointsAwarded: totalPoints,
        streakBonus,
        newStreak: streakData.current,
        explanation: this.getQuizExplanation(quiz, isCorrect)
      };
      
      return result;
    } catch (error) {
      console.error('Error processing quiz answer:', error);
      throw error;
    }
  }
  
  /**
   * Update quiz streak for a user
   */
  async updateQuizStreak(userId: string, isCorrect: boolean): Promise<QuizStreak> {
    try {
      const streakData = await this.streakService.updateQuizStreak(userId, isCorrect);
      const userGamification = await UserGamificationModel.findOne({ userId });
      
      if (!userGamification) {
        throw new Error('User gamification profile not found');
      }
      
      const quizStreak: QuizStreak = {
        userId,
        currentStreak: streakData.current,
        longestStreak: streakData.longest,
        lastQuizDate: streakData.lastActivity,
        skipsUsed: this.getSkipsUsed(userGamification),
        skipsRemaining: Math.max(0, 1 - this.getSkipsUsed(userGamification)), // 1 skip per week
        streakProtections: 0, // Can be implemented later
        totalQuizzesAnswered: userGamification.statistics.totalQuizzesAnswered,
        correctAnswers: userGamification.statistics.totalQuizzesCorrect,
        accuracy: this.calculateAccuracy(
          userGamification.statistics.totalQuizzesCorrect,
          userGamification.statistics.totalQuizzesAnswered
        ),
        streakBonuses: [
          { days: 3, bonus: 20 },
          { days: 7, bonus: 50 },
          { days: 14, bonus: 100 },
          { days: 30, bonus: 200 }
        ]
      };
      
      return quizStreak;
    } catch (error) {
      console.error('Error updating quiz streak:', error);
      throw error;
    }
  }
  
  /**
   * Handle quiz skip
   */
  async handleQuizSkip(userId: string, quizId: string): Promise<void> {
    try {
      const quiz = await DailyQuizModel.findOne({
        userId,
        _id: quizId,
        status: 'pending'
      });
      
      if (!quiz) {
        throw new Error('Quiz not found or already answered');
      }
      
      // Check if user has skips remaining
      const userGamification = await UserGamificationModel.findOne({ userId });
      if (!userGamification) {
        throw new Error('User gamification profile not found');
      }
      
      const skipsUsed = this.getSkipsUsed(userGamification);
      if (skipsUsed >= 1) { // Allow 1 skip per week
        throw new Error('No skips remaining this week');
      }
      
      // Skip the quiz
      quiz.skip();
      await quiz.save();
      
      // Update streak (skipping doesn't break streak if within allowance)
      await this.streakService.updateQuizStreak(userId, true); // Don't break streak for allowed skip
      
      console.log(`User ${userId} skipped quiz ${quizId}`);
    } catch (error) {
      console.error('Error handling quiz skip:', error);
      throw error;
    }
  }
  
  /**
   * Clean up expired quizzes
   */
  async cleanupExpiredQuizzes(): Promise<void> {
    try {
      const expiredQuizzes = await DailyQuizModel.findExpiredQuizzes();
      
      for (const quiz of expiredQuizzes) {
        quiz.status = 'expired';
        await quiz.save();
        
        // Break streak for expired quiz (user didn't participate)
        await this.streakService.updateQuizStreak(quiz.userId.toString(), false);
      }
      
      console.log(`Cleaned up ${expiredQuizzes.length} expired quizzes`);
    } catch (error) {
      console.error('Error cleaning up expired quizzes:', error);
    }
  }
  
  /**
   * Convert database quiz to interface format
   */
  private convertToQuizInterface(dbQuiz: any): DailyQuiz {
    return {
      id: dbQuiz._id.toString(),
      userId: dbQuiz.userId.toString(),
      date: dbQuiz.date,
      question: dbQuiz.question,
      options: dbQuiz.options.map((option: any) => ({
        id: option.id,
        text: option.text,
        isCorrect: option.isCorrect
      })),
      mode: dbQuiz.mode,
      personalizedFor: dbQuiz.userContext,
      status: dbQuiz.status,
      userAnswer: dbQuiz.userAnswer,
      isCorrect: dbQuiz.isCorrect,
      pointsAwarded: dbQuiz.pointsAwarded,
      answeredAt: dbQuiz.answeredAt,
      expiresAt: dbQuiz.expiresAt,
      createdAt: dbQuiz.createdAt,
      generatedBy: dbQuiz.generatedBy
    };
  }
  
  /**
   * Calculate streak bonus points
   */
  private calculateStreakBonus(currentStreak: number, isCorrect: boolean): number {
    if (!isCorrect) {
      return 0; // No streak bonus for incorrect answers
    }
    
    if (currentStreak >= 30) {
      return 200; // 30+ day streak
    } else if (currentStreak >= 14) {
      return 100; // 14+ day streak
    } else if (currentStreak >= 7) {
      return 50;  // 7+ day streak
    } else if (currentStreak >= 3) {
      return 20;  // 3+ day streak
    }
    return 0; // No streak bonus
  }
  
  /**
   * Get quiz explanation based on answer
   */
  private getQuizExplanation(quiz: any, isCorrect: boolean): string {
    if (isCorrect) {
      return 'Correct! Great job on your dating knowledge.';
    } else {
      const correctOption = quiz.options.find((option: any) => option.isCorrect);
      return `The correct answer was: "${correctOption?.text}". Keep learning!`;
    }
  }
  
  /**
   * Update user quiz statistics
   */
  private async updateUserQuizStats(userId: string, isCorrect: boolean): Promise<void> {
    try {
      const userGamification = await UserGamificationModel.findOne({ userId });
      
      if (!userGamification) {
        return; // User gamification profile not found
      }
      
      // Update statistics
      userGamification.statistics.totalQuizzesAnswered += 1;
      if (isCorrect) {
        userGamification.statistics.totalQuizzesCorrect += 1;
      }
      
      // Update today's activity
      const today = userGamification.getTodayActivity();
      if (today) {
        today.quizCompleted = true;
      } else {
        userGamification.dailyActivity.push({
          date: new Date(),
          pointsEarned: 0, // Will be updated by points service
          challengesCompleted: 0,
          quizCompleted: true,
          contentUploaded: 0,
          swipesPurchased: 0,
          loginRewardClaimed: false,
          bioUpdateRewardClaimed: false,
          profileCompletionRewardClaimed: false
        });
      }
      
      await userGamification.save();
    } catch (error) {
      console.error('Error updating user quiz stats:', error);
      // Don't throw here to avoid breaking the main quiz flow
    }
  }
  
  /**
   * Get number of skips used this week
   */
  private getSkipsUsed(userGamification: any): number {
    // For now, return 0. In a real implementation, this would track weekly skips
    // This could be stored in the user gamification model or calculated from quiz history
    return 0;
  }
  
  /**
   * Calculate quiz accuracy percentage
   */
  private calculateAccuracy(correct: number, total: number): number {
    if (total === 0) {
      return 0;
    }
    return Math.round((correct / total) * 100);
  }
}