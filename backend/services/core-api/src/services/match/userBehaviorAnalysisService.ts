/**
 * User Behavior Analysis Service
 * Analyzes user's swipe history and preferences to provide intelligent profile ranking
 * for the discovery feature
 */

import Match from '../../models/Match';
import User from '../../models/User';
import Logger from '../../utils/logger';
import mongoose from 'mongoose';

const logger = new Logger('UserBehaviorAnalysisService');

interface PreferencePattern {
  ageRange: {
    min: number;
    max: number;
    preference: number; // 0-1 score
  };
  distanceRange: {
    max: number;
    preference: number; // 0-1 score
  };
  interests: {
    liked: string[];
    disliked: string[];
    frequency: { [interest: string]: number };
  };
  engagementScore: number; // 0-1, how active is user
}

interface UserBehaviorContext {
  totalSwipes: number;
  likeRate: number; // % of swipes that are likes
  dislikeRate: number;
  averageSwipeInterval: number; // ms between swipes
  favoriteInterests: string[];
  avoidedInterests: string[];
  preferredAgeRange: { min: number; max: number };
  preferredDistance: number;
  engagementScore: number; // 0-1, how active is user
}

interface ProfileRankingScore {
  profileId: string;
  baseScore: number;
  ageAlignmentScore: number;
  interestAlignmentScore: number;
  distanceScore: number;
  engagementLikelihoodScore: number;
  totalScore: number;
}

class UserBehaviorAnalysisService {
  /**
   * Analyze user's swipe history to extract preference patterns
   */
  async analyzeUserBehavior(userId: string): Promise<UserBehaviorContext | null> {
    try {
      const userObjectId = new mongoose.Types.ObjectId(userId);

      // Get all swipes for this user
      const swipes = await Match.find({ userId: userObjectId })
        .populate('targetUserId', 'age interests location')
        .lean();

      if (swipes.length === 0) {
        logger.info(`[UserBehavior] User ${userId} has no swipe history, using defaults`);
        return null;
      }

      // Analyze swipe patterns
      const likes = swipes.filter((s: any) => s.swipeType === 'like');
      const dislikes = swipes.filter((s: any) => s.swipeType === 'pass');

      const likeRate = swipes.length > 0 ? likes.length / swipes.length : 0;
      const dislikeRate = 1 - likeRate;

      // Extract age preferences from likes
      const likedUsers = likes
        .filter((s: any) => s.targetUserId && s.targetUserId.age)
        .map((s: any) => s.targetUserId.age);

      const dislikedUsers = dislikes
        .filter((s: any) => s.targetUserId && s.targetUserId.age)
        .map((s: any) => s.targetUserId.age);

      const preferredAgeRange = this.extractAgeRange(likedUsers, dislikedUsers);

      // Extract interest preferences
      const likedInterests = this.extractInterests(
        likes.filter((s: any) => s.targetUserId && s.targetUserId.interests)
      );
      const dislikedInterests = this.extractInterests(
        dislikes.filter((s: any) => s.targetUserId && s.targetUserId.interests)
      );

      // Extract distance preferences
      const userProfile: any = await User.findById(userObjectId).select('location').lean();
      let userLat = 40.7128,
        userLng = -74.006;

      if (userProfile?.location) {
        const coords = (userProfile.location as any)?.coordinates || (userProfile as any)?.coordinates;
        if (coords && Array.isArray(coords) && coords.length === 2) {
          userLng = coords[0];
          userLat = coords[1];
        }
      }

      const likedDistances = this.extractDistances(
        likes.filter((s: any) => s.targetUserId?.location?.coordinates),
        userLat,
        userLng
      );
      const preferredDistance = likedDistances.length > 0
        ? Math.max(...likedDistances) * 1.2 // Allow 20% more than max liked
        : 50; // Default 50km

      // Calculate engagement score
      const engagementScore = Math.min(1, swipes.length / 100); // Normalize to 0-1 by 100 swipes

      const context: UserBehaviorContext = {
        totalSwipes: swipes.length,
        likeRate,
        dislikeRate,
        averageSwipeInterval: this.calculateAverageInterval(swipes),
        favoriteInterests: likedInterests.slice(0, 10), // Top 10
        avoidedInterests: dislikedInterests.slice(0, 10),
        preferredAgeRange,
        preferredDistance,
        engagementScore,
      };

      logger.info(`[UserBehavior] Analyzed user ${userId}:`, {
        totalSwipes: context.totalSwipes,
        likeRate: context.likeRate,
        ageRange: context.preferredAgeRange,
        distance: context.preferredDistance,
        topInterests: context.favoriteInterests.slice(0, 3),
      });

      return context;
    } catch (error) {
      logger.error(`[UserBehavior] Error analyzing user behavior:`, error as Error);
      return null;
    }
  }

  /**
   * Rank discovery profiles based on user behavior analysis
   */
  async rankProfilesForUser(
    userId: string,
    profiles: any[],
    userBehavior?: UserBehaviorContext | null
  ): Promise<any[]> {
    try {
      // If no profiles or behavior data, return as-is
      if (profiles.length === 0 || !userBehavior) {
        return profiles;
      }

      // Score each profile
      const rankedProfiles = await Promise.all(
        profiles.map(async (profile) => {
          const score = await this.scoreProfile(profile, userBehavior, userId);
          return {
            ...profile,
            _userBehaviorScore: score.totalScore,
            _scoreBreakdown: {
              age: score.ageAlignmentScore,
              interests: score.interestAlignmentScore,
              distance: score.distanceScore,
              engagement: score.engagementLikelihoodScore,
            },
          };
        })
      );

      // Sort by behavior score (descending)
      rankedProfiles.sort((a, b) => b._userBehaviorScore - a._userBehaviorScore);

      // Move already-swiped-on profiles to the bottom
      const userObjectId = new mongoose.Types.ObjectId(userId);
      const swipedUserIds = await Match.find({ userId: userObjectId }).distinct('targetUserId');
      const swipedSet = new Set(swipedUserIds.map((id: any) => id.toString()));

      const newProfiles = rankedProfiles.filter(
        (p) => !swipedSet.has(p.userId.toString ? p.userId.toString() : p.userId)
      );
      const alreadySwiped = rankedProfiles.filter(
        (p) => swipedSet.has(p.userId.toString ? p.userId.toString() : p.userId)
      );

      logger.debug(`[UserBehavior] Ranked ${newProfiles.length} new profiles for user ${userId}`);

      return [...newProfiles, ...alreadySwiped];
    } catch (error) {
      logger.error(`[UserBehavior] Error ranking profiles:`, error as Error);
      return profiles; // Return unranked if error
    }
  }

  /**
   * Score a single profile based on user behavior
   */
  private async scoreProfile(
    profile: any,
    behavior: UserBehaviorContext,
    userId: string
  ): Promise<ProfileRankingScore> {
    const profileAge = profile.age || 0;
    const profileInterests = profile.interests || [];

    // Age alignment score (0-1)
    const ageAlignmentScore = this.calculateAgeAlignmentScore(
      profileAge,
      behavior.preferredAgeRange
    );

    // Interest alignment score (0-1)
    const interestAlignmentScore = this.calculateInterestAlignmentScore(
      profileInterests,
      behavior.favoriteInterests,
      behavior.avoidedInterests
    );

    // Distance score (0-1)
    const distanceScore = this.calculateDistanceScore(profile, userId, behavior.preferredDistance);

    // Engagement likelihood (0-1) - based on their activity and mutual interest indicators
    const engagementLikelihoodScore = this.calculateEngagementLikelihoodScore(
      profileInterests,
      behavior
    );

    // Calculate weighted total
    const baseScore = profile.score || 50; // Use AI score if available
    const totalScore =
      baseScore * 0.3 + // 30% AI score
      ageAlignmentScore * 25 + // 25 points for age alignment
      interestAlignmentScore * 25 + // 25 points for interest alignment
      distanceScore * 10 + // 10 points for distance
      engagementLikelihoodScore * 10; // 10 points for engagement likelihood

    return {
      profileId: profile.userId || profile._id,
      baseScore,
      ageAlignmentScore,
      interestAlignmentScore,
      distanceScore,
      engagementLikelihoodScore,
      totalScore,
    };
  }

  /**
   * Calculate age alignment (penalize profiles outside preferred range)
   */
  private calculateAgeAlignmentScore(profileAge: number, preferredRange: any): number {
    if (profileAge < preferredRange.min) {
      // Too young - heavily penalize
      return Math.max(0, 1 - (preferredRange.min - profileAge) / 10);
    }
    if (profileAge > preferredRange.max) {
      // Too old - moderate penalize
      return Math.max(0, 1 - (profileAge - preferredRange.max) / 15);
    }
    // In range
    return 1.0;
  }

  /**
   * Calculate interest alignment based on favorite/avoided interests
   */
  private calculateInterestAlignmentScore(
    profileInterests: string[],
    favoriteInterests: string[],
    avoidedInterests: string[]
  ): number {
    if (profileInterests.length === 0) {
      return 0.5; // Neutral if no interests listed
    }

    const profileSet = new Set(profileInterests.map((i) => i.toLowerCase()));
    const favoriteSet = new Set(favoriteInterests.map((i) => i.toLowerCase()));
    const avoidedSet = new Set(avoidedInterests.map((i) => i.toLowerCase()));

    // Count matching interests
    let matchCount = 0;
    let avoidCount = 0;

    profileSet.forEach((interest) => {
      if (favoriteSet.has(interest)) matchCount++;
      if (avoidedSet.has(interest)) avoidCount++;
    });

    // Score: +0.1 per matching interest, -0.2 per avoided interest
    const score = (matchCount * 0.1 - avoidCount * 0.2) / profileInterests.length;
    return Math.min(1.0, Math.max(0, 0.5 + score)); // Clamp to 0-1, base 0.5
  }

  /**
   * Calculate distance penalty
   */
  private calculateDistanceScore(profile: any, userId: string, preferredMaxDistance: number): number {
    // This would need profile coordinates to calculate actual distance
    // For now, assume distance is acceptable
    return 1.0; // TODO: Implement actual distance calculation if coordinates available
  }

  /**
   * Calculate likelihood of engagement based on interests and behavior
   */
  private calculateEngagementLikelihoodScore(profileInterests: string[], behavior: UserBehaviorContext): number {
    if (profileInterests.length === 0) {
      return 0.5;
    }

    // Count intersection with favorite interests
    const profileSet = new Set(profileInterests.map((i) => i.toLowerCase()));
    const favoriteSet = new Set(behavior.favoriteInterests.map((i) => i.toLowerCase()));

    let matches = 0;
    profileSet.forEach((interest) => {
      if (favoriteSet.has(interest)) matches++;
    });

    // More matches = higher engagement likelihood
    const intersectionScore = matches / Math.max(profileSet.size, favoriteSet.size);

    // Factor in user's engagement level (active users are more likely to engage)
    // engagementScore is normalized based on swipe count (0-1 scale)
    const engagementFactor = Math.min(1, behavior.totalSwipes / 100);

    return (intersectionScore * 0.7 + engagementFactor * 0.3);
  }

  /**
   * Extract most common interests from users
   */
  private extractInterests(swipes: any[]): string[] {
    const interestFreq: { [key: string]: number } = {};

    swipes.forEach((swipe: any) => {
      if (swipe.targetUserId?.interests && Array.isArray(swipe.targetUserId.interests)) {
        swipe.targetUserId.interests.forEach((interest: string) => {
          const key = interest.toLowerCase();
          interestFreq[key] = (interestFreq[key] || 0) + 1;
        });
      }
    });

    // Return sorted by frequency
    return Object.entries(interestFreq)
      .sort(([, a], [, b]) => b - a)
      .map(([interest]) => interest);
  }

  /**
   * Extract age range from liked/disliked users
   */
  private extractAgeRange(likedAges: number[], dislikedAges: number[]): { min: number; max: number } {
    if (likedAges.length === 0) {
      return { min: 18, max: 65 }; // Default range
    }

    const sortedLiked = likedAges.sort((a, b) => a - b);
    const min = Math.max(18, sortedLiked[0] - 5); // Allow 5 years below minimum
    const max = Math.min(100, sortedLiked[sortedLiked.length - 1] + 5); // Allow 5 years above maximum

    return { min, max };
  }

  /**
   * Extract distances from swipes
   */
  private extractDistances(swipes: any[], userLat: number, userLng: number): number[] {
    return swipes
      .map((swipe: any) => {
        if (swipe.targetUserId?.location?.coordinates) {
          const [lng, lat] = swipe.targetUserId.location.coordinates;
          return this.calculateDistance(userLat, userLng, lat, lng);
        }
        return null;
      })
      .filter((d) => d !== null) as number[];
  }

  /**
   * Haversine formula to calculate distance between coordinates
   */
  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in km
  }

  /**
   * Calculate average time interval between swipes
   */
  private calculateAverageInterval(swipes: any[]): number {
    if (swipes.length < 2) return 0;

    let totalInterval = 0;
    for (let i = 1; i < swipes.length; i++) {
      const prevTime = new Date(swipes[i - 1].createdAt).getTime();
      const currTime = new Date(swipes[i].createdAt).getTime();
      totalInterval += currTime - prevTime;
    }

    return totalInterval / (swipes.length - 1);
  }
}

export default new UserBehaviorAnalysisService();
