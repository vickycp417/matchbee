import { BaseGamificationService } from '../core/baseService';
import { ContentRewardService } from '../content/contentRewardService';
import { ChallengeProgressService } from '../challenges/challengeProgressService';
import { NotificationIntegrationService } from './notificationIntegrationService';

/**
 * Content Integration Service
 * Handles integration between gamification system and existing content upload/management systems
 */
export class ContentIntegrationService extends BaseGamificationService {
  private contentRewardService: ContentRewardService;
  private challengeProgressService: ChallengeProgressService;
  private notificationService: NotificationIntegrationService;

  constructor() {
    super('ContentIntegrationService');
    this.contentRewardService = new ContentRewardService();
    this.challengeProgressService = new ChallengeProgressService();
    this.notificationService = new NotificationIntegrationService();
  }

  protected async onInitialize(): Promise<void> {
    await Promise.all([
      this.contentRewardService.initialize(),
      this.challengeProgressService.initialize(),
      this.notificationService.initialize()
    ]);
  }

  /**
   * Handle profile picture upload with gamification integration
   */
  async handleProfilePictureUpload(
    userId: string, 
    imageUrl: string, 
    isFirstUpload: boolean = false
  ): Promise<{
    pointsAwarded: number;
    challengeProgress: any[];
    notifications: string[];
    qualityAnalysis?: any;
  }> {
    try {
      this.log('info', `Processing profile picture upload for user: ${userId}`);

      const notifications: string[] = [];
      let totalPointsAwarded = 0;

      // Award content upload points
      const uploadReward = await this.contentRewardService.awardUploadReward(
        userId,
        'photo',
        {
          contentType: 'photo',
          url: imageUrl,
          mode: 'universal',
          isProfilePicture: true,
          isFirstUpload
        }
      );

      if (uploadReward.totalPoints > 0) {
        totalPointsAwarded += uploadReward.totalPoints;
        notifications.push(`Earned ${uploadReward.totalPoints} points for uploading a profile picture!`);

        // Send notification
        await this.notificationService.sendPointsEarnedNotification(
          userId,
          uploadReward.totalPoints,
          'photo_upload',
          { contentType: 'profile_picture' }
        );
      }

      // Update challenge progress
      const challengeUpdates = await this.challengeProgressService.updateProgress(
        userId,
        'content_upload',
        'universal',
        { contentType: 'photo', isProfilePicture: true }
      );

      // Award challenge completion bonuses
      for (const update of challengeUpdates) {
        if (update.completed && update.reward > 0) {
          totalPointsAwarded += update.reward;
          notifications.push(`🏆 Challenge completed: ${update.reward} points!`);
          
          await this.notificationService.sendChallengeCompletedNotification(
            userId,
            update.challengeTitle,
            update.reward,
            update.challengeType
          );
        }
      }

      return {
        pointsAwarded: totalPointsAwarded,
        challengeProgress: challengeUpdates,
        notifications,
        qualityAnalysis: uploadReward.qualityAnalysis
      };

    } catch (error) {
      this.log('error', `Error handling profile picture upload: ${error}`);
      throw error;
    }
  }

  /**
   * Handle story content upload with gamification integration
   */
  async handleStoryUpload(
    userId: string, 
    contentType: 'story_photo' | 'story_video',
    contentUrl: string,
    mode?: string
  ): Promise<{
    pointsAwarded: number;
    challengeProgress: any[];
    notifications: string[];
  }> {
    try {
      this.log('info', `Processing story upload for user: ${userId} (${contentType})`);

      const notifications: string[] = [];
      let totalPointsAwarded = 0;

      // Award story upload points
      const uploadReward = await this.contentRewardService.awardUploadReward(
        userId,
        contentType,
        {
          contentType,
          url: contentUrl,
          mode: mode || 'universal',
          isStory: true
        }
      );

      if (uploadReward.totalPoints > 0) {
        totalPointsAwarded += uploadReward.totalPoints;
        notifications.push(`Earned ${uploadReward.totalPoints} points for sharing a story!`);

        await this.notificationService.sendPointsEarnedNotification(
          userId,
          uploadReward.totalPoints,
          'story_upload',
          { contentType, mode }
        );
      }

      // Update challenge progress
      const challengeUpdates = await this.challengeProgressService.updateProgress(
        userId,
        'story_upload',
        mode || 'universal',
        { contentType }
      );

      // Award challenge completion bonuses
      for (const update of challengeUpdates) {
        if (update.completed && update.reward > 0) {
          totalPointsAwarded += update.reward;
          notifications.push(`🏆 Challenge completed: ${update.reward} points!`);
          
          await this.notificationService.sendChallengeCompletedNotification(
            userId,
            update.challengeTitle,
            update.reward,
            update.challengeType
          );
        }
      }

      return {
        pointsAwarded: totalPointsAwarded,
        challengeProgress: challengeUpdates,
        notifications
      };

    } catch (error) {
      this.log('error', `Error handling story upload: ${error}`);
      throw error;
    }
  }

  /**
   * Handle content engagement (likes, views, etc.)
   */
  async handleContentEngagement(
    userId: string, 
    contentId: string,
    engagementType: 'view' | 'like' | 'share' | 'comment',
    engagementCount: number
  ): Promise<{
    pointsAwarded: number;
    notifications: string[];
  }> {
    try {
      this.log('info', `Processing content engagement for user: ${userId} (${engagementType}: ${engagementCount})`);

      const notifications: string[] = [];
      let totalPointsAwarded = 0;

      // Award engagement points
      const engagementReward = await this.contentRewardService.awardEngagementReward(
        userId,
        contentId,
        engagementType,
        engagementCount
      );

      if (engagementReward.pointsAwarded > 0) {
        totalPointsAwarded += engagementReward.pointsAwarded;
        notifications.push(`Earned ${engagementReward.pointsAwarded} points for content engagement!`);

        await this.notificationService.sendPointsEarnedNotification(
          userId,
          engagementReward.pointsAwarded,
          'content_engagement',
          { engagementType, engagementCount }
        );
      }

      return {
        pointsAwarded: totalPointsAwarded,
        notifications
      };

    } catch (error) {
      this.log('error', `Error handling content engagement: ${error}`);
      throw error;
    }
  }

  /**
   * Handle content quality analysis and bonus awards
   */
  async handleContentQualityAnalysis(
    userId: string, 
    contentUrl: string,
    contentType: 'photo' | 'video'
  ): Promise<{
    qualityScore: number;
    bonusPoints: number;
    qualityFactors: string[];
    notifications: string[];
  }> {
    try {
      this.log('info', `Analyzing content quality for user: ${userId}`);

      const qualityAnalysis = await this.contentRewardService.analyzeContentQuality(
        contentUrl,
        contentType
      );

      const notifications: string[] = [];
      let bonusPoints = 0;

      // Award quality bonuses based on analysis
      if (qualityAnalysis.qualityScore >= 0.8) {
        bonusPoints = 25; // High quality bonus
        notifications.push('🌟 High quality content bonus: 25 points!');
      } else if (qualityAnalysis.qualityScore >= 0.6) {
        bonusPoints = 15; // Good quality bonus
        notifications.push('✨ Good quality content bonus: 15 points!');
      }

      if (bonusPoints > 0) {
        await this.notificationService.sendPointsEarnedNotification(
          userId,
          bonusPoints,
          'quality_bonus',
          { qualityScore: qualityAnalysis.qualityScore, contentType }
        );
      }

      return {
        qualityScore: qualityAnalysis.qualityScore,
        bonusPoints,
        qualityFactors: Object.keys(qualityAnalysis.factors),
        notifications
      };

    } catch (error) {
      this.log('error', `Error analyzing content quality: ${error}`);
      return {
        qualityScore: 0.5,
        bonusPoints: 0,
        qualityFactors: [],
        notifications: []
      };
    }
  }

  /**
   * Handle content trending/featuring
   */
  async handleContentFeatured(
    userId: string, 
    contentId: string,
    featureType: 'featured' | 'trending' | 'spotlight'
  ): Promise<{
    pointsAwarded: number;
    notifications: string[];
  }> {
    try {
      this.log('info', `Processing content featuring for user: ${userId} (${featureType})`);

      const notifications: string[] = [];
      let pointsAwarded = 0;

      // Award feature bonuses
      switch (featureType) {
        case 'featured':
          pointsAwarded = 100;
          notifications.push('🎉 Your content was featured! Earned 100 points!');
          break;
        case 'trending':
          pointsAwarded = 200;
          notifications.push('🔥 Your content is trending! Earned 200 points!');
          break;
        case 'spotlight':
          pointsAwarded = 150;
          notifications.push('⭐ Your content is in the spotlight! Earned 150 points!');
          break;
      }

      if (pointsAwarded > 0) {
        await this.notificationService.sendPointsEarnedNotification(
          userId,
          pointsAwarded,
          `content_${featureType}`,
          { contentId, featureType }
        );
      }

      return {
        pointsAwarded,
        notifications
      };

    } catch (error) {
      this.log('error', `Error handling content featuring: ${error}`);
      throw error;
    }
  }

  /**
   * Get user's content upload statistics for gamification
   */
  async getUserContentStats(userId: string): Promise<{
    totalUploads: number;
    todayUploads: number;
    weeklyUploads: number;
    qualityScore: number;
    engagementScore: number;
    featuredCount: number;
  }> {
    try {
      // This would integrate with existing content management system
      // For now, return mock data structure
      return {
        totalUploads: 0,
        todayUploads: 0,
        weeklyUploads: 0,
        qualityScore: 0.5,
        engagementScore: 0.5,
        featuredCount: 0
      };
    } catch (error) {
      this.log('error', `Error getting user content stats: ${error}`);
      throw error;
    }
  }

  /**
   * Handle content deletion (reverse points if needed)
   */
  async handleContentDeletion(
    userId: string, 
    contentId: string,
    contentType: 'photo' | 'video' | 'story_photo' | 'story_video'
  ): Promise<{
    pointsDeducted: number;
    notifications: string[];
  }> {
    try {
      this.log('info', `Processing content deletion for user: ${userId}`);

      // For now, we don't deduct points for content deletion
      // This could be implemented based on business rules
      return {
        pointsDeducted: 0,
        notifications: []
      };

    } catch (error) {
      this.log('error', `Error handling content deletion: ${error}`);
      throw error;
    }
  }
}

// Export singleton instance
export const contentIntegrationService = new ContentIntegrationService();