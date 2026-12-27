import { Gamification, IGamification } from '../../models/Gamification';
import { Challenge } from '../../models/Challenge';
import * as challengeService from './challengeService';
import * as rewardsService from './rewardsService';

/**
 * Gamification Service
 * Main service for managing gamification: points, levels, badges, and challenges
 * Coordinates between challenge and rewards services
 */

interface GamificationUpdateRequest {
  userId: string;
  action: 'swipe' | 'match' | 'message' | 'daily_login' | 'challenge_complete';
  points: number;
  metadata?: Record<string, any>;
}

interface GamificationResponse {
  success: boolean;
  updated: boolean;
  newPoints: number;
  newLevel: number;
  badgesEarned?: string[];
  challengesCompleted?: string[];
}

interface GamificationStats {
  userId: string;
  points: number;
  level: number;
  badges: string[];
  totalSwipes: number;
  totalMatches: number;
  totalMessages: number;
  streakDays: number;
}

/**
 * Get or create gamification record for user
 */
export const getOrCreateGamification = async (
  userId: string
): Promise<IGamification> => {
  let gamification = await Gamification.findOne({ userId });

  if (!gamification) {
    gamification = new Gamification({
      userId,
      points: 0,
      level: 1,
      badges: [],
      challenges: [],
      stats: {
        totalSwipes: 0,
        totalMatches: 0,
        totalMessages: 0,
        streakDays: 0
      }
    });
    await gamification.save();

    // Initialize challenges for new user
    await challengeService.initializeChallengesForUser(userId);
  }

  return gamification;
};

/**
 * Update gamification data for user
 * Adds points, checks for level ups, badge eligibility, and challenge completion
 */
export const updateGamification = async (
  request: GamificationUpdateRequest
): Promise<GamificationResponse> => {
  try {
    const { userId, action, points, metadata } = request;

    // Get or create gamification record
    let gamification = await getOrCreateGamification(userId);

    // Track initial state
    const initialPoints = gamification.points;
    const initialLevel = gamification.level;
    const badgesEarned: string[] = [];
    const challengesCompleted: string[] = [];

    // Award points using rewards service
    const rewardResponse = await rewardsService.awardPoints({
      userId,
      action,
      basePoints: points,
      metadata
    });

    // Update gamification with response
    gamification = await Gamification.findOne({ userId }) as any;

    if (!gamification) {
      throw new Error('Failed to update gamification');
    }

    // Collect badges earned
    if (rewardResponse.badgesEarned) {
      badgesEarned.push(...rewardResponse.badgesEarned);
    }

    // Check for challenge completion
    const completedChallenges = await checkChallengeCompletion(
      gamification,
      action
    );
    for (const challenge of completedChallenges) {
      const existingChallenge = gamification.challenges.find(
        (c) => c.id === challenge.id
      );
      if (existingChallenge && !existingChallenge.completed) {
        existingChallenge.completed = true;
        existingChallenge.completedAt = new Date();
        gamification.points += challenge.reward;
        challengesCompleted.push(challenge.id);
      }
    }

    // Save updated gamification
    await gamification.save();

    return {
      success: true,
      updated: true,
      newPoints: gamification.points,
      newLevel: gamification.level,
      badgesEarned: badgesEarned.length > 0 ? badgesEarned : undefined,
      challengesCompleted:
        challengesCompleted.length > 0 ? challengesCompleted : undefined
    };
  } catch (error) {
    console.error('[Worker Service] Gamification update error:', error);
    throw error;
  }
};

/**
 * Check if user has completed any challenges
 */
const checkChallengeCompletion = async (
  gamification: IGamification,
  action: string
): Promise<any[]> => {
  const completedChallenges: any[] = [];

  // Get all active challenges
  const challenges = await Challenge.find({ active: true });

  for (const challenge of challenges) {
    // Find or create user's challenge progress
    let userChallenge = gamification.challenges.find(
      (c) => c.id === challenge._id.toString()
    );

    if (!userChallenge) {
      userChallenge = {
        id: challenge._id.toString(),
        name: challenge.name,
        progress: 0,
        target: challenge.target,
        completed: false
      };
      gamification.challenges.push(userChallenge);
    }

    // Skip if already completed
    if (userChallenge.completed) {
      continue;
    }

    // Update progress based on action
    if (challenge.type === action) {
      userChallenge.progress += 1;

      // Check if challenge is completed
      if (userChallenge.progress >= userChallenge.target) {
        completedChallenges.push(challenge);
      }
    }
  }

  return completedChallenges;
};

/**
 * Get user's gamification data
 */
export const getGamification = async (
  userId: string
): Promise<IGamification | null> => {
  return await Gamification.findOne({ userId });
};

/**
 * Get user's gamification stats
 */
export const getGamificationStats = async (
  userId: string
): Promise<GamificationStats | null> => {
  const gamification = await Gamification.findOne({ userId });

  if (!gamification) {
    return null;
  }

  return {
    userId,
    points: gamification.points,
    level: gamification.level,
    badges: gamification.badges,
    totalSwipes: gamification.stats.totalSwipes,
    totalMatches: gamification.stats.totalMatches,
    totalMessages: gamification.stats.totalMessages,
    streakDays: gamification.stats.streakDays
  };
};

/**
 * Reset daily challenges for user
 */
export const resetDailyChallenges = async (userId: string): Promise<void> => {
  await challengeService.resetDailyChallenges(userId);
};

/**
 * Reset weekly challenges for user
 */
export const resetWeeklyChallenges = async (userId: string): Promise<void> => {
  await challengeService.resetWeeklyChallenges(userId);
};

/**
 * Reset daily stats for all users (called by cron job)
 */
export const resetDailyStatsForAllUsers = async (): Promise<{
  updated: number;
  errors: number;
}> => {
  return await rewardsService.resetDailyStatsForAllUsers();
};

/**
 * Get leaderboard
 */
export const getLeaderboard = async (
  limit: number = 10
): Promise<
  Array<{
    userId: string;
    points: number;
    level: number;
    badges: number;
  }>
> => {
  return await rewardsService.getLeaderboard(limit);
};
