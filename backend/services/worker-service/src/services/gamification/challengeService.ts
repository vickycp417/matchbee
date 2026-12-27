import { Challenge, IChallenge } from '../../models/Challenge';
import { Gamification, IGamification } from '../../models/Gamification';

/**
 * Challenge Service
 * Handles challenge management, progress tracking, and completion
 */

interface ChallengeProgress {
  challengeId: string;
  userId: string;
  progress: number;
  target: number;
  completed: boolean;
}

interface ChallengeCompletion {
  challengeId: string;
  userId: string;
  pointsAwarded: number;
  completedAt: Date;
}

/**
 * Get all active challenges
 */
export const getActiveChallenges = async (): Promise<IChallenge[]> => {
  try {
    return await Challenge.find({ active: true });
  } catch (error) {
    console.error('[Worker Service] Error getting active challenges:', error);
    throw error;
  }
};

/**
 * Get user's challenge progress
 */
export const getUserChallengeProgress = async (
  userId: string
): Promise<ChallengeProgress[]> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return [];
    }

    return gamification.challenges.map((challenge) => ({
      challengeId: challenge.id,
      userId,
      progress: challenge.progress,
      target: challenge.target,
      completed: challenge.completed
    }));
  } catch (error) {
    console.error('[Worker Service] Error getting user challenge progress:', error);
    throw error;
  }
};

/**
 * Update challenge progress for user
 */
export const updateChallengeProgress = async (
  userId: string,
  challengeId: string,
  progressIncrement: number
): Promise<ChallengeProgress | null> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return null;
    }

    const challenge = gamification.challenges.find((c) => c.id === challengeId);

    if (!challenge) {
      return null;
    }

    // Update progress
    challenge.progress = Math.min(challenge.progress + progressIncrement, challenge.target);

    // Check if completed
    if (challenge.progress >= challenge.target && !challenge.completed) {
      challenge.completed = true;
      challenge.completedAt = new Date();
    }

    await gamification.save();

    return {
      challengeId,
      userId,
      progress: challenge.progress,
      target: challenge.target,
      completed: challenge.completed
    };
  } catch (error) {
    console.error('[Worker Service] Error updating challenge progress:', error);
    throw error;
  }
};

/**
 * Complete a challenge and award points
 */
export const completeChallenge = async (
  userId: string,
  challengeId: string
): Promise<ChallengeCompletion | null> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return null;
    }

    const challenge = gamification.challenges.find((c) => c.id === challengeId);

    if (!challenge || challenge.completed) {
      return null;
    }

    // Get challenge definition for reward
    const challengeDefinition = await Challenge.findById(challengeId);

    if (!challengeDefinition) {
      return null;
    }

    // Mark as completed
    challenge.completed = true;
    challenge.completedAt = new Date();

    // Award points
    gamification.points += challengeDefinition.reward;

    await gamification.save();

    return {
      challengeId,
      userId,
      pointsAwarded: challengeDefinition.reward,
      completedAt: challenge.completedAt
    };
  } catch (error) {
    console.error('[Worker Service] Error completing challenge:', error);
    throw error;
  }
};

/**
 * Reset daily challenges for user
 */
export const resetDailyChallenges = async (userId: string): Promise<void> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return;
    }

    // Get all daily challenges
    const dailyChallenges = await Challenge.find({
      type: 'daily',
      active: true
    });

    // Reset progress for daily challenges
    for (const dailyChallenge of dailyChallenges) {
      const userChallenge = gamification.challenges.find(
        (c) => c.id === dailyChallenge._id.toString()
      );

      if (userChallenge) {
        userChallenge.progress = 0;
        userChallenge.completed = false;
        userChallenge.completedAt = undefined;
      }
    }

    await gamification.save();
  } catch (error) {
    console.error('[Worker Service] Error resetting daily challenges:', error);
    throw error;
  }
};

/**
 * Reset weekly challenges for user
 */
export const resetWeeklyChallenges = async (userId: string): Promise<void> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return;
    }

    // Get all weekly challenges
    const weeklyChallenges = await Challenge.find({
      type: 'weekly',
      active: true
    });

    // Reset progress for weekly challenges
    for (const weeklyChallenge of weeklyChallenges) {
      const userChallenge = gamification.challenges.find(
        (c) => c.id === weeklyChallenge._id.toString()
      );

      if (userChallenge) {
        userChallenge.progress = 0;
        userChallenge.completed = false;
        userChallenge.completedAt = undefined;
      }
    }

    await gamification.save();
  } catch (error) {
    console.error('[Worker Service] Error resetting weekly challenges:', error);
    throw error;
  }
};

/**
 * Initialize challenges for new user
 */
export const initializeChallengesForUser = async (
  userId: string
): Promise<void> => {
  try {
    const gamification = await Gamification.findOne({ userId });

    if (!gamification) {
      return;
    }

    // Get all active challenges
    const activeChallenges = await Challenge.find({ active: true });

    // Add challenges to user's gamification record
    for (const challenge of activeChallenges) {
      const exists = gamification.challenges.find(
        (c) => c.id === challenge._id.toString()
      );

      if (!exists) {
        gamification.challenges.push({
          id: challenge._id.toString(),
          name: challenge.name,
          progress: 0,
          target: challenge.target,
          completed: false
        });
      }
    }

    await gamification.save();
  } catch (error) {
    console.error('[Worker Service] Error initializing challenges for user:', error);
    throw error;
  }
};
