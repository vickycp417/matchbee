import photoAnalyticsService from '../services/photoAnalyticsService';

/**
 * Helper functions to integrate photo analytics with existing services
 */

/**
 * Track photo views when users are shown in recommendations
 */
export async function trackRecommendationPhotoViews(
  viewerId: string,
  recommendedUsers: any[],
  mode: 'ninja' | 'roam' | 'backdoor'
): Promise<void> {
  try {
    for (const user of recommendedUsers) {
      if (user._id && user.profilePictures && user.profilePictures.length > 0) {
        // Track view of main photo (first in array)
        await photoAnalyticsService.trackPhotoView({
          photoOwnerId: user._id.toString(),
          photoUrl: user.profilePictures[0],
          viewerId,
          mode,
          source: 'recommendation'
        });
      }
    }
  } catch (error) {
    console.error('Error tracking recommendation photo views:', error);
  }
}

/**
 * Track photo views when match profiles are shown
 */
export async function trackMatchPhotoViews(
  viewerId: string,
  matchedUsers: any[],
  mode: 'ninja' | 'roam' | 'backdoor'
): Promise<void> {
  try {
    for (const user of matchedUsers) {
      if (user._id && user.profilePictures && user.profilePictures.length > 0) {
        await photoAnalyticsService.trackPhotoView({
          photoOwnerId: user._id.toString(),
          photoUrl: user.profilePictures[0],
          viewerId,
          mode,
          source: 'match'
        });
      }
    }
  } catch (error) {
    console.error('Error tracking match photo views:', error);
  }
}

/**
 * Track photo views in chat contexts
 */
export async function trackChatPhotoViews(
  viewerId: string,
  chatPartnerId: string,
  photoUrl: string,
  mode: 'ninja' | 'roam' | 'backdoor'
): Promise<void> {
  try {
    await photoAnalyticsService.trackPhotoView({
      photoOwnerId: chatPartnerId,
      photoUrl,
      viewerId,
      mode,
      source: 'chat'
    });
  } catch (error) {
    console.error('Error tracking chat photo views:', error);
  }
}

/**
 * Get photo analytics summary for admin dashboard
 */
export async function getPhotoAnalyticsSummary(): Promise<{
  totalViews: number;
  totalCompliments: number;
  totalMatches: number;
  topPerformingPhotos: any[];
}> {
  try {
    const { PhotoView, PhotoCompliment, PhotoStats } = await import('../models/PhotoAnalytics');
    
    const [totalViews, totalCompliments, totalMatches, topPhotos] = await Promise.all([
      PhotoView.countDocuments(),
      PhotoCompliment.countDocuments(),
      PhotoCompliment.countDocuments({ matchCreated: true }),
      PhotoStats.find()
        .sort({ totalViews: -1 })
        .limit(10)
        .populate('userId', 'name')
    ]);

    return {
      totalViews,
      totalCompliments,
      totalMatches,
      topPerformingPhotos: topPhotos
    };
  } catch (error) {
    console.error('Error getting photo analytics summary:', error);
    return {
      totalViews: 0,
      totalCompliments: 0,
      totalMatches: 0,
      topPerformingPhotos: []
    };
  }
}

/**
 * Enhanced user profile with photo analytics
 */
export async function enhanceUserProfileWithAnalytics(
  userId: string,
  userProfile: any
): Promise<any> {
  try {
    if (!userProfile.profilePictures || userProfile.profilePictures.length === 0) {
      return userProfile;
    }

    // Get analytics for user's photos
    const analytics = await photoAnalyticsService.getUserPhotoAnalytics(userId);
    
    // Get main photo recommendation
    const recommendation = await photoAnalyticsService.getMainPhotoRecommendation(userId);

    // Enhance profile with analytics data
    const enhancedProfile = {
      ...userProfile,
      photoAnalytics: {
        totalViews: analytics.reduce((sum, a) => sum + a.totalViews, 0),
        totalCompliments: analytics.reduce((sum, a) => sum + a.complimentsReceived, 0),
        totalMatches: analytics.reduce((sum, a) => sum + a.matchesFromPhoto, 0),
        hasRecommendation: !!recommendation,
        recommendation: recommendation ? {
          photoUrl: recommendation.recommendedPhotoUrl,
          reason: recommendation.reason,
          confidence: recommendation.confidence
        } : null,
        photoStats: analytics.map(a => ({
          photoUrl: a.photoUrl,
          views: a.totalViews,
          compliments: a.complimentsReceived,
          isMainPhoto: a.isMainPhoto
        }))
      }
    };

    return enhancedProfile;
  } catch (error) {
    console.error('Error enhancing user profile with analytics:', error);
    return userProfile;
  }
}

/**
 * Check if user should receive photo recommendation notification
 */
export async function shouldSendPhotoRecommendationNotification(userId: string): Promise<boolean> {
  try {
    const recommendation = await photoAnalyticsService.getMainPhotoRecommendation(userId);
    
    if (!recommendation) {
      return false;
    }

    // Check if recommendation confidence is high enough
    if (recommendation.confidence < 30) {
      return false;
    }

    // Check if user has been notified recently (within 7 days)
    const { PhotoStats } = await import('../models/PhotoAnalytics');
    const recentRecommendation = await PhotoStats.findOne({
      userId,
      recommendedAsMain: true,
      updatedAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
    });

    return !recentRecommendation;
  } catch (error) {
    console.error('Error checking photo recommendation notification:', error);
    return false;
  }
}