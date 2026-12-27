/**
 * Gamification Initialization Service
 * Handles gamification operations with fallback to local storage if Worker Service is down
 */

import Logger from '../../../utils/logger';
import { getWorkerServiceClient } from '../../clients/workerServiceClient';

const logger = new Logger('GamificationInitService');

// Local cache for fallback when worker service is down
const localGamificationCache = new Map<string, any>();

export class GamificationInitService {
  private workerServiceClient = getWorkerServiceClient();

  /**
   * Initialize gamification profile for a new user
   */
  async initializeUserGamification(userId: string): Promise<void> {
    try {
      logger.info(`🎮 Initializing gamification profile for user: ${userId}`);
      // In production, this would call the Worker Service
      // For now, just log the action
    } catch (error) {
      logger.error(`Failed to initialize gamification for user ${userId}:`, error as Error);
      throw error;
    }
  }

  /**
   * Award welcome bonus to new user
   */
  async awardWelcomeBonus(userId: string): Promise<void> {
    try {
      logger.info(`🎁 Awarding welcome bonus to user: ${userId}`);
      // In production, this would call the Worker Service
      // For now, just log the action
    } catch (error) {
      logger.error(`Failed to award welcome bonus to user ${userId}:`, error as Error);
      throw error;
    }
  }

  /**
   * Award points for a swipe action
   * Calls Worker Service, with local fallback if service is down
   */
  async awardSwipePoints(userId: string, swipeType: 'like' | 'pass', targetUserId: string): Promise<boolean> {
    try {
      const points = swipeType === 'like' ? 10 : 5; // Like = 10 points, Pass = 5 points
      
      logger.info(`🎯 Awarding ${points} points for ${swipeType} swipe`, {
        userId,
        targetUserId,
        swipeType,
      });

      // Try to call Worker Service
      try {
        const response = await this.workerServiceClient.updateGamification({
          userId,
          action: 'swipe',
          points,
          metadata: {
            targetUserId,
            swipeType,
          },
        });

        if (response?.success) {
          logger.info(`✅ Gamification points awarded successfully`, {
            userId,
            points,
            newPoints: response.newPoints,
            newLevel: response.newLevel,
          });
          return true;
        }
      } catch (error: any) {
        if (error?.response?.status === 503 || error?.message?.includes('unavailable')) {
          logger.warn(`⚠️ Worker Service unavailable (503), using local fallback`, { userId });
          
          // Fallback: Store locally for later sync
          const cached = localGamificationCache.get(userId) || { points: 0 };
          cached.points += points;
          cached.lastUpdate = new Date();
          localGamificationCache.set(userId, cached);
          
          logger.info(`💾 Stored locally for sync: ${points} points`, { userId });
          return true; // Still consider it successful for the swipe
        }
        
        // Other errors
        logger.error(`Failed to award swipe points`, error as Error, { userId });
      }

      return false;
    } catch (error) {
      logger.error(`Error in awardSwipePoints`, error as Error, { userId });
      return false; // Don't fail the swipe if gamification fails
    }
  }

  /**
   * Get local gamification cache
   * Used to sync when worker service comes back online
   */
  getLocalCache(userId: string): any {
    return localGamificationCache.get(userId);
  }

  /**
   * Clear local cache after successful sync
   */
  clearLocalCache(userId: string): void {
    localGamificationCache.delete(userId);
    logger.info(`🗑️ Cleared local gamification cache`, { userId });
  }
}

export const gamificationInitService = new GamificationInitService();
