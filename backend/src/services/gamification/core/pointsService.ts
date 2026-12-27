import { BaseGamificationService } from './baseService';
import { 
  IPointsService, 
  UserPointsBalance, 
  PointTransaction, 
  SwipePurchaseResult 
} from './interfaces';
import UserGamification, { IUserGamification } from '../../../models/UserGamification';
import PointTransactionModel, { IPointTransaction } from '../../../models/PointTransaction';
import mongoose from 'mongoose';

/**
 * Core Points Management Service
 * Handles all point-related operations including earning, spending, and balance management
 */
export class PointsService extends BaseGamificationService implements IPointsService {
  private static readonly MAX_POINTS = 1000;
  private static readonly SWIPE_COST = 10;
  
  constructor() {
    super('PointsService');
  }

  /**
   * Get user's current points balance and swipe information
   */
  async getUserBalance(userId: string): Promise<UserPointsBalance> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      return {
        userId,
        currentPoints: userGamification.points.current,
        lifetimePoints: userGamification.points.lifetime,
        freeSwipesRemaining: userGamification.swipes.freeRemaining,
        purchasedSwipesRemaining: userGamification.swipes.purchasedRemaining,
        lastReset: userGamification.swipes.lastReset
      };
    } catch (error) {
      throw this.handleError(error, 'getUserBalance');
    }
  }

  /**
   * Award points to a user with transaction logging
   */
  async awardPoints(
    userId: string, 
    points: number, 
    reason: string, 
    metadata?: any
  ): Promise<PointTransaction> {
    this.ensureInitialized();
    this.validateRequired({ userId, points, reason }, ['userId', 'points', 'reason']);

    if (points <= 0) {
      throw new Error('Points amount must be positive');
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const userGamification = await this.getUserGamificationProfile(userId, session);
      const currentBalance = userGamification.points.current;
      
      // Check if user can receive more points (1000 max)
      const newBalance = Math.min(currentBalance + points, PointsService.MAX_POINTS);
      const actualPointsAwarded = newBalance - currentBalance;
      
      if (actualPointsAwarded === 0) {
        await session.abortTransaction();
        throw new Error('User has reached maximum points limit (1000)');
      }

      // Create transaction record
      const transaction = new PointTransactionModel({
        userId: new mongoose.Types.ObjectId(userId),
        type: 'earned',
        amount: actualPointsAwarded,
        reason,
        category: this.getCategoryFromReason(reason),
        metadata: metadata || {},
        balanceBefore: currentBalance,
        balanceAfter: newBalance,
        status: 'completed',
        source: 'system'
      });

      // Update user points
      userGamification.points.current = newBalance;
      userGamification.points.lastEarned = new Date();
      
      // Update lifetime points if this increases the total
      const totalEarned = newBalance + userGamification.points.spent;
      if (totalEarned > userGamification.points.lifetime) {
        userGamification.points.lifetime = totalEarned;
      }

      // Update today's activity
      this.updateTodayActivity(userGamification, 'pointsEarned', actualPointsAwarded);

      // Save both documents
      await transaction.save({ session });
      await userGamification.save({ session });

      await session.commitTransaction();

      this.log('info', `Awarded ${actualPointsAwarded} points to user ${userId}`, {
        reason,
        newBalance,
        metadata
      });

      return this.mapTransactionToInterface(transaction);
    } catch (error) {
      await session.abortTransaction();
      throw this.handleError(error, 'awardPoints');
    } finally {
      session.endSession();
    }
  }

  /**
   * Spend points from user's balance with transaction logging
   */
  async spendPoints(
    userId: string, 
    points: number, 
    reason: string, 
    metadata?: any
  ): Promise<PointTransaction> {
    this.ensureInitialized();
    this.validateRequired({ userId, points, reason }, ['userId', 'points', 'reason']);

    if (points <= 0) {
      throw new Error('Points amount must be positive');
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const userGamification = await this.getUserGamificationProfile(userId, session);
      const currentBalance = userGamification.points.current;
      
      // Check if user has enough points
      if (currentBalance < points) {
        await session.abortTransaction();
        throw new Error(`Insufficient points. Current: ${currentBalance}, Required: ${points}`);
      }

      const newBalance = currentBalance - points;

      // Create transaction record
      const transaction = new PointTransactionModel({
        userId: new mongoose.Types.ObjectId(userId),
        type: 'spent',
        amount: points,
        reason,
        category: this.getCategoryFromReason(reason),
        metadata: metadata || {},
        balanceBefore: currentBalance,
        balanceAfter: newBalance,
        status: 'completed',
        source: 'system'
      });

      // Update user points
      userGamification.points.current = newBalance;
      userGamification.points.spent += points;

      // Save both documents
      await transaction.save({ session });
      await userGamification.save({ session });

      await session.commitTransaction();

      this.log('info', `Spent ${points} points for user ${userId}`, {
        reason,
        newBalance,
        metadata
      });

      return this.mapTransactionToInterface(transaction);
    } catch (error) {
      await session.abortTransaction();
      throw this.handleError(error, 'spendPoints');
    } finally {
      session.endSession();
    }
  }

  /**
   * Purchase swipes using points
   */
  async purchaseSwipes(userId: string, swipeCount: number): Promise<SwipePurchaseResult> {
    this.ensureInitialized();
    this.validateRequired({ userId, swipeCount }, ['userId', 'swipeCount']);

    if (swipeCount <= 0) {
      return {
        success: false,
        swipesAwarded: 0,
        pointsSpent: 0,
        newBalance: 0,
        newSwipeCount: 0,
        error: 'Swipe count must be positive'
      };
    }

    const totalCost = swipeCount * PointsService.SWIPE_COST;

    try {
      // Spend points for swipes
      const transaction = await this.spendPoints(
        userId,
        totalCost,
        `Purchased ${swipeCount} swipes`,
        {
          swipeCount,
          swipeCost: PointsService.SWIPE_COST,
          emergencyMethod: 'point_purchase'
        }
      );

      // Add purchased swipes
      const userGamification = await this.getUserGamificationProfile(userId);
      userGamification.swipes.purchasedRemaining += swipeCount;
      userGamification.swipes.totalPurchased += swipeCount;
      
      // Update today's activity
      this.updateTodayActivity(userGamification, 'swipesPurchased', swipeCount);

      await userGamification.save();

      const balance = await this.getUserBalance(userId);

      this.log('info', `User ${userId} purchased ${swipeCount} swipes for ${totalCost} points`);

      return {
        success: true,
        swipesAwarded: swipeCount,
        pointsSpent: totalCost,
        newBalance: balance.currentPoints,
        newSwipeCount: balance.purchasedSwipesRemaining
      };
    } catch (error) {
      this.log('error', `Failed to purchase swipes for user ${userId}`, error);
      
      return {
        success: false,
        swipesAwarded: 0,
        pointsSpent: 0,
        newBalance: 0,
        newSwipeCount: 0,
        error: (error as Error).message
      };
    }
  }

  /**
   * Get user's remaining daily free swipes
   */
  async getDailyFreeSwipes(userId: string): Promise<number> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      // Check if daily reset is needed
      if (userGamification.needsDailyReset()) {
        await this.resetDailySwipes(userId);
        return 30; // Fresh daily allocation
      }

      return userGamification.swipes.freeRemaining;
    } catch (error) {
      throw this.handleError(error, 'getDailyFreeSwipes');
    }
  }

  /**
   * Reset daily free swipes (called automatically or manually)
   */
  async resetDailySwipes(userId: string): Promise<void> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      
      userGamification.swipes.freeRemaining = 30;
      userGamification.swipes.lastReset = new Date();
      
      await userGamification.save();

      this.log('info', `Reset daily swipes for user ${userId}`);
    } catch (error) {
      throw this.handleError(error, 'resetDailySwipes');
    }
  }

  /**
   * Get user's transaction history
   */
  async getTransactionHistory(userId: string, limit: number = 50): Promise<PointTransaction[]> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const transactions = await PointTransactionModel
        .find({ userId: new mongoose.Types.ObjectId(userId) })
        .sort({ createdAt: -1 })
        .limit(Math.min(limit, 100)) // Cap at 100 for performance
        .lean();

      return transactions.map(this.mapTransactionToInterface);
    } catch (error) {
      throw this.handleError(error, 'getTransactionHistory');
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
      // Create new gamification profile
      userGamification = new UserGamification({
        userId: new mongoose.Types.ObjectId(userId),
        points: {
          current: 0,
          lifetime: 0,
          spent: 0,
          lastEarned: new Date()
        },
        swipes: {
          freeRemaining: 30,
          purchasedRemaining: 0,
          lastReset: new Date(),
          totalPurchased: 0
        }
      });

      await userGamification.save(options);
      this.log('info', `Created new gamification profile for user ${userId}`);
    }

    return userGamification;
  }

  /**
   * Determine transaction category from reason
   */
  private getCategoryFromReason(reason: string): string {
    const reasonLower = reason.toLowerCase();
    
    if (reasonLower.includes('login')) return 'daily_activity';
    if (reasonLower.includes('challenge')) return 'challenge';
    if (reasonLower.includes('quiz')) return 'quiz';
    if (reasonLower.includes('upload') || reasonLower.includes('content')) return 'content';
    if (reasonLower.includes('swipe')) return 'swipe_purchase';
    if (reasonLower.includes('emergency')) return 'emergency';
    if (reasonLower.includes('streak')) return 'streak_bonus';
    if (reasonLower.includes('weekly') || reasonLower.includes('milestone')) return 'weekly_milestone';
    if (reasonLower.includes('bonus')) return 'bonus';
    
    return 'daily_activity'; // Default category
  }

  /**
   * Update today's activity record
   */
  private updateTodayActivity(
    userGamification: IUserGamification, 
    field: string, 
    increment: number
  ): void {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let todayActivity = userGamification.dailyActivity.find(activity => {
      const activityDate = new Date(activity.date);
      activityDate.setHours(0, 0, 0, 0);
      return activityDate.getTime() === today.getTime();
    });

    if (!todayActivity) {
      todayActivity = {
        date: today,
        pointsEarned: 0,
        challengesCompleted: 0,
        quizCompleted: false,
        contentUploaded: 0,
        swipesPurchased: 0,
        loginRewardClaimed: false,
        bioUpdateRewardClaimed: false,
        profileCompletionRewardClaimed: false
      };
      userGamification.dailyActivity.push(todayActivity);
    }

    // Update the specific field
    if (field === 'pointsEarned') {
      todayActivity.pointsEarned += increment;
    } else if (field === 'swipesPurchased') {
      todayActivity.swipesPurchased += increment;
    }
  }

  /**
   * Map database transaction to interface
   */
  private mapTransactionToInterface(transaction: IPointTransaction): PointTransaction {
    return {
      id: transaction._id.toString(),
      userId: transaction.userId.toString(),
      type: transaction.type,
      amount: transaction.amount,
      reason: transaction.reason,
      category: transaction.category,
      metadata: transaction.metadata,
      balanceBefore: transaction.balanceBefore,
      balanceAfter: transaction.balanceAfter,
      timestamp: transaction.createdAt
    };
  }

  /**
   * Health check implementation
   */
  protected async onHealthCheck(): Promise<boolean> {
    try {
      // Test database connectivity
      await UserGamification.findOne().limit(1);
      await PointTransactionModel.findOne().limit(1);
      return true;
    } catch (error) {
      this.log('error', 'Health check failed', error);
      return false;
    }
  }
}