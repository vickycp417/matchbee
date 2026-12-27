import mongoose from 'mongoose';

/**
 * Photo Scoring ML Service
 * Analyzes photos using ML models to generate quality scores
 * Moved from monolith src/services/ai/photoScoringML.ts
 */

export interface PhotoFeatures {
  viewMetrics: {
    totalViews: number;
    uniqueViews: number;
    averageViewDuration: number;
    viewsLast7Days: number;
    viewsLast30Days: number;
    viewRetentionRate: number;
  };
  engagementMetrics: {
    complimentsReceived: number;
    complimentAcceptanceRate: number;
    matchesFromPhoto: number;
    complimentToMatchRate: number;
  };
  temporalFeatures: {
    daysSinceUpload: number;
    peakViewingHour: number;
    weekdayVsWeekendViews: number;
    trendingScore: number;
  };
  userContext: {
    userAge: number;
    totalProfilePictures: number;
    photoPosition: number;
    userProfileCompleteness: number;
    userActivityLevel: number;
  };
  comparativeMetrics: {
    performanceVsUserAverage: number;
    performanceVsPeerGroup: number;
    rankAmongUserPhotos: number;
  };
}

export interface MLPhotoScore {
  overallScore: number;
  confidenceLevel: number;
  scoreBreakdown: {
    engagement: number;
    retention: number;
    trending: number;
    comparative: number;
  };
  recommendations: string[];
  predictedImprovements: {
    asMainPhoto: number;
    expectedViewIncrease: number;
    expectedMatchIncrease: number;
  };
}

class PhotoScoringMLService {
  /**
   * Calculate ML-based photo score
   */
  async calculateMLPhotoScore(userId: string, photoUrl: string): Promise<MLPhotoScore> {
    try {
      const features = await this.extractPhotoFeatures(userId, photoUrl);
      const score = await this.computeMLScore(features);
      return score;
    } catch (error) {
      console.error('[PhotoScoringML] Error calculating ML photo score:', error);
      return this.getDefaultScore();
    }
  }

  /**
   * Batch score all photos for a user
   */
  async scoreAllUserPhotos(userId: string): Promise<{ photoUrl: string; score: MLPhotoScore }[]> {
    try {
      // Import User model dynamically to avoid circular dependencies
      const User = require('../../models/User').default || require('../../models/User');
      const user = await User.findById(userId);
      if (!user?.profilePictures) return [];

      const scores = await Promise.all(
        user.profilePictures.map(async (photoUrl: string) => ({
          photoUrl,
          score: await this.calculateMLPhotoScore(userId, photoUrl)
        }))
      );

      return scores.sort((a, b) => b.score.overallScore - a.score.overallScore);
    } catch (error) {
      console.error('[PhotoScoringML] Error scoring all user photos:', error);
      return [];
    }
  }

  /**
   * Get optimal photo order recommendation
   */
  async getOptimalPhotoOrder(userId: string): Promise<{
    recommendedOrder: string[];
    currentOrder: string[];
    improvementPotential: number;
    reasoning: string[];
  }> {
    try {
      const scores = await this.scoreAllUserPhotos(userId);
      const User = require('../../models/User').default || require('../../models/User');
      const user = await User.findById(userId);

      if (!user?.profilePictures || scores.length === 0) {
        return {
          recommendedOrder: [],
          currentOrder: [],
          improvementPotential: 0,
          reasoning: []
        };
      }

      const currentOrder = user.profilePictures;
      const recommendedOrder = scores.map(s => s.photoUrl);

      const currentMainScore = scores.find(s => s.photoUrl === currentOrder[0])?.score.overallScore || 0;
      const bestScore = scores[0]?.score.overallScore || 0;
      const improvementPotential = Math.max(0, bestScore - currentMainScore);

      const reasoning = this.generateOrderingReasoning(scores, currentOrder);

      return {
        recommendedOrder,
        currentOrder,
        improvementPotential,
        reasoning
      };
    } catch (error) {
      console.error('[PhotoScoringML] Error getting optimal photo order:', error);
      return {
        recommendedOrder: [],
        currentOrder: [],
        improvementPotential: 0,
        reasoning: []
      };
    }
  }

  /**
   * Predict photo performance for new uploads
   */
  async predictPhotoPerformance(userId: string, photoMetadata?: any): Promise<{
    predictedScore: number;
    expectedViews: number;
    expectedCompliments: number;
    recommendations: string[];
  }> {
    try {
      const userStats = await this.getUserPhotoStats(userId);
      const peerStats = await this.getPeerGroupStats(userId);

      const baseScore = userStats.averageScore || 50;
      const baseViews = userStats.averageViews || 10;
      const baseCompliments = userStats.averageCompliments || 1;

      const peerAdjustment = peerStats.averageScore ? (peerStats.averageScore / 50) : 1;

      return {
        predictedScore: Math.min(100, baseScore * peerAdjustment),
        expectedViews: Math.round(baseViews * peerAdjustment),
        expectedCompliments: Math.round(baseCompliments * peerAdjustment),
        recommendations: this.generateUploadRecommendations(userStats, peerStats)
      };
    } catch (error) {
      console.error('[PhotoScoringML] Error predicting photo performance:', error);
      return {
        predictedScore: 50,
        expectedViews: 10,
        expectedCompliments: 1,
        recommendations: ['Upload high-quality photos for better performance']
      };
    }
  }

  // Private methods

  private async extractPhotoFeatures(userId: string, photoUrl: string): Promise<PhotoFeatures> {
    try {
      // Import models dynamically
      const PhotoStats = require('../../models/PhotoAnalytics').PhotoStats;
      const PhotoView = require('../../models/PhotoAnalytics').PhotoView;
      const PhotoCompliment = require('../../models/PhotoAnalytics').PhotoCompliment;
      const User = require('../../models/User').default || require('../../models/User');

      const [photoStats, user, viewData, complimentData] = await Promise.all([
        PhotoStats.findOne({ userId, photoUrl }),
        User.findById(userId),
        this.getViewAnalytics(userId, photoUrl),
        this.getComplimentAnalytics(userId, photoUrl)
      ]);

      const now = new Date();
      const daysSinceUpload = photoStats ?
        Math.floor((now.getTime() - photoStats.createdAt.getTime()) / (24 * 60 * 60 * 1000)) : 0;

      return {
        viewMetrics: {
          totalViews: photoStats?.totalViews || 0,
          uniqueViews: photoStats?.uniqueViews || 0,
          averageViewDuration: photoStats?.averageViewDuration || 0,
          viewsLast7Days: viewData.viewsLast7Days,
          viewsLast30Days: viewData.viewsLast30Days,
          viewRetentionRate: viewData.retentionRate
        },
        engagementMetrics: {
          complimentsReceived: photoStats?.complimentsReceived || 0,
          complimentAcceptanceRate: complimentData.acceptanceRate,
          matchesFromPhoto: photoStats?.matchesFromPhoto || 0,
          complimentToMatchRate: complimentData.matchRate
        },
        temporalFeatures: {
          daysSinceUpload,
          peakViewingHour: viewData.peakHour,
          weekdayVsWeekendViews: viewData.weekdayWeekendRatio,
          trendingScore: this.calculateTrendingScore(viewData)
        },
        userContext: {
          userAge: this.calculateAge(user?.dateOfBirth),
          totalProfilePictures: user?.profilePictures?.length || 0,
          photoPosition: user?.profilePictures?.indexOf(photoUrl) || 0,
          userProfileCompleteness: this.calculateProfileCompleteness(user),
          userActivityLevel: await this.calculateUserActivity(userId)
        },
        comparativeMetrics: {
          performanceVsUserAverage: await this.getPerformanceVsUserAverage(userId, photoUrl),
          performanceVsPeerGroup: await this.getPerformanceVsPeerGroup(userId, photoUrl),
          rankAmongUserPhotos: await this.getRankAmongUserPhotos(userId, photoUrl)
        }
      };
    } catch (error) {
      console.error('[PhotoScoringML] Error extracting photo features:', error);
      throw error;
    }
  }

  private async computeMLScore(features: PhotoFeatures): Promise<MLPhotoScore> {
    const weights = {
      engagement: 0.35,
      retention: 0.25,
      trending: 0.20,
      comparative: 0.20
    };

    const engagementScore = this.calculateEngagementScore(features);
    const retentionScore = this.calculateRetentionScore(features);
    const trendingScore = this.calculateTrendingScoreML(features);
    const comparativeScore = this.calculateComparativeScore(features);

    const overallScore = Math.round(
      engagementScore * weights.engagement +
      retentionScore * weights.retention +
      trendingScore * weights.trending +
      comparativeScore * weights.comparative
    );

    const confidenceLevel = this.calculateConfidenceLevel(features);
    const recommendations = this.generateRecommendations(features, overallScore);
    const predictedImprovements = this.calculatePredictedImprovements(features);

    return {
      overallScore: Math.min(100, Math.max(0, overallScore)),
      confidenceLevel,
      scoreBreakdown: {
        engagement: engagementScore,
        retention: retentionScore,
        trending: trendingScore,
        comparative: comparativeScore
      },
      recommendations,
      predictedImprovements
    };
  }

  private calculateEngagementScore(features: PhotoFeatures): number {
    const { engagementMetrics, viewMetrics } = features;
    let score = 0;

    const complimentRate = viewMetrics.totalViews > 0 ?
      (engagementMetrics.complimentsReceived / viewMetrics.totalViews) * 100 : 0;

    if (complimentRate > 0) {
      score += Math.min(45, Math.log10(complimentRate * 10 + 1) * 15);
    }

    const matchRate = engagementMetrics.complimentsReceived > 0 ?
      engagementMetrics.complimentToMatchRate * 100 : 0;
    score += Math.min(35, matchRate * 0.7);

    const uniqueViewRate = viewMetrics.totalViews > 0 ?
      (viewMetrics.uniqueViews / viewMetrics.totalViews) * 100 : 0;

    if (uniqueViewRate > 80) {
      score += 20;
    } else {
      score += Math.min(20, uniqueViewRate * 0.25);
    }

    return Math.round(Math.min(100, score));
  }

  private calculateRetentionScore(features: PhotoFeatures): number {
    const { viewMetrics } = features;
    let score = 0;

    const avgDuration = viewMetrics.averageViewDuration;

    if (avgDuration >= 10) {
      score += 50;
    } else if (avgDuration >= 5) {
      score += 40;
    } else if (avgDuration >= 3) {
      score += 30;
    } else if (avgDuration >= 1) {
      score += 15;
    } else {
      score += 5;
    }

    const retentionRate = viewMetrics.viewRetentionRate;

    if (retentionRate >= 0.8) {
      score += 50;
    } else if (retentionRate >= 0.6) {
      score += 40;
    } else if (retentionRate >= 0.4) {
      score += 30;
    } else if (retentionRate >= 0.2) {
      score += 20;
    } else {
      score += retentionRate * 50;
    }

    return Math.round(Math.min(100, score));
  }

  private calculateTrendingScoreML(features: PhotoFeatures): number {
    const { temporalFeatures, viewMetrics } = features;
    let score = 40;

    const trendingScore = temporalFeatures.trendingScore;

    if (trendingScore > 0.5) {
      score += 40;
    } else if (trendingScore > 0.2) {
      score += 25;
    } else if (trendingScore > -0.2) {
      score += 15;
    } else if (trendingScore > -0.5) {
      score += 5;
    } else {
      score += 0;
    }

    const daysSinceUpload = features.temporalFeatures.daysSinceUpload;

    if (daysSinceUpload <= 1) {
      score += 20;
    } else if (daysSinceUpload <= 7) {
      score += Math.max(0, 20 - (daysSinceUpload * 2));
    } else if (daysSinceUpload <= 30) {
      score += Math.max(0, 10 - (daysSinceUpload * 0.3));
    }

    const currentHour = new Date().getHours();
    if (Math.abs(currentHour - temporalFeatures.peakViewingHour) <= 2) {
      score += 5;
    }

    return Math.round(Math.min(100, score));
  }

  private calculateComparativeScore(features: PhotoFeatures): number {
    const { comparativeMetrics, userContext } = features;
    let score = 0;

    const userAvgPerformance = comparativeMetrics.performanceVsUserAverage;

    if (userAvgPerformance >= 1.5) {
      score += 45;
    } else if (userAvgPerformance >= 1.2) {
      score += 35;
    } else if (userAvgPerformance >= 0.8) {
      score += 25;
    } else if (userAvgPerformance >= 0.5) {
      score += 15;
    } else {
      score += 5;
    }

    const peerPerformance = comparativeMetrics.performanceVsPeerGroup;

    if (peerPerformance >= 1.3) {
      score += 40;
    } else if (peerPerformance >= 1.1) {
      score += 30;
    } else if (peerPerformance >= 0.9) {
      score += 20;
    } else if (peerPerformance >= 0.7) {
      score += 10;
    } else {
      score += 0;
    }

    const rank = comparativeMetrics.rankAmongUserPhotos;
    const totalPhotos = userContext.totalProfilePictures;

    if (totalPhotos > 1) {
      const rankPercentile = (totalPhotos - rank) / totalPhotos;

      if (rankPercentile >= 0.8) {
        score += 15;
      } else if (rankPercentile >= 0.6) {
        score += 12;
      } else if (rankPercentile >= 0.4) {
        score += 8;
      } else if (rankPercentile >= 0.2) {
        score += 4;
      } else {
        score += 0;
      }
    }

    return Math.round(Math.min(100, score));
  }

  private calculateConfidenceLevel(features: PhotoFeatures): number {
    const { viewMetrics, engagementMetrics, temporalFeatures } = features;
    let confidence = 0;

    const totalViews = viewMetrics.totalViews;
    if (totalViews >= 200) confidence += 0.4;
    else if (totalViews >= 100) confidence += 0.35;
    else if (totalViews >= 50) confidence += 0.25;
    else if (totalViews >= 20) confidence += 0.15;
    else if (totalViews >= 10) confidence += 0.1;
    else confidence += 0.05;

    const uniqueViews = viewMetrics.uniqueViews;
    if (uniqueViews >= 100) confidence += 0.3;
    else if (uniqueViews >= 50) confidence += 0.25;
    else if (uniqueViews >= 20) confidence += 0.15;
    else if (uniqueViews >= 10) confidence += 0.1;
    else confidence += 0.05;

    const daysSinceUpload = temporalFeatures.daysSinceUpload;
    if (daysSinceUpload >= 30) confidence += 0.2;
    else if (daysSinceUpload >= 14) confidence += 0.15;
    else if (daysSinceUpload >= 7) confidence += 0.1;
    else confidence += 0.05;

    if (engagementMetrics.complimentsReceived >= 10) confidence += 0.1;
    else if (engagementMetrics.complimentsReceived >= 5) confidence += 0.05;

    if (viewMetrics.averageViewDuration > 0) confidence += 0.05;

    return Math.min(1, confidence);
  }

  private generateRecommendations(features: PhotoFeatures, overallScore: number): string[] {
    const recommendations: string[] = [];

    if (overallScore < 30) {
      recommendations.push('Consider replacing this photo with a higher quality image');
    }

    if (features.viewMetrics.averageViewDuration < 2) {
      recommendations.push('Photo may not be engaging enough - try a more expressive or clear image');
    }

    if (features.engagementMetrics.complimentsReceived === 0 && features.viewMetrics.totalViews > 20) {
      recommendations.push('This photo receives views but no compliments - consider a more appealing angle');
    }

    if (features.userContext.photoPosition === 0 && overallScore < 60) {
      recommendations.push('Consider moving a higher-performing photo to your main position');
    }

    if (features.comparativeMetrics.performanceVsPeerGroup < 0.5) {
      recommendations.push('Photo underperforms compared to similar users - consider professional photography');
    }

    return recommendations.length > 0 ? recommendations : ['Photo is performing well!'];
  }

  private calculatePredictedImprovements(features: PhotoFeatures): {
    asMainPhoto: number;
    expectedViewIncrease: number;
    expectedMatchIncrease: number;
  } {
    const currentViews = features.viewMetrics.viewsLast30Days;
    const currentMatches = features.engagementMetrics.matchesFromPhoto;
    const mainPhotoBoost = features.userContext.photoPosition === 0 ? 1 : 2.5;

    return {
      asMainPhoto: features.userContext.photoPosition === 0 ? 0 :
        Math.round((features.comparativeMetrics.performanceVsUserAverage - 0.5) * 100),
      expectedViewIncrease: Math.round(currentViews * (mainPhotoBoost - 1)),
      expectedMatchIncrease: Math.round(currentMatches * (mainPhotoBoost - 1))
    };
  }

  private async getViewAnalytics(userId: string, photoUrl: string) {
    try {
      const PhotoView = require('../../models/PhotoAnalytics').PhotoView;
      const now = new Date();
      const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      const [viewsLast7Days, viewsLast30Days, longViews, hourlyViews] = await Promise.all([
        PhotoView.countDocuments({ photoOwnerId: userId, photoUrl, viewedAt: { $gte: last7Days } }),
        PhotoView.countDocuments({ photoOwnerId: userId, photoUrl, viewedAt: { $gte: last30Days } }),
        PhotoView.countDocuments({
          photoOwnerId: userId,
          photoUrl,
          viewDuration: { $gte: 3 }
        }),
        PhotoView.aggregate([
          { $match: { photoOwnerId: new mongoose.Types.ObjectId(userId), photoUrl } },
          { $group: { _id: { $hour: '$viewedAt' }, count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 1 }
        ])
      ]);

      const totalViews = await PhotoView.countDocuments({ photoOwnerId: userId, photoUrl });
      const retentionRate = totalViews > 0 ? longViews / totalViews : 0;
      const peakHour = hourlyViews[0]?._id || 12;

      return {
        viewsLast7Days,
        viewsLast30Days,
        retentionRate,
        peakHour,
        weekdayWeekendRatio: 1
      };
    } catch (error) {
      console.error('[PhotoScoringML] Error getting view analytics:', error);
      return {
        viewsLast7Days: 0,
        viewsLast30Days: 0,
        retentionRate: 0,
        peakHour: 12,
        weekdayWeekendRatio: 1
      };
    }
  }

  private async getComplimentAnalytics(userId: string, photoUrl: string) {
    try {
      const PhotoCompliment = require('../../models/PhotoAnalytics').PhotoCompliment;
      const [total, accepted] = await Promise.all([
        PhotoCompliment.countDocuments({ photoOwnerId: userId, photoUrl }),
        PhotoCompliment.countDocuments({ photoOwnerId: userId, photoUrl, status: 'accepted' })
      ]);

      const matches = await PhotoCompliment.countDocuments({
        photoOwnerId: userId,
        photoUrl,
        matchCreated: true
      });

      return {
        acceptanceRate: total > 0 ? accepted / total : 0,
        matchRate: accepted > 0 ? matches / accepted : 0
      };
    } catch (error) {
      console.error('[PhotoScoringML] Error getting compliment analytics:', error);
      return {
        acceptanceRate: 0,
        matchRate: 0
      };
    }
  }

  private calculateAge(dateOfBirth?: Date): number {
    if (!dateOfBirth) return 25;
    const now = new Date();
    return Math.floor((now.getTime() - dateOfBirth.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  }

  private calculateProfileCompleteness(user: any): number {
    if (!user) return 0;

    let score = 0;
    const fields = ['name', 'bio', 'interests', 'profilePictures', 'job', 'education'];

    fields.forEach(field => {
      if (user[field] && (Array.isArray(user[field]) ? user[field].length > 0 : user[field].length > 0)) {
        score += 1;
      }
    });

    return (score / fields.length) * 100;
  }

  private async calculateUserActivity(userId: string): Promise<number> {
    try {
      const User = require('../../models/User').default || require('../../models/User');
      const user = await User.findById(userId);
      if (!user?.lastActive) return 0;

      const daysSinceActive = Math.floor((Date.now() - user.lastActive.getTime()) / (24 * 60 * 60 * 1000));
      return Math.max(0, 100 - (daysSinceActive * 10));
    } catch (error) {
      console.error('[PhotoScoringML] Error calculating user activity:', error);
      return 0;
    }
  }

  private calculateTrendingScore(viewData: any): number {
    const recentViews = viewData.viewsLast7Days;
    const olderViews = viewData.viewsLast30Days - viewData.viewsLast7Days;
    const weeklyAverage = olderViews / 3;

    if (weeklyAverage === 0) return 0;
    return Math.min(1, Math.max(-1, (recentViews - weeklyAverage) / weeklyAverage));
  }

  private async getPerformanceVsUserAverage(userId: string, photoUrl: string): Promise<number> {
    try {
      const PhotoStats = require('../../models/PhotoAnalytics').PhotoStats;
      const userStats = await PhotoStats.find({ userId });
      if (userStats.length <= 1) return 0.5;

      const currentPhoto = userStats.find((s: any) => s.photoUrl === photoUrl);
      const otherPhotos = userStats.filter((s: any) => s.photoUrl !== photoUrl);

      if (!currentPhoto || otherPhotos.length === 0) return 0.5;

      const avgViews = otherPhotos.reduce((sum: number, s: any) => sum + s.totalViews, 0) / otherPhotos.length;
      return avgViews > 0 ? Math.min(2, currentPhoto.totalViews / avgViews) / 2 : 0.5;
    } catch (error) {
      console.error('[PhotoScoringML] Error getting performance vs user average:', error);
      return 0.5;
    }
  }

  private async getPerformanceVsPeerGroup(userId: string, photoUrl: string): Promise<number> {
    try {
      const PhotoStats = require('../../models/PhotoAnalytics').PhotoStats;
      const User = require('../../models/User').default || require('../../models/User');
      
      const user = await User.findById(userId);
      if (!user) return 0.5;

      const currentStats = await PhotoStats.findOne({ userId, photoUrl });
      if (!currentStats) return 0.5;

      const ageRange = this.calculateAge(user.dateOfBirth);
      const peerUsers = await User.find({
        gender: user.gender,
        dateOfBirth: {
          $gte: new Date(new Date().getFullYear() - ageRange - 3, 0, 1),
          $lte: new Date(new Date().getFullYear() - ageRange + 3, 11, 31)
        }
      }).limit(100);

      const peerStats = await PhotoStats.find({
        userId: { $in: peerUsers.map((u: any) => u._id) }
      });

      if (peerStats.length === 0) return 0.5;

      const avgPeerViews = peerStats.reduce((sum: number, s: any) => sum + s.totalViews, 0) / peerStats.length;
      return avgPeerViews > 0 ? Math.min(2, currentStats.totalViews / avgPeerViews) / 2 : 0.5;
    } catch (error) {
      console.error('[PhotoScoringML] Error getting performance vs peer group:', error);
      return 0.5;
    }
  }

  private async getRankAmongUserPhotos(userId: string, photoUrl: string): Promise<number> {
    try {
      const PhotoStats = require('../../models/PhotoAnalytics').PhotoStats;
      const userStats = await PhotoStats.find({ userId }).sort({ totalViews: -1 });
      const index = userStats.findIndex((s: any) => s.photoUrl === photoUrl);
      return index >= 0 ? index : userStats.length;
    } catch (error) {
      console.error('[PhotoScoringML] Error getting rank among user photos:', error);
      return 0;
    }
  }

  private async getUserPhotoStats(userId: string) {
    try {
      const PhotoStats = require('../../models/PhotoAnalytics').PhotoStats;
      const stats = await PhotoStats.find({ userId });
      if (stats.length === 0) return { averageScore: 50, averageViews: 10, averageCompliments: 1 };

      return {
        averageScore: stats.reduce((sum: number, s: any) => sum + (s.totalViews * 2 + s.complimentsReceived * 10), 0) / stats.length,
        averageViews: stats.reduce((sum: number, s: any) => sum + s.totalViews, 0) / stats.length,
        averageCompliments: stats.reduce((sum: number, s: any) => sum + s.complimentsReceived, 0) / stats.length
      };
    } catch (error) {
      console.error('[PhotoScoringML] Error getting user photo stats:', error);
      return { averageScore: 50, averageViews: 10, averageCompliments: 1 };
    }
  }

  private async getPeerGroupStats(userId: string) {
    return { averageScore: 50 };
  }

  private generateUploadRecommendations(userStats: any, peerStats: any): string[] {
    const recommendations = [
      'Use natural lighting for better photo quality',
      'Include a genuine smile to increase engagement',
      'Ensure your face is clearly visible',
      'Avoid group photos as your main picture'
    ];

    if (userStats.averageScore < 40) {
      recommendations.unshift('Consider professional photography for better results');
    }

    return recommendations;
  }

  private generateOrderingReasoning(scores: any[], currentOrder: string[]): string[] {
    const reasoning: string[] = [];

    if (scores.length === 0) return reasoning;

    const bestPhoto = scores[0];
    const currentMain = currentOrder[0];

    if (bestPhoto.photoUrl !== currentMain) {
      reasoning.push(`Your best performing photo has ${bestPhoto.score.overallScore} score vs current main photo`);
      reasoning.push(`Moving it to main position could increase views by ${bestPhoto.score.predictedImprovements.expectedViewIncrease}%`);
    }

    const lowPerformers = scores.filter((s: any) => s.score.overallScore < 30);
    if (lowPerformers.length > 0) {
      reasoning.push(`Consider replacing ${lowPerformers.length} low-performing photos`);
    }

    return reasoning;
  }

  private getDefaultScore(): MLPhotoScore {
    return {
      overallScore: 50,
      confidenceLevel: 0.1,
      scoreBreakdown: {
        engagement: 50,
        retention: 50,
        trending: 50,
        comparative: 50
      },
      recommendations: ['Not enough data for accurate scoring'],
      predictedImprovements: {
        asMainPhoto: 0,
        expectedViewIncrease: 0,
        expectedMatchIncrease: 0
      }
    };
  }
}

export default new PhotoScoringMLService();
