import { BaseGamificationService, InjectService } from '../core/baseService';
import { 
  IContentRewardService, 
  ContentType, 
  ContentMetadata, 
  ContentReward, 
  UploadLimits, 
  QualityAnalysis,
  ContentStreak
} from './interfaces';
import { IPointsService } from '../core/interfaces';
import UserGamification, { IUserGamification } from '../../../models/UserGamification';
import mongoose from 'mongoose';

/**
 * Content Reward Service
 * Manages rewards for photo/video uploads with daily limits and quality bonuses
 */
export class ContentRewardService extends BaseGamificationService implements IContentRewardService {
  @InjectService('PointsService')
  private pointsService!: IPointsService;

  // Daily upload limits
  private static readonly DAILY_LIMITS = {
    photos: 5,
    videos: 3,
    stories: 10
  };

  // Base point rewards
  private static readonly BASE_REWARDS = {
    photo: { first: 30, additional: 15 },
    video: { first: 40, additional: 20 },
    story_photo: { first: 25, additional: 12 },
    story_video: { first: 35, additional: 18 }
  };

  // Quality bonus thresholds
  private static readonly QUALITY_BONUSES = {
    excellent: 25,  // 90+ quality score
    good: 15,       // 75+ quality score
    decent: 10      // 60+ quality score
  };

  constructor() {
    super('ContentRewardService');
  }

  /**
   * Award points for content upload with daily limits and quality bonuses
   */
  async awardUploadReward(
    userId: string, 
    contentType: ContentType, 
    metadata: ContentMetadata
  ): Promise<ContentReward> {
    this.ensureInitialized();
    this.validateRequired({ userId, contentType, metadata }, ['userId', 'contentType', 'metadata']);

    try {
      // Check daily upload limits
      const limits = await this.checkDailyUploadLimits(userId);
      const categoryLimits = this.getCategoryLimits(contentType, limits);
      
      if (categoryLimits.remaining <= 0) {
        throw new Error(`Daily upload limit reached for ${contentType}`);
      }

      // Calculate base points
      const basePoints = this.calculateBasePoints(contentType, metadata.isFirstOfDay || false);
      
      // Calculate quality bonus
      let qualityBonus = 0;
      if (metadata.contentId) {
        try {
          const qualityAnalysis = await this.analyzeContentQuality(
            `uploads/${metadata.contentId}`, 
            contentType
          );
          qualityBonus = qualityAnalysis.bonusAmount;
        } catch (error) {
          this.log('warn', 'Failed to analyze content quality, skipping quality bonus', error);
        }
      }

      // Calculate daily bonus (first upload of the day gets bonus)
      const dailyBonus = metadata.isFirstOfDay ? 10 : 0;

      // Calculate first upload bonus
      const firstUploadBonus = metadata.dailyUploadCount === 1 ? 5 : 0;

      const totalPoints = basePoints + qualityBonus + dailyBonus + firstUploadBonus;

      // Award points through points service
      await this.pointsService.awardPoints(
        userId, 
        totalPoints, 
        `Content upload: ${contentType}`,
        {
          contentId: metadata.contentId,
          contentType,
          basePoints,
          qualityBonus,
          dailyBonus,
          firstUploadBonus,
          mode: metadata.mode
        }
      );

      // Update content streak
      await this.updateContentStreak(userId, contentType);

      // Update daily activity tracking
      await this.updateDailyUploadCount(userId, contentType);

      const reward: ContentReward = {
        userId,
        contentId: metadata.contentId || `content_${Date.now()}`,
        contentType,
        basePoints,
        qualityBonus,
        dailyBonus,
        firstUploadBonus,
        totalPoints,
        reason: `Upload reward for ${contentType}`,
        metadata
      };

      this.log('info', `Awarded ${totalPoints} points for ${contentType} upload`, { userId, contentId: metadata.contentId });
      
      return reward;
    } catch (error) {
      throw this.handleError(error, 'awardUploadReward');
    }
  }

  /**
   * Check daily upload limits for user
   */
  async checkDailyUploadLimits(userId: string): Promise<UploadLimits> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Get today's activity or create new one
      let todayActivity = userGamification.dailyActivity.find(
        activity => activity.date.toDateString() === today.toDateString()
      );

      if (!todayActivity) {
        todayActivity = {
          date: today,
          pointsEarned: 0,
          challengesCompleted: 0,
          quizCompleted: false,
          contentUploaded: 0,
          swipesPurchased: 0,
          uploads: {
            photos: 0,
            videos: 0,
            stories: 0
          }
        } as any;
      }

      const uploads = { photos: 0, videos: 0, stories: 0 };
      const nextResetTime = new Date(today);
      nextResetTime.setDate(nextResetTime.getDate() + 1);

      return {
        photos: {
          uploaded: uploads.photos || 0,
          limit: ContentRewardService.DAILY_LIMITS.photos,
          remaining: Math.max(0, ContentRewardService.DAILY_LIMITS.photos - (uploads.photos || 0)),
          nextResetTime
        },
        videos: {
          uploaded: uploads.videos || 0,
          limit: ContentRewardService.DAILY_LIMITS.videos,
          remaining: Math.max(0, ContentRewardService.DAILY_LIMITS.videos - (uploads.videos || 0)),
          nextResetTime
        },
        stories: {
          uploaded: uploads.stories || 0,
          limit: ContentRewardService.DAILY_LIMITS.stories,
          remaining: Math.max(0, ContentRewardService.DAILY_LIMITS.stories - (uploads.stories || 0)),
          nextResetTime
        }
      };
    } catch (error) {
      throw this.handleError(error, 'checkDailyUploadLimits');
    }
  }

  /**
   * Analyze content quality (placeholder implementation)
   * In production, this would integrate with AI services for quality analysis
   */
  async analyzeContentQuality(contentUrl: string, contentType: ContentType): Promise<QualityAnalysis> {
    this.ensureInitialized();
    this.validateRequired({ contentUrl, contentType }, ['contentUrl', 'contentType']);

    try {
      // Placeholder implementation - in production this would use AI services
      // For now, we'll simulate quality analysis based on content type and random factors
      
      const baseQuality = Math.floor(Math.random() * 40) + 60; // 60-100 range
      const factors = {
        lighting: Math.floor(Math.random() * 30) + 70,
        clarity: Math.floor(Math.random() * 30) + 70,
        composition: Math.floor(Math.random() * 30) + 70,
        authenticity: Math.floor(Math.random() * 20) + 80
      };

      const qualityScore = Math.floor(
        (factors.lighting + factors.clarity + factors.composition + factors.authenticity) / 4
      );

      let bonusAmount = 0;
      let bonusEligible = false;

      if (qualityScore >= 90) {
        bonusAmount = ContentRewardService.QUALITY_BONUSES.excellent;
        bonusEligible = true;
      } else if (qualityScore >= 75) {
        bonusAmount = ContentRewardService.QUALITY_BONUSES.good;
        bonusEligible = true;
      } else if (qualityScore >= 60) {
        bonusAmount = ContentRewardService.QUALITY_BONUSES.decent;
        bonusEligible = true;
      }

      const feedback: string[] = [];
      if (factors.lighting < 70) feedback.push('Consider better lighting');
      if (factors.clarity < 70) feedback.push('Image could be clearer');
      if (factors.composition < 70) feedback.push('Try different composition');

      return {
        contentId: contentUrl.split('/').pop() || '',
        qualityScore,
        factors,
        bonusEligible,
        bonusAmount,
        feedback: feedback.length > 0 ? feedback : undefined
      };
    } catch (error) {
      throw this.handleError(error, 'analyzeContentQuality');
    }
  }

  /**
   * Update content upload streak
   */
  async updateContentStreak(userId: string, contentType: ContentType): Promise<ContentStreak> {
    this.ensureInitialized();
    this.validateRequired({ userId, contentType }, ['userId', 'contentType']);

    try {
      const userGamification = await this.getUserGamificationProfile(userId);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const contentStreak = userGamification.streaks.content;
      const lastUpload = new Date(contentStreak.lastActivity);
      lastUpload.setHours(0, 0, 0, 0);

      const daysDiff = Math.floor((today.getTime() - lastUpload.getTime()) / (1000 * 60 * 60 * 24));

      let newStreak = contentStreak.current;
      let bonusMultiplier = 1;

      if (daysDiff === 0) {
        // Same day upload - no streak change
        newStreak = contentStreak.current;
      } else if (daysDiff === 1) {
        // Consecutive day - increment streak
        newStreak = contentStreak.current + 1;
        
        // Calculate bonus multiplier based on streak
        if (newStreak >= 30) bonusMultiplier = 2.0;
        else if (newStreak >= 14) bonusMultiplier = 1.5;
        else if (newStreak >= 7) bonusMultiplier = 1.3;
        else if (newStreak >= 3) bonusMultiplier = 1.1;
      } else {
        // Streak broken - reset to 1
        newStreak = 1;
      }

      // Update streak data
      userGamification.streaks.content = {
        current: newStreak,
        longest: Math.max(contentStreak.longest, newStreak),
        lastActivity: new Date(),
        multiplier: bonusMultiplier,
        nextMilestone: this.getNextStreakMilestone(newStreak)
      };

      await userGamification.save();

      // Award streak bonus if applicable
      if (bonusMultiplier > 1 && daysDiff === 1) {
        const streakBonus = Math.floor(10 * bonusMultiplier);
        await this.pointsService.awardPoints(
          userId,
          streakBonus,
          `Content upload streak bonus (${newStreak} days)`,
          { streakDays: newStreak, multiplier: bonusMultiplier }
        );
      }

      return {
        userId,
        currentStreak: newStreak,
        longestStreak: userGamification.streaks.content.longest,
        lastUploadDate: new Date(),
        streakType: 'daily_upload',
        bonusMultiplier,
        nextMilestone: this.getNextStreakMilestone(newStreak)
      };
    } catch (error) {
      throw this.handleError(error, 'updateContentStreak');
    }
  }

  /**
   * Get user gamification profile or create if doesn't exist
   */
  private async getUserGamificationProfile(userId: string): Promise<IUserGamification> {
    let userGamification = await UserGamification.findOne({ userId: new mongoose.Types.ObjectId(userId) });
    
    if (!userGamification) {
      userGamification = new UserGamification({
        userId: new mongoose.Types.ObjectId(userId),
        points: { current: 0, lifetime: 0, spent: 0, lastEarned: new Date() },
        swipes: { freeRemaining: 30, purchasedRemaining: 0, lastReset: new Date(), totalPurchased: 0 },
        streaks: {
          login: { current: 0, longest: 0, lastActivity: new Date(), multiplier: 1, nextMilestone: 3 },
          challenges: { current: 0, longest: 0, lastActivity: new Date(), multiplier: 1, nextMilestone: 3 },
          quiz: { current: 0, longest: 0, lastActivity: new Date(), multiplier: 1, nextMilestone: 3 },
          content: { current: 0, longest: 0, lastActivity: new Date(), multiplier: 1, nextMilestone: 3 }
        },
        dailyActivity: [],
        preferences: {
          challengeDifficulty: 'adaptive',
          notificationsEnabled: true,
          preferredModes: []
        }
      });
      await userGamification.save();
    }
    
    return userGamification;
  }

  /**
   * Calculate base points for content type
   */
  private calculateBasePoints(contentType: ContentType, isFirstOfDay: boolean): number {
    const rewards = ContentRewardService.BASE_REWARDS[contentType];
    return isFirstOfDay ? rewards.first : rewards.additional;
  }

  /**
   * Get category limits based on content type
   */
  private getCategoryLimits(contentType: ContentType, limits: UploadLimits) {
    if (contentType === 'photo') return limits.photos;
    if (contentType === 'video') return limits.videos;
    return limits.stories; // story_photo and story_video use stories limit
  }

  /**
   * Update daily upload count
   */
  private async updateDailyUploadCount(userId: string, contentType: ContentType): Promise<void> {
    const userGamification = await this.getUserGamificationProfile(userId);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let todayActivity = userGamification.dailyActivity.find(
      activity => activity.date.toDateString() === today.toDateString()
    );

    if (!todayActivity) {
      const newActivity = {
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
      userGamification.dailyActivity.push(newActivity);
      todayActivity = newActivity;
    }

    // Increment content uploaded counter
    todayActivity.contentUploaded++;
    await userGamification.save();
  }

  /**
   * Award engagement reward for content interactions
   */
  async awardEngagementReward(
    userId: string, 
    contentId: string, 
    engagementType: 'view' | 'like' | 'share' | 'comment', 
    count: number
  ): Promise<any> {
    this.ensureInitialized();
    this.validateRequired({ userId, contentId, engagementType, count }, ['userId', 'contentId', 'engagementType', 'count']);

    try {
      // Basic engagement reward logic
      const basePoints = {
        view: 1,
        like: 2,
        share: 5,
        comment: 3
      };

      const pointsAwarded = (basePoints[engagementType] || 0) * count;

      return {
        pointsAwarded,
        engagementType,
        count,
        contentId
      };

    } catch (error) {
      throw this.handleError(error, 'awardEngagementReward');
    }
  }

  /**
   * Get next streak milestone
   */
  private getNextStreakMilestone(currentStreak: number): number {
    const milestones = [3, 7, 14, 30, 60, 90];
    return milestones.find(milestone => milestone > currentStreak) || currentStreak + 30;
  }
}