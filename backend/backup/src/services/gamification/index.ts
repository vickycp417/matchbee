// ============================================================================
// GAMIFICATION SYSTEM BARREL FILE
// Main entry point for all gamification services and interfaces
// ============================================================================

// Core services and interfaces
export * from './core';

// Challenge system
export * from './challenges';

// Quiz system
export * from './quiz';

// Content reward system
export * from './content';

// Service registry and dependency injection
export { GamificationServiceRegistry, InjectService } from './core/baseService';

// Re-export commonly used types for convenience
export type {
  UserPointsBalance,
  PointTransaction,
  SwipePurchaseResult
} from './core/interfaces';

export type {
  Challenge,
  MegaChallenge,
  ChallengeCompletion,
  ChallengeStreak,
  UserChallenges
} from './challenges/interfaces';

export type {
  DailyQuiz,
  QuizResult,
  QuizStreak,
  QuizHistory,
  UserContext
} from './quiz/interfaces';

export type {
  ContentReward,
  EngagementReward,
  EmergencySwipeReward,
  ContentMetadata,
  UploadLimits,
  QualityAnalysis,
  EmergencyOption,
  UsageLimits
} from './content/interfaces';