import { BaseGamificationService } from './baseService';
import { IActivityRewardService, PointTransaction } from './interfaces';
import { PointsService } from './pointsService';
import UserGamification, { IUserGamification } from '../../../models/UserGamification';
import mongoose from 'mongoose';

/**
 * Activity Reward Service
 * Handles point rewards for daily activities with anti-farming protection
 */
export class ActivityRewardService extends BaseGamificationService implements IActivityRewardService {
  private pointsService: PointsService;
  
  // Daily reward amounts
  private static readonly REWARDS = {
    LOGIN: 20,
    PROFILE_COMPLETION: 50,
    PHOTO_UPLOAD: 30,
    VIDEO_UPLOAD: 40,
    STORY_PHOTO: 25,
    STORY_VIDEO: 35,
    BIO_UPDATE: 25,
    FIRST_MESSAGE: 15,
    REPLY_MESSAGE: 10,
    MATCH: 40,
    LIKED: 5
  };

  // Daily limits for anti-farming
  private static readonly DAILY_LIMITS = {
    PHOTO_UPLOAD: 5,
    VIDEO_UPLOAD: 3,
    STORY_PHOTO: 10,
    STORY_VIDEO: 5,
    BIO_UPDATE: 1,
    FIRST_MESSAGE: 10,
    REPLY_MESSAGE: 20,
    MATCH: 50,
    LIKED: 100
  };

  constructor(pointsService: PointsService) {
    super('ActivityRewardService');
    this.pointsService = pointsService;
  }

  /**
   * Award login reward (once per day)
   */
  async awardLoginReward(userId: string): Promise<PointTransaction | null> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const todayActivity = this.getTodayActivity(userGamification);

      // Check if login reward already claimed today
      if (todayActivity?.loginRewardClaimed) {
        this.log('info', `Login reward already claimed today for user ${userId}`);
        return null;
      }

      // Award login points
      const transaction = await this.pointsService.awardPoints(
        userId,
        ActivityRewardService.REWARDS.LOGIN,
        'Daily login reward',
        {
          activityType: 'login',
          dailyReward: true
        }
      );

      // Mark login reward as claimed
      await this.markActivityRewardClaimed(userId, 'loginRewardClaimed');

      this.log('info', `Awarded login reward to user ${userId}: ${ActivityRewardService.REWARDS.LOGIN} points`);
      return transaction;
    } catch (error) {
      throw this.handleError(error, 'awardLoginReward');
    }
  }

  /**
   * Award profile completion reward (one-time)
   */
  async awardProfileCompletionReward(userId: string): Promise<PointTransaction | null> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const todayActivity = this.getTodayActivity(userGamification);

      // Check if profile completion reward already claimed
      if (todayActivity?.profileCompletionRewardClaimed) {
        this.log('info', `Profile completion reward already claimed for user ${userId}`);
        return null;
      }

      // Award profile completion points
      const transaction = await this.pointsService.awardPoints(
        userId,
        ActivityRewardService.REWARDS.PROFILE_COMPLETION,
        'Profile completion reward',
        {
          activityType: 'profile_completion',
          oneTimeReward: true
        }
      );

      // Mark profile completion reward as claimed
      await this.markActivityRewardClaimed(userId, 'profileCompletionRewardClaimed');

      this.log('info', `Awarded profile completion reward to user ${userId}: ${ActivityRewardService.REWARDS.PROFILE_COMPLETION} points`);
      return transaction;
    } catch (error) {
      throw this.handleError(error, 'awardProfileCompletionReward');
    }
  }

  /**
   * Award media upload reward with daily limits
   */
  async awardMediaUploadReward(
    userId: string, 
    mediaType: 'photo' | 'video' | 'story_photo' | 'story_video'
  ): Promise<PointTransaction | null> {
    this.ensureInitialized();
    this.validateRequired({ userId, mediaType }, ['userId', 'mediaType']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const todayActivity = this.getTodayActivity(userGamification);

      // Check daily limits
      const uploadCount = todayActivity?.contentUploaded || 0;
      const limit = this.getDailyLimitForMediaType(mediaType);

      if (uploadCount >= limit) {
        this.log('info', `Daily upload limit reached for user ${userId}, type ${mediaType}: ${uploadCount}/${limit}`);
        return null;
      }

      // Determine reward amount
      let rewardAmount: number;
      let rewardReason: string;

      switch (mediaType) {
        case 'photo':
          rewardAmount = ActivityRewardService.REWARDS.PHOTO_UPLOAD;
          rewardReason = 'Photo upload reward';
          break;
        case 'video':
          rewardAmount = ActivityRewardService.REWARDS.VIDEO_UPLOAD;
          rewardReason = 'Video upload reward';
          break;
        case 'story_photo':
          rewardAmount = ActivityRewardService.REWARDS.STORY_PHOTO;
          rewardReason = 'Story photo upload reward';
          break;
        case 'story_video':
          rewardAmount = ActivityRewardService.REWARDS.STORY_VIDEO;
          rewardReason = 'Story video upload reward';
          break;
        default:
          throw new Error(`Invalid media type: ${mediaType}`);
      }

      // Apply first upload bonus (higher reward for first upload of the day)
      if (uploadCount === 0) {
        rewardAmount = Math.floor(rewardAmount * 1.5); // 50% bonus for first upload
        rewardReason += ' (first of day bonus)';
      }

      // Award points
      const transaction = await this.pointsService.awardPoints(
        userId,
        rewardAmount,
        rewardReason,
        {
          activityType: 'media_upload',
          mediaType,
          uploadCount: uploadCount + 1,
          firstOfDay: uploadCount === 0
        }
      );

      // Update content uploaded count
      await this.incrementTodayActivity(userId, 'contentUploaded', 1);

      this.log('info', `Awarded media upload reward to user ${userId}: ${rewardAmount} points for ${mediaType}`);
      return transaction;
    } catch (error) {
      throw this.handleError(error, 'awardMediaUploadReward');
    }
  }

  /**
   * Award bio update reward (once per day)
   */
  async awardBioUpdateReward(userId: string): Promise<PointTransaction | null> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const todayActivity = this.getTodayActivity(userGamification);

      // Check if bio update reward already claimed today
      if (todayActivity?.bioUpdateRewardClaimed) {
        this.log('info', `Bio update reward already claimed today for user ${userId}`);
        return null;
      }

      // Award bio update points
      const transaction = await this.pointsService.awardPoints(
        userId,
        ActivityRewardService.REWARDS.BIO_UPDATE,
        'Bio update reward',
        {
          activityType: 'bio_update',
          dailyReward: true
        }
      );

      // Mark bio update reward as claimed
      await this.markActivityRewardClaimed(userId, 'bioUpdateRewardClaimed');

      this.log('info', `Awarded bio update reward to user ${userId}: ${ActivityRewardService.REWARDS.BIO_UPDATE} points`);
      return transaction;
    } catch (error) {
      throw this.handleError(error, 'awardBioUpdateReward');
    }
  }

  /**
   * Award swipe points
   */
  async awardSwipePoints(userId: string, mode: string): Promise<PointTransaction | null> {
    this.ensureInitialized();
    this.validateRequired({ userId, mode }, ['userId', 'mode']);

    try {
      const rewardAmount = 5; // Base swipe reward
      
      const transaction = await this.pointsService.awardPoints(
        userId,
        rewardAmount,
        'Swipe action reward',
        {
          activityType: 'swipe',
          mode
        }
      );

      this.log('info', `Awarded swipe points to user ${userId}: ${rewardAmount} points`);
      return transaction;
    } catch (error) {
      throw this.handleError(error, 'awardSwipePoints');
    }
  }

  /**
   * Award match points
   */
  async awardMatchPoints(userId: string, mode: string): Promise<PointTransaction | null> {
    return this.awardSocialMilestoneReward(userId, 'match');
  }

  /**
   * Award first message points
   */
  async awardFirstMessagePoints(userId: string, mode: string): Promise<PointTransaction | null> {
    return this.awardSocialMilestoneReward(userId, 'first_message');
  }

  /**
   * Award reply points
   */
  async awardReplyPoints(userId: string, mode: string): Promise<PointTransaction | null> {
    return this.awardSocialMilestoneReward(userId, 'reply_message');
  }

  /**
   * Award content upload points
   */
  async awardContentUploadPoints(
    userId: string, 
    contentType: 'photo' | 'video' | 'story_photo' | 'story_video',
    mode: string
  ): Promise<PointTransaction | null> {
    return this.awardMediaUploadReward(userId, contentType);
  }

  /**
   * Award bio update points
   */
  async awardBioUpdatePoints(userId: string): Promise<PointTransaction | null> {
    return this.awardBioUpdateReward(userId);
  }

  /**
   * Award profile completion points
   */
  async awardProfileCompletionPoints(userId: string): Promise<PointTransaction | null> {
    return this.awardProfileCompletionReward(userId);
  }

  /**
   * Award login points
   */
  async awardLoginPoints(userId: string): Promise<PointTransaction | null> {
    return this.awardLoginReward(userId);
  }

  /**
   * Award social milestone rewards with daily limits
   */
  async awardSocialMilestoneReward(
    userId: string, 
    milestone: 'first_message' | 'reply_message' | 'match' | 'liked'
  ): Promise<PointTransaction | null> {
    this.ensureInitialized();
    this.validateRequired({ userId, milestone }, ['userId', 'milestone']);

    try {
      // Check daily limits for this milestone type
      const dailyCount = await this.getDailySocialMilestoneCount(userId, milestone);
      const limit = ActivityRewardService.DAILY_LIMITS[milestone.toUpperCase() as keyof typeof ActivityRewardService.DAILY_LIMITS];

      if (dailyCount >= limit) {
        this.log('info', `Daily ${milestone} limit reached for user ${userId}: ${dailyCount}/${limit}`);
        return null;
      }

      // Determine reward amount and reason
      let rewardAmount: number;
      let rewardReason: string;

      switch (milestone) {
        case 'first_message':
          rewardAmount = ActivityRewardService.REWARDS.FIRST_MESSAGE;
          rewardReason = 'First message sent reward';
          break;
        case 'reply_message':
          rewardAmount = ActivityRewardService.REWARDS.REPLY_MESSAGE;
          rewardReason = 'Message reply reward';
          break;
        case 'match':
          rewardAmount = ActivityRewardService.REWARDS.MATCH;
          rewardReason = 'New match reward';
          break;
        case 'liked':
          rewardAmount = ActivityRewardService.REWARDS.LIKED;
          rewardReason = 'Profile liked reward';
          break;
        default:
          throw new Error(`Invalid milestone type: ${milestone}`);
      }

      // Award points
      const transaction = await this.pointsService.awardPoints(
        userId,
        rewardAmount,
        rewardReason,
        {
          activityType: 'social_milestone',
          milestoneType: milestone,
          dailyCount: dailyCount + 1
        }
      );

      this.log('info', `Awarded ${milestone} reward to user ${userId}: ${rewardAmount} points`);
      return transaction;
    } catch (error) {
      throw this.handleError(error, 'awardSocialMilestoneReward');
    }
  }

  /**
   * Get user's daily activity summary
   */
  async getDailyActivitySummary(userId: string): Promise<{
    pointsEarned: number;
    rewardsClaimed: {
      login: boolean;
      profileCompletion: boolean;
      bioUpdate: boolean;
    };
    contentUploaded: number;
    socialMilestones: {
      matches: number;
      messagesFirst: number;
      messagesReply: number;
      liked: number;
    };
    remainingLimits: {
      photoUploads: number;
      videoUploads: number;
      storyPhotos: number;
      storyVideos: number;
    };
  }> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const todayActivity = this.getTodayActivity(userGamification);

      // Get social milestone counts
      const socialCounts = await this.getAllDailySocialMilestoneCounts(userId);

      return {
        pointsEarned: todayActivity?.pointsEarned || 0,
        rewardsClaimed: {
          login: todayActivity?.loginRewardClaimed || false,
          profileCompletion: todayActivity?.profileCompletionRewardClaimed || false,
          bioUpdate: todayActivity?.bioUpdateRewardClaimed || false
        },
        contentUploaded: todayActivity?.contentUploaded || 0,
        socialMilestones: socialCounts,
        remainingLimits: {
          photoUploads: Math.max(0, ActivityRewardService.DAILY_LIMITS.PHOTO_UPLOAD - (todayActivity?.contentUploaded || 0)),
          videoUploads: Math.max(0, ActivityRewardService.DAILY_LIMITS.VIDEO_UPLOAD - (todayActivity?.contentUploaded || 0)),
          storyPhotos: Math.max(0, ActivityRewardService.DAILY_LIMITS.STORY_PHOTO - (todayActivity?.contentUploaded || 0)),
          storyVideos: Math.max(0, ActivityRewardService.DAILY_LIMITS.STORY_VIDEO - (todayActivity?.contentUploaded || 0))
        }
      };
    } catch (error) {
      throw this.handleError(error, 'getDailyActivitySummary');
    }
  }

  // ============================================================================
  // PRIVATE HELPER METHODS
  // ============================================================================

  /**
   * Get or create user gamification profile
   */
  private async getUserGamificationProfile(userId: string): Promise<IUserGamification> {
    let userGamification = await UserGamification.findOne({
      userId: new mongoose.Types.ObjectId(userId)
    });

    if (!userGamification) {
      userGamification = new UserGamification({
        userId: new mongoose.Types.ObjectId(userId)
      });
      await userGamification.save();
    }

    return userGamification;
  }

  /**
   * Get today's activity record
   */
  private getTodayActivity(userGamification: IUserGamification) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return userGamification.dailyActivity.find(activity => {
      const activityDate = new Date(activity.date);
      activityDate.setHours(0, 0, 0, 0);
      return activityDate.getTime() === today.getTime();
    });
  }

  /**
   * Mark an activity reward as claimed
   */
  private async markActivityRewardClaimed(
    userId: string, 
    rewardType: 'loginRewardClaimed' | 'bioUpdateRewardClaimed' | 'profileCompletionRewardClaimed'
  ): Promise<void> {
    const userGamification = await this.getUserGamificationProfile(userId);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let todayActivity = this.getTodayActivity(userGamification);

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

    todayActivity[rewardType] = true;
    await userGamification.save();
  }

  /**
   * Increment today's activity counter
   */
  private async incrementTodayActivity(
    userId: string, 
    field: 'contentUploaded' | 'challengesCompleted' | 'swipesPurchased',
    increment: number
  ): Promise<void> {
    const userGamification = await this.getUserGamificationProfile(userId);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let todayActivity = this.getTodayActivity(userGamification);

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

    todayActivity[field] += increment;
    await userGamification.save();
  }

  /**
   * Get daily limit for media type
   */
  private getDailyLimitForMediaType(mediaType: string): number {
    switch (mediaType) {
      case 'photo':
        return ActivityRewardService.DAILY_LIMITS.PHOTO_UPLOAD;
      case 'video':
        return ActivityRewardService.DAILY_LIMITS.VIDEO_UPLOAD;
      case 'story_photo':
        return ActivityRewardService.DAILY_LIMITS.STORY_PHOTO;
      case 'story_video':
        return ActivityRewardService.DAILY_LIMITS.STORY_VIDEO;
      default:
        return 0;
    }
  }

  /**
   * Get daily count for a specific social milestone
   */
  private async getDailySocialMilestoneCount(userId: string, milestone: string): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // This would typically query the PointTransaction model
    // For now, we'll return a simplified count
    const PointTransactionModel = (await import('../../../models/PointTransaction')).default;
    
    const count = await PointTransactionModel.countDocuments({
      userId: new mongoose.Types.ObjectId(userId),
      'metadata.milestoneType': milestone,
      createdAt: {
        $gte: today,
        $lt: tomorrow
      }
    });

    return count;
  }

  /**
   * Get all daily social milestone counts
   */
  private async getAllDailySocialMilestoneCounts(userId: string): Promise<{
    matches: number;
    messagesFirst: number;
    messagesReply: number;
    liked: number;
  }> {
    const [matches, messagesFirst, messagesReply, liked] = await Promise.all([
      this.getDailySocialMilestoneCount(userId, 'match'),
      this.getDailySocialMilestoneCount(userId, 'first_message'),
      this.getDailySocialMilestoneCount(userId, 'reply_message'),
      this.getDailySocialMilestoneCount(userId, 'liked')
    ]);

    return {
      matches,
      messagesFirst,
      messagesReply,
      liked
    };
  }

  /**
   * Health check implementation
   */
  protected async onHealthCheck(): Promise<boolean> {
    try {
      // Test database connectivity
      await UserGamification.findOne().limit(1);
      
      // Test points service dependency
      return await this.pointsService.healthCheck();
    } catch (error) {
      this.log('error', 'Health check failed', error);
      return false;
    }
  }
}