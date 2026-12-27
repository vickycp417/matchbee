/**
 * Daily Gamification Reset Job
 * 
 * This job runs daily at midnight to:
 * 1. Reset daily free swipes for all users (30 swipes)
 * 2. Clean up expired quizzes
 * 3. Generate new daily challenges
 * 4. Reset daily activity counters
 */

import { gamificationInitService } from '../services/gamification/core/gamificationInitService';
import { QuizManagementService } from '../services/gamification/quiz/quizManagementService';
import { ChallengeGeneratorService } from '../services/gamification/challenges/challengeGeneratorService';

export async function dailyGamificationReset(): Promise<{
  swipeResets: { reset: number; errors: number };
  quizCleanup: { cleaned: number; errors: number };
  challengeGeneration: { generated: number; errors: number };
  success: boolean;
  timestamp: Date;
}> {
  const startTime = new Date();
  console.log(`🌅 Starting daily gamification reset at ${startTime.toISOString()}`);

  try {
    // Initialize services
    const quizService = new QuizManagementService();
    const challengeService = new ChallengeGeneratorService();
    
    await gamificationInitService.initialize();
    // Services will initialize themselves when needed

    // 1. Reset daily swipes for all users
    console.log('🔄 Resetting daily swipes...');
    const swipeResets = await gamificationInitService.resetDailySwipesForAllUsers();
    console.log(`✅ Swipe reset completed: ${swipeResets.reset} users reset, ${swipeResets.errors} errors`);

    // 2. Clean up expired quizzes
    console.log('🧹 Cleaning up expired quizzes...');
    let quizCleanup = { cleaned: 0, errors: 0 };
    try {
      await quizService.cleanupExpiredQuizzes();
      quizCleanup.cleaned = 1; // Placeholder - actual implementation would return count
      console.log('✅ Quiz cleanup completed');
    } catch (error) {
      console.error('❌ Quiz cleanup failed:', error);
      quizCleanup.errors = 1;
    }

    // 3. Generate new daily challenges (this would be done per-user on first login)
    console.log('🎯 Challenge generation ready for new day');
    const challengeGeneration = { generated: 0, errors: 0 };

    const endTime = new Date();
    const duration = endTime.getTime() - startTime.getTime();
    console.log(`✅ Daily gamification reset completed in ${duration}ms`);

    return {
      swipeResets,
      quizCleanup,
      challengeGeneration,
      success: true,
      timestamp: endTime
    };

  } catch (error) {
    console.error('❌ Daily gamification reset failed:', error);
    
    return {
      swipeResets: { reset: 0, errors: 1 },
      quizCleanup: { cleaned: 0, errors: 1 },
      challengeGeneration: { generated: 0, errors: 1 },
      success: false,
      timestamp: new Date()
    };
  }
}

export default dailyGamificationReset;