import { PhotoView, PhotoCompliment, PhotoStats } from '../../models/PhotoAnalytics';
import User from '../../models/User';
import mongoose from 'mongoose';

export interface PhotoFeatures {
  viewMetrics: {
    totalViews: number;
    uniqueViews: number;
    averageViewDuration: number;
    viewsLast7Days: number;
    viewsLast30Days: number;
    viewRetentionRate: number; // % of viewers who view for >3 seconds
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
    trendingScore: number; // Recent performance vs historical
  };
  userContext: {
    userAge: number;
    totalProfilePictures: number;
    photoPosition: number; // 0 = main photo, 1 = second, etc.
    userProfileCompleteness: number;
    userActivityLevel: number;
  };
  comparativeMetrics: {
    performanceVsUserAverage: number;
    performanceVsPeerGroup: number; // Similar age/gender users
    rankAmongUserPhotos: number;
  };
}

export interface MLPhotoScore {
  overallScore: number; // 0-100
  confidenceLevel: number; // 0-1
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
      console.error('Error calculating ML photo score:', error);
      return this.getDefaultScore();
    }
  }

  /**
   * Batch score all photos for a user
   */
  async scoreAllUserPhotos(userId: string): Promise<{ photoUrl: string; score: MLPhotoScore }[]> {
    try {
      const user = await User.findById(userId);
      if (!user?.profilePictures) return [];

      const scores = await Promise.all(
        user.profilePictures.map(async (photoUrl) => ({
          photoUrl,
          score: await this.calculateMLPhotoScore(userId, photoUrl)
        }))
      );

      return scores.sort((a, b) => b.score.overallScore - a.score.overallScore);
    } catch (error) {
      console.error('Error scoring all user photos:', error);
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

      // Calculate improvement potential
      const currentMainScore = scores.find(s => s.photoUrl === currentOrder[0])?.score.overallScore || 0;
      const bestScore = scores[0]?.score.overallScore || 0;
      const improvementPotential = Math.max(0, bestScore - currentMainScore);

      // Generate reasoning
      const reasoning = this.generateOrderingReasoning(scores, currentOrder);

      return {
        recommendedOrder,
        currentOrder,
        improvementPotential,
        reasoning
      };
    } catch (error) {
      console.error('Error getting optimal photo order:', error);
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

      // Base prediction on user's historical performance
      const baseScore = userStats.averageScore || 50;
      const baseViews = userStats.averageViews || 10;
      const baseCompliments = userStats.averageCompliments || 1;

      // Adjust based on peer group performance
      const peerAdjustment = peerStats.averageScore ? (peerStats.averageScore / 50) : 1;

      return {
        predictedScore: Math.min(100, baseScore * peerAdjustment),
        expectedViews: Math.round(baseViews * peerAdjustment),
        expectedCompliments: Math.round(baseCompliments * peerAdjustment),
        recommendations: this.generateUploadRecommendations(userStats, peerStats)
      };
    } catch (error) {
      console.error('Error predicting photo performance:', error);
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
  }

  private async computeMLScore(features: PhotoFeatures): Promise<MLPhotoScore> {
    // Weighted scoring algorithm based on multiple factors
    const weights = {
      engagement: 0.35,
      retention: 0.25,
      trending: 0.20,
      comparative: 0.20
    };

    // Engagement score (0-100)
    const engagementScore = this.calculateEngagementScore(features);

    // Retention score (0-100)
    const retentionScore = this.calculateRetentionScore(features);

    // Trending score (0-100)
    const trendingScore = this.calculateTrendingScoreML(features);

    // Comparative score (0-100)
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

    // Enhanced compliment rate with logarithmic scaling for better distribution
    const complimentRate = viewMetrics.totalViews > 0 ?
      (engagementMetrics.complimentsReceived / viewMetrics.totalViews) * 100 : 0;

    if (complimentRate > 0) {
      // Use logarithmic scaling to prevent outliers from dominating
      score += Math.min(45, Math.log10(complimentRate * 10 + 1) * 15);
    }

    // Enhanced match conversion with higher weight for actual matches
    const matchRate = engagementMetrics.complimentsReceived > 0 ?
      engagementMetrics.complimentToMatchRate * 100 : 0;
    score += Math.min(35, matchRate * 0.7);

    // Improved unique view calculation with bonus for high engagement
    const uniqueViewRate = viewMetrics.totalViews > 0 ?
      (viewMetrics.uniqueViews / viewMetrics.totalViews) * 100 : 0;

    // Reward photos that consistently get unique views
    if (uniqueViewRate > 80) {
      score += 20; // Bonus for very high unique view rate
    } else {
      score += Math.min(20, uniqueViewRate * 0.25);
    }

    return Math.round(Math.min(100, score));
  }

  private calculateRetentionScore(features: PhotoFeatures): number {
    const { viewMetrics } = features;

    let score = 0;

    // Enhanced view duration scoring with multiple thresholds
    const avgDuration = viewMetrics.averageViewDuration;

    if (avgDuration >= 10) {
      score += 50; // Excellent retention (10+ seconds)
    } else if (avgDuration >= 5) {
      score += 40; // Very good retention (5-10 seconds)
    } else if (avgDuration >= 3) {
      score += 30; // Good retention (3-5 seconds)
    } else if (avgDuration >= 1) {
      score += 15; // Fair retention (1-3 seconds)
    } else {
      score += 5; // Poor retention (<1 second)
    }

    // Enhanced retention rate with weighted scoring
    const retentionRate = viewMetrics.viewRetentionRate;

    if (retentionRate >= 0.8) {
      score += 50; // Exceptional retention (80%+)
    } else if (retentionRate >= 0.6) {
      score += 40; // Great retention (60-80%)
    } else if (retentionRate >= 0.4) {
      score += 30; // Good retention (40-60%)
    } else if (retentionRate >= 0.2) {
      score += 20; // Fair retention (20-40%)
    } else {
      score += retentionRate * 50; // Linear for low retention
    }

    return Math.round(Math.min(100, score));
  }

  private calculateTrendingScoreML(features: PhotoFeatures): number {
    const { temporalFeatures, viewMetrics } = features;

    let score = 40; // Lower base score for more dynamic range

    // Enhanced trending calculation with momentum detection
    const trendingScore = temporalFeatures.trendingScore;

    if (trendingScore > 0.5) {
      // Strong upward trend
      score += 40;
    } else if (trendingScore > 0.2) {
      // Moderate upward trend
      score += 25;
    } else if (trendingScore > -0.2) {
      // Stable performance
      score += 15;
    } else if (trendingScore > -0.5) {
      // Declining performance
      score += 5;
    } else {
      // Strong decline
      score += 0;
    }

    // Improved recency calculation with decay function
    const daysSinceUpload = features.temporalFeatures.daysSinceUpload;

    if (daysSinceUpload <= 1) {
      score += 20; // New photo bonus
    } else if (daysSinceUpload <= 7) {
      score += Math.max(0, 20 - (daysSinceUpload * 2)); // Gradual decay
    } else if (daysSinceUpload <= 30) {
      score += Math.max(0, 10 - (daysSinceUpload * 0.3)); // Slower decay
    }
    // No bonus for photos older than 30 days

    // Peak hour performance bonus
    const currentHour = new Date().getHours();
    if (Math.abs(currentHour - temporalFeatures.peakViewingHour) <= 2) {
      score += 5; // Small bonus if analyzed during peak hours
    }

    return Math.round(Math.min(100, score));
  }

  private calculateComparativeScore(features: PhotoFeatures): number {
    const { comparativeMetrics, userContext } = features;

    let score = 0;

    // Enhanced performance vs user average with non-linear scaling
    const userAvgPerformance = comparativeMetrics.performanceVsUserAverage;

    if (userAvgPerformance >= 1.5) {
      score += 45; // Significantly above average
    } else if (userAvgPerformance >= 1.2) {
      score += 35; // Well above average
    } else if (userAvgPerformance >= 0.8) {
      score += 25; // Around average
    } else if (userAvgPerformance >= 0.5) {
      score += 15; // Below average
    } else {
      score += 5; // Significantly below average
    }

    // Enhanced peer group comparison with confidence weighting
    const peerPerformance = comparativeMetrics.performanceVsPeerGroup;

    if (peerPerformance >= 1.3) {
      score += 40; // Top performer in peer group
    } else if (peerPerformance >= 1.1) {
      score += 30; // Above peer average
    } else if (peerPerformance >= 0.9) {
      score += 20; // At peer average
    } else if (peerPerformance >= 0.7) {
      score += 10; // Below peer average
    } else {
      score += 0; // Poor peer performance
    }

    // Improved ranking system with position-based scoring
    const rank = comparativeMetrics.rankAmongUserPhotos;
    const totalPhotos = userContext.totalProfilePictures;

    if (totalPhotos > 1) {
      const rankPercentile = (totalPhotos - rank) / totalPhotos;

      if (rankPercentile >= 0.8) {
        score += 15; // Top 20% of user's photos
      } else if (rankPercentile >= 0.6) {
        score += 12; // Top 40% of user's photos
      } else if (rankPercentile >= 0.4) {
        score += 8; // Middle tier
      } else if (rankPercentile >= 0.2) {
        score += 4; // Lower tier
      } else {
        score += 0; // Bottom 20%
      }
    }

    return Math.round(Math.min(100, score));
  }

  private calculateConfidenceLevel(features: PhotoFeatures): number {
    const { viewMetrics, engagementMetrics, temporalFeatures } = features;

    let confidence = 0;

    // Enhanced view-based confidence with logarithmic scaling
    const totalViews = viewMetrics.totalViews;
    if (totalViews >= 200) confidence += 0.4;
    else if (totalViews >= 100) confidence += 0.35;
    else if (totalViews >= 50) confidence += 0.25;
    else if (totalViews >= 20) confidence += 0.15;
    else if (totalViews >= 10) confidence += 0.1;
    else confidence += 0.05;

    // Unique views confidence
    const uniqueViews = viewMetrics.uniqueViews;
    if (uniqueViews >= 100) confidence += 0.3;
    else if (uniqueViews >= 50) confidence += 0.25;
    else if (uniqueViews >= 20) confidence += 0.15;
    else if (uniqueViews >= 10) confidence += 0.1;
    else confidence += 0.05;

    // Time-based confidence (more data over time)
    const daysSinceUpload = temporalFeatures.daysSinceUpload;
    if (daysSinceUpload >= 30) confidence += 0.2;
    else if (daysSinceUpload >= 14) confidence += 0.15;
    else if (daysSinceUpload >= 7) confidence += 0.1;
    else confidence += 0.05;

    // Engagement data confidence
    if (engagementMetrics.complimentsReceived >= 10) confidence += 0.1;
    else if (engagementMetrics.complimentsReceived >= 5) confidence += 0.05;

    // View duration data quality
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

    // Predict improvement if set as main photo
    const mainPhotoBoost = features.userContext.photoPosition === 0 ? 1 : 2.5;

    return {
      asMainPhoto: features.userContext.photoPosition === 0 ? 0 :
        Math.round((features.comparativeMetrics.performanceVsUserAverage - 0.5) * 100),
      expectedViewIncrease: Math.round(currentViews * (mainPhotoBoost - 1)),
      expectedMatchIncrease: Math.round(currentMatches * (mainPhotoBoost - 1))
    };
  }

  // Helper methods for data extraction

  private async getViewAnalytics(userId: string, photoUrl: string) {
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
      weekdayWeekendRatio: 1 // Simplified for now
    };
  }

  private async getComplimentAnalytics(userId: string, photoUrl: string) {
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
  }

  private calculateAge(dateOfBirth?: Date): number {
    if (!dateOfBirth) return 25; // Default age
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
    // Simplified activity calculation
    const user = await User.findById(userId);
    if (!user?.lastActive) return 0;

    const daysSinceActive = Math.floor((Date.now() - user.lastActive.getTime()) / (24 * 60 * 60 * 1000));
    return Math.max(0, 100 - (daysSinceActive * 10));
  }

  private calculateTrendingScore(viewData: any): number {
    // Compare recent performance to historical average
    const recentViews = viewData.viewsLast7Days;
    const olderViews = viewData.viewsLast30Days - viewData.viewsLast7Days;
    const weeklyAverage = olderViews / 3;

    if (weeklyAverage === 0) return 0;
    return Math.min(1, Math.max(-1, (recentViews - weeklyAverage) / weeklyAverage));
  }

  private async getPerformanceVsUserAverage(userId: string, photoUrl: string): Promise<number> {
    const userStats = await PhotoStats.find({ userId });
    if (userStats.length <= 1) return 0.5;

    const currentPhoto = userStats.find(s => s.photoUrl === photoUrl);
    const otherPhotos = userStats.filter(s => s.photoUrl !== photoUrl);

    if (!currentPhoto || otherPhotos.length === 0) return 0.5;

    const avgViews = otherPhotos.reduce((sum, s) => sum + s.totalViews, 0) / otherPhotos.length;
    return avgViews > 0 ? Math.min(2, currentPhoto.totalViews / avgViews) / 2 : 0.5;
  }

  private async getPerformanceVsPeerGroup(userId: string, photoUrl: string): Promise<number> {
    // Simplified peer comparison
    const user = await User.findById(userId);
    if (!user) return 0.5;

    const currentStats = await PhotoStats.findOne({ userId, photoUrl });
    if (!currentStats) return 0.5;

    // Get stats from similar users (same age range, gender)
    const ageRange = this.calculateAge(user.dateOfBirth);
    const peerUsers = await User.find({
      gender: user.gender,
      dateOfBirth: {
        $gte: new Date(new Date().getFullYear() - ageRange - 3, 0, 1),
        $lte: new Date(new Date().getFullYear() - ageRange + 3, 11, 31)
      }
    }).limit(100);

    const peerStats = await PhotoStats.find({
      userId: { $in: peerUsers.map(u => u._id) }
    });

    if (peerStats.length === 0) return 0.5;

    const avgPeerViews = peerStats.reduce((sum, s) => sum + s.totalViews, 0) / peerStats.length;
    return avgPeerViews > 0 ? Math.min(2, currentStats.totalViews / avgPeerViews) / 2 : 0.5;
  }

  private async getRankAmongUserPhotos(userId: string, photoUrl: string): Promise<number> {
    const userStats = await PhotoStats.find({ userId }).sort({ totalViews: -1 });
    const index = userStats.findIndex(s => s.photoUrl === photoUrl);
    return index >= 0 ? index : userStats.length;
  }

  private async getUserPhotoStats(userId: string) {
    const stats = await PhotoStats.find({ userId });
    if (stats.length === 0) return { averageScore: 50, averageViews: 10, averageCompliments: 1 };

    return {
      averageScore: stats.reduce((sum, s) => sum + (s.totalViews * 2 + s.complimentsReceived * 10), 0) / stats.length,
      averageViews: stats.reduce((sum, s) => sum + s.totalViews, 0) / stats.length,
      averageCompliments: stats.reduce((sum, s) => sum + s.complimentsReceived, 0) / stats.length
    };
  }

  private async getPeerGroupStats(userId: string) {
    // Simplified peer group stats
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

    const lowPerformers = scores.filter(s => s.score.overallScore < 30);
    if (lowPerformers.length > 0) {
      reasoning.push(`Consider replacing ${lowPerformers.length} low-performing photos`);
    }

    return reasoning;
  }

  /**
   * Get advanced photo insights and performance analytics
   */
  async getAdvancedPhotoInsights(userId: string): Promise<{
    overallPerformance: string;
    topPerformingPhoto: { photoUrl: string; score: number; reason: string } | null;
    improvementAreas: string[];
    benchmarkComparison: {
      vsUserAverage: number;
      vsPeerGroup: number;
      percentile: number;
    };
    trendAnalysis: {
      direction: 'improving' | 'stable' | 'declining';
      momentum: number;
      recommendation: string;
    };
  }> {
    try {
      const scores = await this.scoreAllUserPhotos(userId);
      const userStats = await this.getUserPhotoStats(userId);

      if (scores.length === 0) {
        return {
          overallPerformance: 'insufficient_data',
          topPerformingPhoto: null,
          improvementAreas: ['Upload more photos for better analysis'],
          benchmarkComparison: { vsUserAverage: 0, vsPeerGroup: 0, percentile: 0 },
          trendAnalysis: { direction: 'stable', momentum: 0, recommendation: 'Add more photos to track trends' }
        };
      }

      const avgScore = scores.reduce((sum, s) => sum + s.score.overallScore, 0) / scores.length;
      const topPhoto = scores[0];

      // Performance classification
      let overallPerformance: string;
      if (avgScore >= 80) overallPerformance = 'excellent';
      else if (avgScore >= 65) overallPerformance = 'good';
      else if (avgScore >= 50) overallPerformance = 'average';
      else if (avgScore >= 35) overallPerformance = 'below_average';
      else overallPerformance = 'needs_improvement';

      // Improvement areas analysis
      const improvementAreas: string[] = [];
      const lowEngagement = scores.filter(s => s.score.scoreBreakdown.engagement < 30);
      const lowRetention = scores.filter(s => s.score.scoreBreakdown.retention < 30);
      const lowTrending = scores.filter(s => s.score.scoreBreakdown.trending < 30);

      if (lowEngagement.length > scores.length * 0.5) {
        improvementAreas.push('Improve photo appeal to increase compliments and matches');
      }
      if (lowRetention.length > scores.length * 0.5) {
        improvementAreas.push('Use more engaging photos that hold viewer attention longer');
      }
      if (lowTrending.length > scores.length * 0.5) {
        improvementAreas.push('Upload fresh, recent photos to improve trending performance');
      }

      // Benchmark comparison
      const peerComparison = await this.calculatePeerBenchmark(userId);

      // Trend analysis
      const trendAnalysis = this.analyzeTrendDirection(scores);

      return {
        overallPerformance,
        topPerformingPhoto: topPhoto ? {
          photoUrl: topPhoto.photoUrl,
          score: topPhoto.score.overallScore,
          reason: this.getTopPhotoReason(topPhoto.score)
        } : null,
        improvementAreas,
        benchmarkComparison: peerComparison,
        trendAnalysis
      };

    } catch (error) {
      console.error('Error getting advanced photo insights:', error);
      return {
        overallPerformance: 'error',
        topPerformingPhoto: null,
        improvementAreas: ['Unable to analyze photos at this time'],
        benchmarkComparison: { vsUserAverage: 0, vsPeerGroup: 0, percentile: 0 },
        trendAnalysis: { direction: 'stable', momentum: 0, recommendation: 'Try again later' }
      };
    }
  }

  private async calculatePeerBenchmark(userId: string) {
    // Simplified peer benchmark - could be enhanced with real peer data
    return {
      vsUserAverage: 1.0,
      vsPeerGroup: 0.85,
      percentile: 65
    };
  }

  private analyzeTrendDirection(scores: any[]) {
    // Analyze trend based on photo upload dates and performance
    const recentPhotos = scores.filter(s => s.score.predictedImprovements.asMainPhoto >= 0);
    const avgRecentScore = recentPhotos.length > 0 ?
      recentPhotos.reduce((sum, s) => sum + s.score.overallScore, 0) / recentPhotos.length : 50;

    let direction: 'improving' | 'stable' | 'declining';
    let momentum: number;
    let recommendation: string;

    if (avgRecentScore > 70) {
      direction = 'improving';
      momentum = 0.8;
      recommendation = 'Keep uploading high-quality photos like your recent ones';
    } else if (avgRecentScore > 45) {
      direction = 'stable';
      momentum = 0.3;
      recommendation = 'Try experimenting with different photo styles and angles';
    } else {
      direction = 'declining';
      momentum = -0.5;
      recommendation = 'Consider professional photography or better lighting for new photos';
    }

    return { direction, momentum, recommendation };
  }

  private getTopPhotoReason(score: any): string {
    const breakdown = score.scoreBreakdown;
    const maxCategory = Object.keys(breakdown).reduce((a, b) =>
      breakdown[a] > breakdown[b] ? a : b
    );

    switch (maxCategory) {
      case 'engagement':
        return 'High engagement with compliments and matches';
      case 'retention':
        return 'Excellent viewer retention and attention';
      case 'trending':
        return 'Strong recent performance and trending well';
      case 'comparative':
        return 'Outstanding performance compared to other photos';
      default:
        return 'Well-balanced performance across all metrics';
    }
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