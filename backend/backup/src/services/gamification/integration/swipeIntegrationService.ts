import { BaseGamificationService } from '../core/baseService';
import { SwipeManagementService } from '../core/swipeManagementService';
import { ActivityRewardService } from '../core/activityRewardService';
import { ChallengeProgressService } from '../challenges/challengeProgressService';

/**
 * Swipe Integration Service
 * Handles integration between gamification system and existing swipe mechanics
 */
export class SwipeIntegrationService extends BaseGamificationService {
  private swipeService: SwipeManagementService;
  private activityService: ActivityRewardService;
  private challengeProgressService: ChallengeProgressService;

  constructor() {
    super('SwipeIntegrationService');
    this.swipeService = new SwipeManagementService();
    this.activityService = new ActivityRewardService(new (require('../core/pointsService')).PointsService());
    this.challengeProgressService = new ChallengeProgressService();
  }

  async initialize(): Promise<void> {
    await super.initialize();
    await Promise.all([
      this.swipeService.initialize(),
      this.activityService.initialize(),
      // Services initialize themselves when needed
    ]);
  }

  /**
   * Check if user can perform a swipe (has available swipes)
   */
  async canUserSwipe(userId: string): Promise<{
    canSwipe: boolean;
    freeSwipesRemaining: number;
    purchasedSwipesRemaining: number;
    totalSwipesRemaining: number;
    reason?: string;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const [freeSwipes, purchasedSwipes] = await Promise.all([
        this.swipeService.getFreeSwipesRemaining(userId),
        this.swipeService.getPurchasedSwipesRemaining(userId)
      ]);

      const totalSwipes = freeSwipes + purchasedSwipes;
      const canSwipe = totalSwipes > 0;

      return {
        canSwipe,
        freeSwipesRemaining: freeSwipes,
        purchasedSwipesRemaining: purchasedSwipes,
        totalSwipesRemaining: totalSwipes,
        reason: !canSwipe ? 'No swipes remaining. Purchase more swipes or try emergency options.' : undefined
      };

    } catch (error) {
      throw this.handleError(error, 'canUserSwipe');
    }
  }

  /**
   * Process swipe action with full gamification integration
   */
  async processSwipeAction(
    userId: string, 
    targetUserId: string, 
    swipeType: 'like' | 'pass', 
    mode: string
  ): Promise<{
    success: boolean;
    swipeConsumed: 'free' | 'purchased';
    remainingSwipes: {
      free: number;
      purchased: number;
      total: number;
    };
    pointsAwarded?: number;
    challengeProgress?: any;
    matchCreated?: boolean;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId, targetUserId, swipeType, mode }, ['userId', 'targetUserId', 'swipeType', 'mode']);

    try {
      // First consume the swipe
      const swipeResult = await this.consumeSwipe(userId, swipeType, mode);
      
      if (!swipeResult.success) {
        return swipeResult;
      }

      // Award swipe points if it was a like
      let pointsAwarded = 0;
      if (swipeType === 'like') {
        const swipeReward = await this.activityService.awardSwipePoints(userId, mode);
        pointsAwarded = swipeReward?.amount || 0;
      }

      return {
        ...swipeResult,
        pointsAwarded,
        matchCreated: false // This would be determined by the actual match logic
      };

    } catch (error) {
      throw this.handleError(error, 'processSwipeAction');
    }
  }

  /**
   * Consume a swipe when user performs swipe action
   */
  async consumeSwipe(userId: string, swipeType: 'like' | 'pass', mode: string): Promise<{
    success: boolean;
    swipeConsumed: 'free' | 'purchased';
    remainingSwipes: {
      free: number;
      purchased: number;
      total: number;
    };
    pointsAwarded?: number;
    challengeProgress?: any;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId, swipeType, mode }, ['userId', 'swipeType', 'mode']);

    try {
      // Check if user can swipe
      const swipeCheck = await this.canUserSwipe(userId);
      if (!swipeCheck.canSwipe) {
        return {
          success: false,
          swipeConsumed: 'free',
          remainingSwipes: {
            free: swipeCheck.freeSwipesRemaining,
            purchased: swipeCheck.purchasedSwipesRemaining,
            total: swipeCheck.totalSwipesRemaining
          }
        };
      }

      // Consume swipe (prioritize free swipes first)
      const swipeConsumed = swipeCheck.freeSwipesRemaining > 0 ? 'free' : 'purchased';
      const consumed = await this.swipeService.consumeSwipe(userId, swipeConsumed);

      if (!consumed) {
        return {
          success: false,
          swipeConsumed,
          remainingSwipes: {
            free: swipeCheck.freeSwipesRemaining,
            purchased: swipeCheck.purchasedSwipesRemaining,
            total: swipeCheck.totalSwipesRemaining
          }
        };
      }

      // Get updated swipe counts
      const [newFreeSwipes, newPurchasedSwipes] = await Promise.all([
        this.swipeService.getFreeSwipesRemaining(userId),
        this.swipeService.getPurchasedSwipesRemaining(userId)
      ]);

      // Track challenge progress for swipe actions
      let challengeProgress;
      try {
        await this.challengeProgressService.trackProgress(userId, 'swipe', {
          swipeType,
          mode,
          timestamp: new Date()
        });

        // Track mode-specific swipe actions
        await this.challengeProgressService.trackProgress(userId, `${mode}_swipe`, {
          swipeType,
          mode,
          timestamp: new Date()
        });

        if (swipeType === 'like') {
          await this.challengeProgressService.trackProgress(userId, 'like', {
            mode,
            timestamp: new Date()
          });
        }

      } catch (challengeError) {
        console.warn('Failed to track challenge progress for swipe:', challengeError);
      }

      return {
        success: true,
        swipeConsumed,
        remainingSwipes: {
          free: newFreeSwipes,
          purchased: newPurchasedSwipes,
          total: newFreeSwipes + newPurchasedSwipes
        },
        challengeProgress
      };

    } catch (error) {
      throw this.handleError(error, 'consumeSwipe');
    }
  }

  /**
   * Award points for match achievement
   */
  async awardMatchReward(userId: string, targetUserId: string, mode: string): Promise<{
    pointsAwarded: number;
    challengeProgress?: any;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId, targetUserId, mode }, ['userId', 'targetUserId', 'mode']);

    try {
      // Award social milestone reward for getting a match
      const matchReward = await this.activityService.awardSocialMilestoneReward(userId, 'match');
      
      // Track challenge progress for match
      let challengeProgress;
      try {
        await this.challengeProgressService.trackProgress(userId, 'match', {
          targetUserId,
          mode,
          timestamp: new Date()
        });

        // Track mode-specific match
        await this.challengeProgressService.trackProgress(userId, `${mode}_match`, {
          targetUserId,
          mode,
          timestamp: new Date()
        });

      } catch (challengeError) {
        console.warn('Failed to track challenge progress for match:', challengeError);
      }

      return {
        pointsAwarded: matchReward?.amount || 0,
        challengeProgress
      };

    } catch (error) {
      throw this.handleError(error, 'awardMatchReward');
    }
  }

  /**
   * Award points for receiving a like
   */
  async awardLikeReceivedReward(userId: string, fromUserId: string, mode: string): Promise<{
    pointsAwarded: number;
    challengeProgress?: any;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId, fromUserId, mode }, ['userId', 'fromUserId', 'mode']);

    try {
      // Award social milestone reward for getting liked
      const likeReward = await this.activityService.awardSocialMilestoneReward(userId, 'liked');
      
      // Track challenge progress for receiving likes
      let challengeProgress;
      try {
        await this.challengeProgressService.trackProgress(userId, 'like_received', {
          fromUserId,
          mode,
          timestamp: new Date()
        });

      } catch (challengeError) {
        console.warn('Failed to track challenge progress for like received:', challengeError);
      }

      return {
        pointsAwarded: likeReward?.amount || 0,
        challengeProgress
      };

    } catch (error) {
      throw this.handleError(error, 'awardLikeReceivedReward');
    }
  }

  /**
   * Get user swipe status (alias for getSwipeStatus)
   */
  async getUserSwipeStatus(userId: string): Promise<{
    freeSwipesRemaining: number;
    purchasedSwipesRemaining: number;
    totalSwipesRemaining: number;
    canSwipe: boolean;
    nextResetTime: Date;
    swipeCost: number;
  }> {
    return this.getSwipeStatus(userId);
  }

  /**
   * Get swipe status for user (for UI display)
   */
  async getSwipeStatus(userId: string): Promise<{
    freeSwipesRemaining: number;
    purchasedSwipesRemaining: number;
    totalSwipesRemaining: number;
    canSwipe: boolean;
    nextResetTime: Date;
    swipeCost: number;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const swipeCheck = await this.canUserSwipe(userId);
      
      // Calculate next reset time (midnight local time)
      const now = new Date();
      const nextReset = new Date(now);
      nextReset.setDate(now.getDate() + 1);
      nextReset.setHours(0, 0, 0, 0);

      return {
        freeSwipesRemaining: swipeCheck.freeSwipesRemaining,
        purchasedSwipesRemaining: swipeCheck.purchasedSwipesRemaining,
        totalSwipesRemaining: swipeCheck.totalSwipesRemaining,
        canSwipe: swipeCheck.canSwipe,
        nextResetTime: nextReset,
        swipeCost: 10 // 10 points per swipe
      };

    } catch (error) {
      throw this.handleError(error, 'getSwipeStatus');
    }
  }

  /**
   * Handle daily swipe reset for user
   */
  async handleDailySwipeReset(userId: string): Promise<{
    resetPerformed: boolean;
    newFreeSwipes: number;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      await this.swipeService.resetDailyFreeSwipes(userId);
      const newFreeSwipes = await this.swipeService.getFreeSwipesRemaining(userId);

      return {
        resetPerformed: true,
        newFreeSwipes
      };

    } catch (error) {
      throw this.handleError(error, 'handleDailySwipeReset');
    }
  }
}

// Export singleton instance
export const swipeIntegrationService = new SwipeIntegrationService();