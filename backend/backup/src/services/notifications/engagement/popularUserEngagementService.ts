import Match from '../../../models/Match';
import mongoose from 'mongoose';

// ===== CONFIGURATION =====
// Easy to adjust thresholds
interface EngagementConfig {
  tier1Threshold: number;    // First warning level
  tier2Threshold: number;    // Moderate restriction level  
  tier3Threshold: number;    // Full restriction level
  timeWindowDays: number;    // Days to count likes within
  minProfileViewTime: number; // Minimum seconds to view profile
  reliefHours: number;       // Hours before reducing requirements
}

const DEFAULT_CONFIG: EngagementConfig = {
  tier1Threshold: 50,        // 50 likes = gentle nudge
  tier2Threshold: 80,        // 80 likes = moderate restriction
  tier3Threshold: 150,       // 150 likes = full engagement required
  timeWindowDays: 7,         // Count likes from last 7 days
  minProfileViewTime: 8,     // 8 seconds minimum view time
  reliefHours: 48            // 48 hours before reducing requirements
};

// ===== DATA STRUCTURES =====
interface EngagementStatus {
  isRestricted: boolean;
  currentTier: 1 | 2 | 3 | null;
  totalLikes: number;
  reviewedLikes: number;
  remainingToReview: number;
  newRecommendationPercentage: number;
  message: string;
  timeEstimateMinutes: number;
}

interface BacklogProfile {
  userId: string;
  name: string;
  profilePictures: string[];
  bio: string;
  likedAt: Date;
  isReviewed: boolean;
  viewDuration?: number;
}

// ===== MAIN SERVICE FUNCTIONS =====

/**
 * Check if user needs engagement enforcement
 * This is called before showing recommendations
 */
export async function checkUserEngagementStatus(userId: string): Promise<EngagementStatus> {
  try {
    const config = DEFAULT_CONFIG;

    // Step 1: Count recent likes received
    const recentLikes = await countRecentLikesReceived(userId, config.timeWindowDays);

    // Step 2: Count how many likes user has reviewed
    const reviewedCount = await countReviewedLikes(userId);

    // Step 3: Determine which tier user falls into
    const tier = determineTier(recentLikes, config);

    // Step 4: Calculate restrictions and requirements
    const engagementStatus = calculateEngagementRequirements(
      tier,
      recentLikes,
      reviewedCount,
      config
    );

    return engagementStatus;

  } catch (error) {
    console.error('Error checking engagement status:', error);
    // Return safe default - no restrictions
    return {
      isRestricted: false,
      currentTier: null,
      totalLikes: 0,
      reviewedLikes: 0,
      remainingToReview: 0,
      newRecommendationPercentage: 100,
      message: '',
      timeEstimateMinutes: 0
    };
  }
}

/**
 * Get backlog profiles that user needs to review
 * Returns profiles in smart order (most compatible first)
 */
export async function getBacklogProfiles(userId: string, limit: number = 10): Promise<BacklogProfile[]> {
  try {
    const config = DEFAULT_CONFIG;
    const timeWindow = new Date(Date.now() - (config.timeWindowDays * 24 * 60 * 60 * 1000));

    // Get likes received that haven't been reviewed
    const unreviewed = await Match.find({
      targetUserId: new mongoose.Types.ObjectId(userId),
      swipeType: 'like',
      isMatch: false,
      createdAt: { $gte: timeWindow },
      isReviewed: { $ne: true } // Not reviewed yet
    })
      .populate('userId', 'name profilePictures bio interests')
      .sort({ createdAt: -1 }) // Most recent first
      .limit(limit);

    // Convert to BacklogProfile format
    const backlogProfiles: BacklogProfile[] = unreviewed.map((like: any) => ({
      userId: like.userId._id.toString(),
      name: like.userId.name,
      profilePictures: like.userId.profilePictures || [],
      bio: like.userId.bio || '',
      likedAt: like.createdAt,
      isReviewed: false
    }));

    return backlogProfiles;

  } catch (error) {
    console.error('Error getting backlog profiles:', error);
    return [];
  }
}

/**
 * Mark a profile as reviewed with view duration
 * This is called when user makes a decision on backlog profile
 */
export async function markProfileReviewed(
  userId: string,
  likedByUserId: string,
  viewDurationSeconds: number,
  decision: 'like' | 'pass'
): Promise<{ success: boolean; message: string }> {
  try {
    const config = DEFAULT_CONFIG;

    // Validate minimum view time
    if (viewDurationSeconds < config.minProfileViewTime) {
      return {
        success: false,
        message: `Please spend at least ${config.minProfileViewTime} seconds viewing the profile`
      };
    }

    // Find the original like record
    const likeRecord = await Match.findOne({
      userId: new mongoose.Types.ObjectId(likedByUserId),
      targetUserId: new mongoose.Types.ObjectId(userId),
      swipeType: 'like'
    });

    if (!likeRecord) {
      return {
        success: false,
        message: 'Like record not found'
      };
    }

    // Mark as reviewed
    await Match.findByIdAndUpdate(likeRecord._id, {
      isReviewed: true,
      reviewedAt: new Date(),
      viewDuration: viewDurationSeconds
    });

    // If user liked back, create match
    if (decision === 'like') {
      // Create reciprocal like
      const reciprocalLike = new Match({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: new mongoose.Types.ObjectId(likedByUserId),
        swipeType: 'like',
        isMatch: true
      });
      await reciprocalLike.save();

      // Update original like to match
      await Match.findByIdAndUpdate(likeRecord._id, {
        isMatch: true,
        matchedAt: new Date()
      });

      return {
        success: true,
        message: "It's a match! 🎉"
      };
    }

    return {
      success: true,
      message: 'Profile reviewed successfully'
    };

  } catch (error) {
    console.error('Error marking profile reviewed:', error);
    return {
      success: false,
      message: 'Error processing review'
    };
  }
}

/**
 * Get user's engagement statistics
 * Useful for analytics and user dashboard
 */
export async function getEngagementStats(userId: string): Promise<{
  totalLikesReceived: number;
  reviewedLikes: number;
  pendingReviews: number;
  averageViewTime: number;
  matchRate: number;
  currentTier: number | null;
}> {
  try {
    const config = DEFAULT_CONFIG;
    const timeWindow = new Date(Date.now() - (config.timeWindowDays * 24 * 60 * 60 * 1000));

    // Get all recent likes received
    const allLikes = await Match.find({
      targetUserId: new mongoose.Types.ObjectId(userId),
      swipeType: 'like',
      createdAt: { $gte: timeWindow }
    });

    // Count reviewed likes
    const reviewedLikes = allLikes.filter(like => like.isReviewed).length;

    // Calculate average view time
    const viewTimes = allLikes
      .filter(like => like.viewDuration !== undefined && like.viewDuration !== null)
      .map(like => like.viewDuration as number);
    const averageViewTime = viewTimes.length > 0
      ? viewTimes.reduce((sum, time) => sum + time, 0) / viewTimes.length
      : 0;

    // Count matches
    const matches = allLikes.filter(like => like.isMatch).length;
    const matchRate = reviewedLikes > 0 ? (matches / reviewedLikes) * 100 : 0;

    // Determine current tier
    const tier = determineTier(allLikes.length, config);

    return {
      totalLikesReceived: allLikes.length,
      reviewedLikes,
      pendingReviews: allLikes.length - reviewedLikes,
      averageViewTime,
      matchRate,
      currentTier: tier
    };

  } catch (error) {
    console.error('Error getting engagement stats:', error);
    return {
      totalLikesReceived: 0,
      reviewedLikes: 0,
      pendingReviews: 0,
      averageViewTime: 0,
      matchRate: 0,
      currentTier: null
    };
  }
}

// ===== HELPER FUNCTIONS =====

/**
 * Count likes received in recent time window
 */
async function countRecentLikesReceived(userId: string, days: number): Promise<number> {
  const timeWindow = new Date(Date.now() - (days * 24 * 60 * 60 * 1000));

  const count = await Match.countDocuments({
    targetUserId: new mongoose.Types.ObjectId(userId),
    swipeType: 'like',
    createdAt: { $gte: timeWindow }
  });

  return count;
}

/**
 * Count how many likes user has reviewed
 */
async function countReviewedLikes(userId: string): Promise<number> {
  const config = DEFAULT_CONFIG;
  const timeWindow = new Date(Date.now() - (config.timeWindowDays * 24 * 60 * 60 * 1000));

  const count = await Match.countDocuments({
    targetUserId: new mongoose.Types.ObjectId(userId),
    swipeType: 'like',
    createdAt: { $gte: timeWindow },
    isReviewed: true
  });

  return count;
}

/**
 * Determine which tier user falls into based on likes received
 */
function determineTier(likesCount: number, config: EngagementConfig): 1 | 2 | 3 | null {
  if (likesCount >= config.tier3Threshold) return 3;
  if (likesCount >= config.tier2Threshold) return 2;
  if (likesCount >= config.tier1Threshold) return 1;
  return null;
}

/**
 * Calculate engagement requirements based on tier
 */
function calculateEngagementRequirements(
  tier: 1 | 2 | 3 | null,
  totalLikes: number,
  reviewedLikes: number,
  config: EngagementConfig
): EngagementStatus {

  if (!tier) {
    // No restrictions
    return {
      isRestricted: false,
      currentTier: null,
      totalLikes,
      reviewedLikes,
      remainingToReview: 0,
      newRecommendationPercentage: 100,
      message: '',
      timeEstimateMinutes: 0
    };
  }

  // Calculate requirements based on tier
  let requiredReviews: number;
  let newRecommendationPercentage: number;
  let message: string;

  switch (tier) {
    case 1:
      requiredReviews = Math.ceil(totalLikes * 0.5); // Review 50%
      newRecommendationPercentage = reviewedLikes >= requiredReviews ? 100 : 70;
      message = `You have ${totalLikes} people interested! 💕 Review ${requiredReviews - reviewedLikes} more to unlock full recommendations.`;
      break;

    case 2:
      requiredReviews = Math.ceil(totalLikes * 0.6); // Review 60%
      newRecommendationPercentage = reviewedLikes >= requiredReviews ? 100 : 40;
      message = `Wow! ${totalLikes} people are waiting for your response! 🌟 Review ${requiredReviews - reviewedLikes} more for full access.`;
      break;

    case 3:
      requiredReviews = Math.ceil(totalLikes * 0.75); // Review 75%
      newRecommendationPercentage = reviewedLikes >= requiredReviews ? 100 : 0;
      message = `You're popular! 🔥 ${totalLikes} people liked you. Review ${requiredReviews - reviewedLikes} more to discover new matches!`;
      break;
  }

  const remainingToReview = Math.max(0, requiredReviews - reviewedLikes);
  const timeEstimateMinutes = Math.ceil(remainingToReview * 0.5); // 30 seconds per profile

  return {
    isRestricted: remainingToReview > 0,
    currentTier: tier,
    totalLikes,
    reviewedLikes,
    remainingToReview,
    newRecommendationPercentage,
    message,
    timeEstimateMinutes
  };
}

// ===== EXPORT CONFIGURATION FOR EASY ADJUSTMENT =====
export { DEFAULT_CONFIG as ENGAGEMENT_CONFIG };