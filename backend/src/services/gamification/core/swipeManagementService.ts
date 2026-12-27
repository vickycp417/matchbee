import { BaseGamificationService } from './baseService';
import { ISwipeManagementService } from './interfaces';
import UserGamification, { IUserGamification } from '../../../models/UserGamification';
import mongoose from 'mongoose';

/**
 * Swipe Management Service
 * Handles daily free swipes, purchased swipes, and swipe consumption
 */
export class SwipeManagementService extends BaseGamificationService implements ISwipeManagementService {
  private static readonly DAILY_FREE_SWIPES = 30;
  
  constructor() {
    super('SwipeManagementService');
  }

  /**
   * Get user's remaining free swipes for today
   */
  async getFreeSwipesRemaining(userId: string): Promise<number> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      // Check if daily reset is needed
      if (userGamification.needsDailyReset()) {
        await this.resetDailyFreeSwipes(userId);
        return SwipeManagementService.DAILY_FREE_SWIPES;
      }

      return userGamification.swipes.freeRemaining;
    } catch (error) {
      throw this.handleError(error, 'getFreeSwipesRemaining');
    }
  }

  /**
   * Get user's remaining purchased swipes
   */
  async getPurchasedSwipesRemaining(userId: string): Promise<number> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      return userGamification.swipes.purchasedRemaining;
    } catch (error) {
      throw this.handleError(error, 'getPurchasedSwipesRemaining');
    }
  }

  /**
   * Consume a swipe (free or purchased)
   * Returns true if swipe was successfully consumed, false if no swipes available
   */
  async consumeSwipe(userId: string, swipeType: 'free' | 'purchased'): Promise<boolean> {
    this.ensureInitialized();
    this.validateRequired({ userId, swipeType }, ['userId', 'swipeType']);

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const userGamification = await this.getUserGamificationProfile(userId, session);
      
      // Check if daily reset is needed for free swipes
      if (swipeType === 'free' && userGamification.needsDailyReset()) {
        userGamification.swipes.freeRemaining = SwipeManagementService.DAILY_FREE_SWIPES;
        userGamification.swipes.lastReset = new Date();
      }

      let consumed = false;

      if (swipeType === 'free') {
        if (userGamification.swipes.freeRemaining > 0) {
          userGamification.swipes.freeRemaining -= 1;
          consumed = true;
          this.log('info', `Consumed free swipe for user ${userId}. Remaining: ${userGamification.swipes.freeRemaining}`);
        }
      } else if (swipeType === 'purchased') {
        if (userGamification.swipes.purchasedRemaining > 0) {
          userGamification.swipes.purchasedRemaining -= 1;
          consumed = true;
          this.log('info', `Consumed purchased swipe for user ${userId}. Remaining: ${userGamification.swipes.purchasedRemaining}`);
        }
      }

      if (consumed) {
        await userGamification.save({ session });
        await session.commitTransaction();
      } else {
        await session.abortTransaction();
        this.log('warn', `No ${swipeType} swipes available for user ${userId}`);
      }

      return consumed;
    } catch (error) {
      await session.abortTransaction();
      throw this.handleError(error, 'consumeSwipe');
    } finally {
      session.endSession();
    }
  }

  /**
   * Reset daily free swipes to maximum (30)
   */
  async resetDailyFreeSwipes(userId: string): Promise<void> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      userGamification.swipes.freeRemaining = SwipeManagementService.DAILY_FREE_SWIPES;
      userGamification.swipes.lastReset = new Date();
      
      await userGamification.save();

      this.log('info', `Reset daily free swipes for user ${userId} to ${SwipeManagementService.DAILY_FREE_SWIPES}`);
    } catch (error) {
      throw this.handleError(error, 'resetDailyFreeSwipes');
    }
  }

  /**
   * Add purchased swipes to user's account
   */
  async addPurchasedSwipes(userId: string, count: number): Promise<void> {
    this.ensureInitialized();
    this.validateRequired({ userId, count }, ['userId', 'count']);

    if (count <= 0) {
      throw new Error('Swipe count must be positive');
    }

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      userGamification.swipes.purchasedRemaining += count;
      userGamification.swipes.totalPurchased += count;
      
      await userGamification.save();

      this.log('info', `Added ${count} purchased swipes for user ${userId}. Total purchased remaining: ${userGamification.swipes.purchasedRemaining}`);
    } catch (error) {
      throw this.handleError(error, 'addPurchasedSwipes');
    }
  }

  /**
   * Get comprehensive swipe status for a user
   */
  async getSwipeStatus(userId: string): Promise<{
    freeRemaining: number;
    purchasedRemaining: number;
    totalRemaining: number;
    lastReset: Date;
    needsReset: boolean;
    totalPurchased: number;
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const needsReset = userGamification.needsDailyReset();
      
      let freeRemaining = userGamification.swipes.freeRemaining;
      if (needsReset) {
        freeRemaining = SwipeManagementService.DAILY_FREE_SWIPES;
      }

      return {
        freeRemaining,
        purchasedRemaining: userGamification.swipes.purchasedRemaining,
        totalRemaining: freeRemaining + userGamification.swipes.purchasedRemaining,
        lastReset: userGamification.swipes.lastReset,
        needsReset,
        totalPurchased: userGamification.swipes.totalPurchased
      };
    } catch (error) {
      throw this.handleError(error, 'getSwipeStatus');
    }
  }

  /**
   * Consume the best available swipe (free first, then purchased)
   * Returns the type of swipe consumed or null if none available
   */
  async consumeBestAvailableSwipe(userId: string): Promise<'free' | 'purchased' | null> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      // Try to consume free swipe first
      const freeConsumed = await this.consumeSwipe(userId, 'free');
      if (freeConsumed) {
        return 'free';
      }

      // If no free swipes, try purchased
      const purchasedConsumed = await this.consumeSwipe(userId, 'purchased');
      if (purchasedConsumed) {
        return 'purchased';
      }

      // No swipes available
      return null;
    } catch (error) {
      throw this.handleError(error, 'consumeBestAvailableSwipe');
    }
  }

  /**
   * Check if user has any swipes available (free or purchased)
   */
  async hasSwipesAvailable(userId: string): Promise<boolean> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const status = await this.getSwipeStatus(userId);
      return status.totalRemaining > 0;
    } catch (error) {
      throw this.handleError(error, 'hasSwipesAvailable');
    }
  }

  /**
   * Batch reset daily swipes for multiple users (for scheduled tasks)
   */
  async batchResetDailySwipes(userIds: string[]): Promise<{
    successful: string[];
    failed: { userId: string; error: string }[];
  }> {
    this.ensureInitialized();
    
    const successful: string[] = [];
    const failed: { userId: string; error: string }[] = [];

    for (const userId of userIds) {
      try {
        await this.resetDailyFreeSwipes(userId);
        successful.push(userId);
      } catch (error) {
        failed.push({
          userId,
          error: (error as Error).message
        });
        this.log('error', `Failed to reset daily swipes for user ${userId}`, error);
      }
    }

    this.log('info', `Batch reset completed. Successful: ${successful.length}, Failed: ${failed.length}`);

    return { successful, failed };
  }

  /**
   * Get users who need daily reset (for scheduled tasks)
   */
  async getUsersNeedingDailyReset(limit: number = 1000): Promise<string[]> {
    this.ensureInitialized();

    try {
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      // Find users whose last reset was before today
      const users = await UserGamification
        .find({
          'swipes.lastReset': { $lt: startOfToday }
        })
        .select('userId')
        .limit(limit)
        .lean();

      return users.map(user => user.userId.toString());
    } catch (error) {
      throw this.handleError(error, 'getUsersNeedingDailyReset');
    }
  }

  // ============================================================================
  // PRIVATE HELPER METHODS
  // ============================================================================

  /**
   * Get or create user gamification profile
   */
  private async getUserGamificationProfile(
    userId: string, 
    session?: mongoose.ClientSession
  ): Promise<IUserGamification> {
    const options = session ? { session } : {};
    
    let userGamification = await UserGamification.findOne(
      { userId: new mongoose.Types.ObjectId(userId) },
      null,
      options
    );

    if (!userGamification) {
      // Create new gamification profile with default swipe allocation
      userGamification = new UserGamification({
        userId: new mongoose.Types.ObjectId(userId),
        points: {
          current: 0,
          lifetime: 0,
          spent: 0,
          lastEarned: new Date()
        },
        swipes: {
          freeRemaining: SwipeManagementService.DAILY_FREE_SWIPES,
          purchasedRemaining: 0,
          lastReset: new Date(),
          totalPurchased: 0
        }
      });

      await userGamification.save(options);
      this.log('info', `Created new gamification profile for user ${userId} with ${SwipeManagementService.DAILY_FREE_SWIPES} free swipes`);
    }

    return userGamification;
  }

  /**
   * Health check implementation
   */
  protected async onHealthCheck(): Promise<boolean> {
    try {
      // Test database connectivity and basic operations
      await UserGamification.findOne().limit(1);
      
      // Test that we can perform basic swipe operations
      const testUserId = new mongoose.Types.ObjectId().toString();
      const profile = await this.getUserGamificationProfile(testUserId);
      
      // Clean up test profile
      await UserGamification.deleteOne({ userId: profile.userId });
      
      return true;
    } catch (error) {
      this.log('error', 'Health check failed', error);
      return false;
    }
  }
}