import mongoose from 'mongoose';

// ============================================================================
// CORE GAMIFICATION INTERFACES
// ============================================================================

export interface UserPointsBalance {
  userId: string;
  currentPoints: number;
  lifetimePoints: number;
  freeSwipesRemaining: number;
  purchasedSwipesRemaining: number;
  lastReset: Date;
}

export interface PointTransaction {
  id: string;
  userId: string;
  type: 'earned' | 'spent';
  amount: number;
  pointsAwarded?: number; // Alias for amount for backward compatibility
  streakBonus?: number;
  reason: string;
  category: 'daily_activity' | 'challenge' | 'quiz' | 'content' | 'swipe_purchase' | 'emergency' | 'bonus' | 'weekly_milestone' | 'streak_bonus' | 'admin_adjustment';
  metadata?: {
    challengeId?: string;
    quizId?: string;
    contentId?: string;
    mode?: string;
    streakBonus?: number;
    qualityBonus?: number;
  };
  balanceBefore: number;
  balanceAfter: number;
  timestamp: Date;
}

export interface SwipePurchaseResult {
  success: boolean;
  swipesAwarded: number;
  pointsSpent: number;
  newBalance: number;
  newSwipeCount: number;
  error?: string;
}

export interface StreakData {
  current: number;
  longest: number;
  lastActivity: Date;
  multiplier: number;
  nextMilestone: number;
}

export interface UserStreaks {
  login: StreakData;
  challenges: StreakData;
  quiz: StreakData;
  content: StreakData;
}

export interface StreakUpdate {
  streakType: StreakType;
  previousStreak: number;
  current: number;
  newStreak: number;
  longest: number;
  lastActivity: Date;
  bonusAwarded: number;
  milestoneReached?: number;
}

export type StreakType = 'login' | 'challenges' | 'quiz' | 'content';

export interface StreakProtection {
  userId: string;
  streakType: StreakType;
  protectionMethod: string;
  protectedUntil: Date;
  cost: number;
}

// ============================================================================
// SERVICE INTERFACES
// ============================================================================

export interface IPointsService {
  getUserBalance(userId: string): Promise<UserPointsBalance>;
  awardPoints(userId: string, points: number, reason: string, metadata?: any): Promise<PointTransaction>;
  spendPoints(userId: string, points: number, reason: string, metadata?: any): Promise<PointTransaction>;
  purchaseSwipes(userId: string, swipeCount: number): Promise<SwipePurchaseResult>;
  getDailyFreeSwipes(userId: string): Promise<number>;
  resetDailySwipes(userId: string): Promise<void>;
  getTransactionHistory(userId: string, limit?: number): Promise<PointTransaction[]>;
}

export interface ISwipeManagementService {
  getFreeSwipesRemaining(userId: string): Promise<number>;
  getPurchasedSwipesRemaining(userId: string): Promise<number>;
  consumeSwipe(userId: string, swipeType: 'free' | 'purchased'): Promise<boolean>;
  resetDailyFreeSwipes(userId: string): Promise<void>;
  addPurchasedSwipes(userId: string, count: number): Promise<void>;
}

export interface IStreakService {
  updateLoginStreak(userId: string): Promise<StreakUpdate>;
  updateChallengeStreak(userId: string, completed: boolean): Promise<StreakUpdate>;
  updateQuizStreak(userId: string, completed: boolean): Promise<StreakUpdate>;
  updateContentStreak(userId: string): Promise<StreakUpdate>;
  getUserStreaks(userId: string): Promise<UserStreaks>;
  protectStreak(userId: string, streakType: StreakType, protectionMethod: string): Promise<StreakProtection>;
}

export interface IActivityRewardService {
  awardLoginReward(userId: string): Promise<PointTransaction | null>;
  awardProfileCompletionReward(userId: string): Promise<PointTransaction | null>;
  awardMediaUploadReward(userId: string, mediaType: 'photo' | 'video' | 'story_photo' | 'story_video'): Promise<PointTransaction | null>;
  awardBioUpdateReward(userId: string): Promise<PointTransaction | null>;
  awardSocialMilestoneReward(userId: string, milestone: 'first_message' | 'reply_message' | 'match' | 'liked'): Promise<PointTransaction | null>;
}

export interface IWeeklyMilestoneService {
  checkAndAwardWeeklyMilestones(userId: string): Promise<PointTransaction[]>;
  getWeeklyProgress(userId: string): Promise<WeeklyProgress>;
}

export interface WeeklyProgress {
  consecutiveLogins: number;
  matches: number;
  conversationsStarted: number;
  likesReceived: number;
  mediaUploaded: number;
  profileViews: number;
  weekStartDate: Date;
  milestones: WeeklyMilestone[];
}

export interface WeeklyMilestone {
  type: string;
  target: number;
  current: number;
  reward: number;
  completed: boolean;
}

// ============================================================================
// BASE SERVICE INTERFACE
// ============================================================================

export interface IGamificationService {
  initialize(): Promise<void>;
  cleanup(): Promise<void>;
  healthCheck(): Promise<boolean>;
}