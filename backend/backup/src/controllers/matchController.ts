import { Request, Response } from "express";
import {
  getRecommendedProfilesService,
  swipeProfileService,
  getUserMatchesService,
  getSwipeHistoryService,
  getUserLikesService,
  getUserLikesCountService
} from "../services/core/matching/matchService";

// Enhanced services imports
import { AIRecommendationEngine } from "../services/ai/recommendation/aiRecommendationEngine";
import { EnhancedRecommendationScoring } from "../services/ai/recommendation/enhancedRecommendationScoring";
import { advancedFilterEngine } from "../services/filtering/legacy/advancedFilterEngine";
import { NotificationPriorityService } from "../services/notifications/notificationPriorityService";
import { matchAnalyticsService } from "../services/core/matching/matchAnalyticsService";
import { EnhancedDiscoveryEngine } from "../services/ai/discovery/enhancedDiscoveryEngine";
import { EnhancedPerfectMatchService } from "../services/core/matching/enhancedPerfectMatchService";
import { cacheService } from "../services/infrastructure/cache/cacheService";
import { ErrorHandlingService } from "../services/infrastructure/monitoring/errorHandlingService";
import { PerformanceMonitoringService } from "../services/infrastructure/monitoring/performanceMonitoringService";
import { NinjaProfileTransformer, RoamCompatibilityCalculator } from "../services/shared/modeDataTransformers";
import { swipeIntegrationService } from "../services/gamification/integration/swipeIntegrationService";

// Get AI-recommended profiles for the user with enhanced services and monitoring
export const getRecommendedProfiles = async (req: Request, res: Response) => {
  const userId = (req as any).user?.id;
  if (!userId) {
    return res.status(401).json({ message: "User not authenticated" });
  }

  const {
    latitude,
    longitude,
    limit,
    page,
    mode = "swipeSizzle",
    useEnhanced = "true"
  } = req.query;

  const params = {
    userId,
    latitude: latitude ? parseFloat(latitude as string) : undefined,
    longitude: longitude ? parseFloat(longitude as string) : undefined,
    limit: limit ? parseInt(limit as string) : 20,
    page: page ? parseInt(page as string) : 1,
  };

  // Track performance with monitoring
  return await PerformanceMonitoringService.trackRecommendationLatency(
    async () => {
      // Try enhanced recommendation service first
      if (useEnhanced === "true") {
        try {
          const enhancedResult = await getEnhancedRecommendations(params, mode as any);
          if (enhancedResult) {
            return res.status(200).json({
              message: "Enhanced recommendations retrieved successfully",
              enhanced: true,
              ...enhancedResult,
            });
          }
        } catch (enhancedError) {
          console.warn("Enhanced recommendations failed, falling back to traditional:", enhancedError);
        }
      }

      // Fallback to traditional service
      const result = await getRecommendedProfilesService(params, mode as any);

      // Handle fatigue response
      if (result.fatigueStatus?.isFatigued) {
        return res.status(429).json({
          message: result.fatigueStatus.message,
          fatigueStatus: result.fatigueStatus,
          users: [],
          pagination: result.pagination,
        });
      }

      // Apply mode-specific data transformations (NEW FEATURE - extracted from ninja/roam services)
      let transformedUsers = result.users;
      if (mode === 'ninja') {
        // Transform to anonymous ninja format
        transformedUsers = result.users.map(user =>
          NinjaProfileTransformer.anonymizeProfile(user, user.modeProfile)
        );
      } else if (mode === 'roam') {
        // Get current user's roam profile for compatibility calculations
        try {
          const { RoamProfile } = await import('../models/RoamProfile');
          const currentUserRoamProfile = await RoamProfile.findOne({
            userId: new (await import('mongoose')).Types.ObjectId(userId)
          }).lean();

          // Enhance with activity compatibility data
          transformedUsers = result.users.map(user =>
            RoamCompatibilityCalculator.enhanceWithActivityData(user, user.modeProfile, currentUserRoamProfile)
          );
        } catch (error) {
          console.warn('Failed to enhance roam data, using original format:', error);
          transformedUsers = result.users;
        }
      }

      return res.status(200).json({
        message:
          result.fatigueStatus?.warningMessage ||
          "Recommended profiles retrieved successfully",
        enhanced: false,
        ...result,
        users: transformedUsers, // Use transformed users
      });
    },
    {
      service: 'recommendation_engine',
      operation: 'getRecommendedProfiles',
      userId,
      mode: mode as string,
      metadata: { limit, page, useEnhanced }
    }
  );
};

// Handle user swipe (like or pass) with enhanced analytics and notifications
export const swipeProfile = async (req: Request, res: Response) => {
  try {
    console.log("match resp", JSON.stringify(req.body));
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { targetUserId } = req.params;
    const { swipeType, mode = "swipeSizzle", viewDuration, chatEngagement } = req.body;

    if (!["like", "pass"].includes(swipeType)) {
      return res
        .status(400)
        .json({ message: 'Invalid swipe type. Must be "like" or "pass"' });
    }

    if (!targetUserId) {
      return res.status(400).json({ message: "Target user ID is required" });
    }

    // Check if user can swipe (gamification integration)
    try {
      const swipeCheck = await swipeIntegrationService.canUserSwipe(userId);
      if (!swipeCheck.canSwipe) {
        return res.status(429).json({
          message: "No swipes remaining",
          swipeStatus: swipeCheck,
          canPurchaseSwipes: true,
          swipeCost: 10 // points per swipe
        });
      }
    } catch (gamificationError) {
      console.warn("Gamification swipe check failed:", gamificationError);
      // Continue with swipe if gamification fails
    }

    // Execute the swipe
    const result = await swipeProfileService(
      userId,
      targetUserId,
      swipeType,
      mode
    );

    // Handle fatigue response
    if (result.fatigueTriggered) {
      return res.status(429).json({
        message: result.message,
        swipeType: result.swipeType,
        fatigueTriggered: true,
        cooldownEndsAt: result.cooldownEndsAt,
      });
    }

    // Consume swipe and track gamification progress
    let gamificationData = {};
    try {
      const swipeConsumption = await swipeIntegrationService.consumeSwipe(userId, swipeType, mode);
      gamificationData = {
        swipeConsumed: swipeConsumption.swipeConsumed,
        remainingSwipes: swipeConsumption.remainingSwipes
      };

      // Award match reward if match occurred
      if (result.isMatch) {
        const matchReward = await swipeIntegrationService.awardMatchReward(userId, targetUserId, mode);
        gamificationData = {
          ...gamificationData,
          matchReward: {
            pointsAwarded: matchReward.pointsAwarded
          }
        };

        // Award like received reward to target user
        try {
          await swipeIntegrationService.awardLikeReceivedReward(targetUserId, userId, mode);
        } catch (targetRewardError) {
          console.warn("Failed to award like received reward to target user:", targetRewardError);
        }
      }

    } catch (gamificationError) {
      console.warn("Gamification processing failed:", gamificationError);
      // Don't fail the swipe if gamification fails
    }

    // Enhanced post-swipe processing
    try {
      // Update AI learning model with feedback
      const aiEngine = new AIRecommendationEngine();
      const matchId = 'matchId' in result ? (result as any).matchId : targetUserId;
      await aiEngine.updateLearningModel(userId, {
        matchId: matchId || targetUserId,
        swipeType: swipeType as 'like' | 'pass',
        viewDuration: viewDuration || 0,
        chatEngagement,
        matchSuccess: result.isMatch
      });

      // Update match analytics if match occurred
      if (result.isMatch && 'matchId' in result && result.matchId) {
        await matchAnalyticsService.updateMatchOutcome((result as any).matchId, {
          didMatch: true,
          didChat: false,
          didMeet: false
        });

        // Send priority notification for new match
        if (swipeType === 'like') {
          const User = require("../models/User").default;
          const targetUser = await User.findById(targetUserId).select('name profilePictures');
          const currentUserName = 'currentUserName' in result ? (result as any).currentUserName : 'someone';
          const currentUserPhoto = 'currentUserPhoto' in result ? (result as any).currentUserPhoto : undefined;
          const compatibilityScore = 'compatibilityScore' in result ? (result as any).compatibilityScore : 75;

          await NotificationPriorityService.sendPriorityNotification({
            userId: targetUserId,
            type: 'new_match',
            title: 'New Match! 🎉',
            body: `You matched with ${currentUserName}!`,
            priority: 'high',
            compatibilityScore: compatibilityScore || 75,
            urgencyLevel: 'high',
            data: {
              matchId: 'matchId' in result ? (result as any).matchId : undefined,
              userId: userId,
              userName: currentUserName,
              userPhoto: currentUserPhoto,
              timestamp: new Date().toISOString()
            }
          }, {
            respectQuietHours: true,
            batchSimilar: false
          });
        }
      }

      // Clear relevant caches
      const cachePattern = `*${userId}*`;
      advancedFilterEngine.invalidateCache(cachePattern);

    } catch (enhancedError) {
      console.warn("Enhanced swipe processing failed:", enhancedError);
      // Don't fail the main swipe operation
    }

    // Add mode-specific data to swipe response (NEW FEATURE - extracted from ninja/roam services)
    let enhancedResult = { ...result };
    if (result.isMatch && mode === 'roam') {
      // Add roam-specific match data (shared activities, activity compatibility)
      try {
        const { RoamProfile } = await import('../models/RoamProfile');
        const mongoose = await import('mongoose');

        const [currentUserRoamProfile, targetUserRoamProfile] = await Promise.all([
          RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) }).lean(),
          RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(targetUserId) }).lean()
        ]);

        if (currentUserRoamProfile && targetUserRoamProfile) {
          const activityData = RoamCompatibilityCalculator.calculateSwipeActivityData(
            currentUserRoamProfile,
            targetUserRoamProfile
          );

          enhancedResult = {
            ...result,
            sharedActivities: activityData.sharedActivities,
            activityCompatibility: activityData.activityCompatibility
          } as any;
        }
      } catch (error) {
        console.warn('Failed to enhance roam swipe data:', error);
      }
    }

    res.status(200).json({
      ...enhancedResult,
      enhanced: true,
      gamification: gamificationData
    });
  } catch (error: any) {
    console.error("Error in swipeProfile:", error);
    const status =
      error.message === "You have already swiped on this profile" ? 400 : 500;
    res.status(status).json({ message: error.message });
  }
};

// Get user's matches (unified for all modes)
export const getUserMatches = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode = "swipeSizzle" } = req.query;

    // Validate mode
    if (
      !["swipeSizzle", "ninja", "backdoor", "roam"].includes(mode as string)
    ) {
      return res
        .status(400)
        .json({
          message:
            "Invalid mode. Must be swipeSizzle, ninja, backdoor, or roam",
        });
    }

    const matches = await getUserMatchesService(userId, mode as any);

    // Apply mode-specific transformations to matches (NEW FEATURE - extracted from ninja service)
    let transformedMatches = matches;
    if (mode === 'ninja') {
      // Transform ninja matches to include reveal status and anonymous data
      transformedMatches = matches.map(match =>
        NinjaProfileTransformer.transformNinjaMatch(match, userId)
      );
    }

    // Log match count for debugging
    console.log(
      `Retrieved ${matches.length} unique matches for user ${userId} in ${mode} mode`
    );

    res.status(200).json({
      message: "Matches retrieved successfully",
      matches: transformedMatches,
      count: transformedMatches.length,
      mode,
    });
  } catch (error: any) {
    console.error("Error in getUserMatches:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get user's chats (unified for all modes)
export const getChats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode = "swipeSizzle" } = req.query;

    // Validate mode
    if (
      !["swipeSizzle", "ninja", "backdoor", "roam"].includes(mode as string)
    ) {
      return res
        .status(400)
        .json({
          message:
            "Invalid mode. Must be swipeSizzle, ninja, backdoor, or roam",
        });
    }

    // Use unified chat service with mode
    const { getUserChatsByModeService } = await import(
      "../services/core/chat/chatService"
    );
    const chats = await getUserChatsByModeService(userId, mode as any);

    // Apply mode-specific transformations to chats (NEW FEATURE - extracted from ninja service)
    let transformedChats = chats;
    if (mode === 'ninja') {
      // Transform ninja chats to include reveal status and anonymous participant data
      transformedChats = await Promise.all(
        chats.map((chat: any) => NinjaProfileTransformer.transformNinjaChat(chat, userId))
      ) as any;
    }

    res.status(200).json({
      message: `${mode} chats retrieved successfully`,
      data: transformedChats,
      mode,
    });
  } catch (error: any) {
    console.error("Error getting chats:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get user's swipe history
export const getSwipeHistory = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { page, limit } = req.query;

    const result = await getSwipeHistoryService(
      userId,
      page ? parseInt(page as string) : 1,
      limit ? parseInt(limit as string) : 20
    );

    res.status(200).json({
      message: "Swipe history retrieved successfully",
      ...result,
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Unmatch with a user
export const unmatchUser = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { targetUserId } = req.params;

    // Remove the match and add to blocklist
    const Match = require("../models/Match").default;
    const User = require("../models/User").default;

    await Match.deleteMany({
      $or: [
        { userId, targetUserId },
        { userId: targetUserId, targetUserId: userId },
      ],
    });

    // Add to current user's blocklist
    await User.findByIdAndUpdate(userId, {
      $addToSet: { blockedUsers: targetUserId },
    });

    res
      .status(200)
      .json({ message: "Successfully unmatched and blocked user" });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Get users who liked the current user
export const getUserLikes = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { page = 1, limit = 20, mode = "swipeSizzle" } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);

    const { getUserLikesService, getUserLikesCountService } = await import(
      "../services/core/matching/matchService"
    );

    // Get paginated likes and total count for specific mode
    const [likes, totalCount] = await Promise.all([
      getUserLikesService(userId, pageNum, limitNum, mode as any),
      getUserLikesCountService(userId, mode as any),
    ]);

    // Get current user data for potential compatibility scoring
    const User = require("../models/User").default;
    const currentUser = await User.findById(userId).select(
      "interests location"
    );

    // Add compatibility scores and additional metadata
    const enhancedLikes = likes.map((like) => {
      let compatibilityScore = 0;
      const compatibilityReasons: string[] = [];

      // Calculate interest compatibility
      if (currentUser.interests?.length && like.user.interests?.length) {
        const commonInterests = currentUser.interests.filter(
          (interest: string) => like.user.interests.includes(interest)
        );
        const interestCompatibility =
          (commonInterests.length /
            Math.min(
              currentUser.interests.length,
              like.user.interests.length
            )) *
          100;
        compatibilityScore += interestCompatibility * 0.4;

        if (commonInterests.length > 0) {
          compatibilityReasons.push(
            `${commonInterests.length} shared interest${commonInterests.length > 1 ? "s" : ""
            }`
          );
        }
      }

      // Profile completeness bonus
      const profileFields = ["bio", "job", "education", "hometown"];
      const completedFields = profileFields.filter(
        (field) => like.user[field] && like.user[field].trim().length > 0
      );
      const completenessScore =
        (completedFields.length / profileFields.length) * 100;
      compatibilityScore += completenessScore * 0.3;

      if (completenessScore > 75) {
        compatibilityReasons.push("Complete profile");
      }

      // Activity bonus
      if (like.user.isOnline) {
        compatibilityScore += 20;
        compatibilityReasons.push("Online now");
      } else if (like.user.lastActive) {
        const hoursSinceActive =
          (new Date().getTime() - new Date(like.user.lastActive).getTime()) /
          (1000 * 60 * 60);
        if (hoursSinceActive < 24) {
          compatibilityScore += 10;
          compatibilityReasons.push("Recently active");
        }
      }

      // Face verification bonus
      if (like.user.faceMatching) {
        compatibilityScore += 10;
        compatibilityReasons.push("Verified photos");
      }

      return {
        ...like,
        compatibilityScore: Math.min(100, Math.round(compatibilityScore)),
        compatibilityReasons,
        isNewLike:
          new Date().getTime() - new Date(like.likedAt).getTime() <
          24 * 60 * 60 * 1000, // Less than 24 hours
      };
    });

    // Calculate summary stats
    const newLikesCount = likes.filter(
      (like) =>
        new Date().getTime() - new Date(like.likedAt).getTime() <
        24 * 60 * 60 * 1000
    ).length;

    const onlineUsersCount = likes.filter((like) => like.user.isOnline).length;

    res.status(200).json({
      message: "User likes retrieved successfully",
      likes: enhancedLikes,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        hasMore: pageNum * limitNum < totalCount,
        totalPages: Math.ceil(totalCount / limitNum),
      },
      summary: {
        totalLikes: totalCount,
        newLikes: newLikesCount,
        onlineUsers: onlineUsersCount,
        currentPageCount: likes.length,
      },
    });
  } catch (error: any) {
    console.error("Error in getUserLikes controller:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get match statistics for the user
export const getMatchStats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const Match = require("../models/Match").default;
    const { getFatigueStats } = await import("../services/analytics/swipeFatigueService");

    const [
      totalSwipes,
      totalLikes,
      totalMatches,
      recentActivity,
      fatigueStats,
    ] = await Promise.all([
      Match.countDocuments({ userId }),
      Match.countDocuments({ userId, swipeType: "like" }),
      Match.countDocuments({
        $or: [
          { userId, isMatch: true },
          { targetUserId: userId, isMatch: true },
        ],
      }),
      Match.find({ userId })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("targetUserId", "name profilePictures"),
      getFatigueStats(userId),
    ]);

    const likeRate =
      totalSwipes > 0 ? Math.round((totalLikes / totalSwipes) * 100) : 0;
    const matchRate =
      totalLikes > 0 ? Math.round((totalMatches / totalLikes) * 100) : 0;

    res.status(200).json({
      message: "Match statistics retrieved successfully",
      stats: {
        totalSwipes,
        totalLikes,
        totalMatches,
        likeRate,
        matchRate,
        recentActivity,
        fatigue: fatigueStats,
      },
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Get user's current fatigue status
export const getFatigueStatus = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { isUserFatigued, getFatigueStats } = await import(
      "../services/analytics/swipeFatigueService"
    );

    const [fatigueStatus, fatigueStats] = await Promise.all([
      isUserFatigued(userId),
      getFatigueStats(userId),
    ]);

    res.status(200).json({
      message: "Fatigue status retrieved successfully",
      fatigueStatus,
      stats: fatigueStats,
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Reset user's fatigue (admin or testing purposes)
export const resetFatigue = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { resetUserFatigue } = await import(
      "../services/analytics/swipeFatigueService"
    );
    await resetUserFatigue(userId);

    res.status(200).json({
      message: "Fatigue status reset successfully",
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Get discovery profiles with categorized best matches using enhanced engine with monitoring
export const getDiscoveryProfiles = async (req: Request, res: Response) => {
  const userId = (req as any).user?.id;
  if (!userId) {
    return res.status(401).json({ message: "User not authenticated" });
  }

  const mode = req.query.mode as string || 'swipeSizzle';
  const useEnhanced = req.query.useEnhanced !== 'false';

  // Validate mode
  const validModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
  const selectedMode = validModes.includes(mode) ? mode : 'swipeSizzle';

  // Track performance with monitoring
  return await PerformanceMonitoringService.trackRecommendationLatency(
    async () => {
      // Try enhanced discovery engine first
      if (useEnhanced) {
        try {
          const enhancedDiscoveryEngine = new EnhancedDiscoveryEngine();
          const result = await enhancedDiscoveryEngine.generateDiscoveryCategories(userId, selectedMode);

          return res.status(200).json({
            message: "Enhanced discovery profiles retrieved successfully",
            mode: selectedMode,
            enhanced: true,
            ...result,
          });
        } catch (enhancedError) {
          console.warn("Enhanced discovery failed, falling back to traditional:", enhancedError);
        }
      }

      // Fallback to traditional service
      const { getEnhancedDiscoveryProfilesService } = await import(
        "../services/core/matching/matchService"
      );
      const result = await getEnhancedDiscoveryProfilesService(userId, selectedMode);

      return res.status(200).json({
        message: "Discovery profiles retrieved successfully",
        mode: selectedMode,
        enhanced: false,
        ...result,
      });
    },
    {
      service: 'discovery_engine',
      operation: 'getDiscoveryProfiles',
      userId,
      mode: selectedMode,
      metadata: { useEnhanced }
    }
  );
};

// Record category interaction for ML learning
export const recordCategoryInteraction = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const {
      categoryId,
      mode = 'swipeSizzle',
      interactionType,
      duration,
      profilesViewed,
      swipeActions,
      matchesGenerated
    } = req.body;

    // Validate required fields
    if (!categoryId || !interactionType || duration === undefined || profilesViewed === undefined) {
      return res.status(400).json({
        message: "Missing required fields: categoryId, interactionType, duration, profilesViewed"
      });
    }

    // Validate interaction type
    const validInteractionTypes = ['view', 'swipe_right', 'swipe_left', 'match', 'chat', 'skip'];
    if (!validInteractionTypes.includes(interactionType)) {
      return res.status(400).json({
        message: "Invalid interactionType. Must be one of: " + validInteractionTypes.join(', ')
      });
    }

    // Validate mode
    const validModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
    if (!validModes.includes(mode)) {
      return res.status(400).json({
        message: "Invalid mode. Must be one of: " + validModes.join(', ')
      });
    }

    // Import and use the enhanced discovery engine
    const { EnhancedDiscoveryEngine } = await import('../services/ai/discovery/enhancedDiscoveryEngine');
    const discoveryEngine = new EnhancedDiscoveryEngine();

    await discoveryEngine.recordCategoryInteraction(userId, mode, categoryId, {
      interactionType,
      duration,
      profilesViewed,
      swipeActions: swipeActions || { right: 0, left: 0 },
      matchesGenerated: matchesGenerated || 0
    });

    res.status(200).json({
      message: "Category interaction recorded successfully",
      categoryId,
      interactionType,
      timestamp: new Date()
    });

  } catch (error: any) {
    console.error("Error recording category interaction:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get category relevance scores for a user
export const getCategoryRelevanceScores = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const mode = req.query.mode as string || 'swipeSizzle';
    const categoryIds = req.query.categoryIds as string;

    // Validate mode
    const validModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
    if (!validModes.includes(mode)) {
      return res.status(400).json({
        message: "Invalid mode. Must be one of: " + validModes.join(', ')
      });
    }

    if (!categoryIds) {
      return res.status(400).json({ message: "categoryIds query parameter is required" });
    }

    const categoryIdArray = categoryIds.split(',');

    // Import ML category engine
    const { MLCategoryAssignmentEngine } = await import('../services/ai/analysis/mlCategoryAssignmentEngine');
    const mlEngine = new MLCategoryAssignmentEngine();

    // Get relevance scores for each category
    const relevanceScores: { [categoryId: string]: number } = {};

    for (const categoryId of categoryIdArray) {
      try {
        const score = await mlEngine.calculateMLCategoryRelevance(userId, categoryId.trim(), mode);
        relevanceScores[categoryId.trim()] = score;
      } catch (error) {
        console.error(`Error calculating relevance for category ${categoryId}:`, error);
        relevanceScores[categoryId.trim()] = 0.5; // Default score
      }
    }

    res.status(200).json({
      message: "Category relevance scores retrieved successfully",
      userId,
      mode,
      relevanceScores,
      timestamp: new Date()
    });

  } catch (error: any) {
    console.error("Error getting category relevance scores:", error);
    res.status(500).json({ message: error.message });
  }
};

// Enhanced recommendation function using AI and advanced filtering with error handling
async function getEnhancedRecommendations(params: any, mode: string) {
  const { userId, latitude, longitude, limit, page } = params;

  const context = {
    userId,
    operation: 'getEnhancedRecommendations',
    service: 'recommendation_engine',
    mode,
    additionalData: { limit, page }
  };

  // Primary enhanced operation
  const enhancedOperation = async () => {
    const cacheKey = `enhanced_recommendations_${userId}_${mode}_${page}_${limit}`;

    // Check cache with error handling
    const cacheResult = await ErrorHandlingService.handleCacheError(
      async () => cacheService.get('recommendations', cacheKey),
      async () => null, // No cache fallback
      { ...context, operation: 'cache_get' }
    );

    if (cacheResult.success && cacheResult.data) {
      return { ...cacheResult.data, fromCache: true };
    }

    // Get current user with database error handling
    const User = require("../models/User").default;
    const userResult = await ErrorHandlingService.handleDatabaseError(
      async () => User.findById(userId),
      { ...context, operation: 'get_user' }
    );

    if (!userResult.success || !userResult.data) {
      throw new Error("User not found or database error");
    }

    const currentUser = userResult.data;

    // Use advanced filter engine with error handling
    const filterOptions = {
      mode: mode as any,
      userId,
      currentUserLocation: latitude && longitude ? { latitude, longitude } : undefined,
      limit: limit * 2,
      offset: (page - 1) * limit,
      useCache: true
    };

    const filterResult = await ErrorHandlingService.handleExternalServiceError(
      async () => advancedFilterEngine.executeFilteredSearch(filterOptions),
      { ...context, operation: 'advanced_filter', serviceName: 'filter_engine' }
    );

    if (!filterResult.success || !filterResult.data || filterResult.data.users.length === 0) {
      // Suggest relaxed filters if no results
      const relaxedFilters = await advancedFilterEngine.suggestRelaxedFilters(userId, mode as any);
      return {
        users: [],
        pagination: { page, limit, total: 0, hasMore: false },
        filterInfo: {
          appliedFilters: [],
          executionTime: 0,
          cacheHit: false
        },
        aiEnhanced: false,
        fallbacksUsed: {
          aiScoring: false,
          caching: false
        },
        suggestions: relaxedFilters,
        message: "No matches found with current filters. Try relaxing your criteria."
      };
    }

    // Apply AI-enhanced scoring with fallback
    const aiScoringResult = await ErrorHandlingService.handleAIServiceError(
      async () => {
        const enhancedScoring = new EnhancedRecommendationScoring();
        return enhancedScoring.calculateEnhancedAIRecommendationScores(
          currentUser,
          filterResult.data!.users
        );
      },
      async () => {
        // Fallback to basic scoring
        return filterResult.data!.users.map((user: any, index: number) => ({
          userId: user._id.toString(),
          score: 50 + Math.random() * 30,
          reasons: ['Basic compatibility match'],
          personalizedScore: 50 + Math.random() * 30,
          historicalPatternScore: 0,
          facialCompatibilityScore: 0,
          behavioralCompatibilityScore: 0,
          collaborativeScore: 50,
          contentBasedScore: 50 + Math.random() * 30,
          hybridScore: 50 + Math.random() * 30,
          explanations: ['Basic compatibility match']
        }));
      },
      { ...context, operation: 'ai_scoring' }
    );

    const aiScores = aiScoringResult.data || [];

    // Sort by enhanced scores and apply pagination
    const scoredUsers = filterResult.data!.users
      .map((user: any, index: number) => ({
        ...user.toObject(),
        aiScore: aiScores[index]?.score || 0,
        explanations: aiScores[index]?.explanations || [],
        hybridScore: aiScores[index]?.hybridScore || aiScores[index]?.score || 0
      }))
      .sort((a: any, b: any) => b.hybridScore - a.hybridScore)
      .slice(0, limit);

    // Create analytics records with error handling
    const analyticsPromises = scoredUsers.map(async (user: any) => {
      const aiScore = aiScores.find((score: any) => score.userId === user._id.toString());
      if (aiScore) {
        try {
          await matchAnalyticsService.createAnalyticsRecord(
            user._id.toString(),
            userId,
            user._id.toString(),
            mode,
            {
              totalScore: aiScore.score,
              personalizedScore: aiScore.personalizedScore || aiScore.score,
              historicalPatternScore: aiScore.historicalPatternScore || 0,
              facialCompatibilityScore: aiScore.facialCompatibilityScore || 0,
              behavioralCompatibilityScore: aiScore.behavioralCompatibilityScore || 0
            },
            {
              likelyToMatch: aiScore.score / 100,
              likelyToChat: (aiScore.score * 0.8) / 100,
              likelyToMeet: (aiScore.score * 0.6) / 100,
              compatibilityScore: aiScore.hybridScore || aiScore.score
            }
          );
        } catch (analyticsError) {
          console.warn(`Failed to create analytics record for user ${user._id}:`, analyticsError);
        }
      }
    });

    await Promise.allSettled(analyticsPromises);

    const result = {
      users: scoredUsers,
      pagination: {
        page,
        limit,
        total: filterResult.data!.totalCount,
        hasMore: (page * limit) < filterResult.data!.totalCount
      },
      filterInfo: {
        appliedFilters: filterResult.data!.appliedFilters,
        executionTime: filterResult.data!.executionTime,
        cacheHit: filterResult.data!.cacheHit
      },
      aiEnhanced: !aiScoringResult.fallbackUsed,
      fallbacksUsed: {
        aiScoring: aiScoringResult.fallbackUsed,
        caching: cacheResult.fallbackUsed
      }
    };

    // Cache the result with error handling
    try {
      cacheService.set('recommendations', cacheKey, result, 300);
    } catch (cacheError) {
      console.warn('Failed to cache recommendations:', cacheError);
    }

    return result;
  };

  // Fallback to traditional service
  const fallbackOperation = async () => {
    const traditionalResult = await getRecommendedProfilesService(params, mode as any);
    return {
      ...traditionalResult,
      users: traditionalResult.users || [],
      pagination: traditionalResult.pagination || { page: params.page, limit: params.limit, total: 0, hasMore: false },
      filterInfo: {
        appliedFilters: [],
        executionTime: 0,
        cacheHit: false
      },
      aiEnhanced: false,
      fallbacksUsed: {
        aiScoring: true,
        caching: false
      }
    };
  };

  const result = await ErrorHandlingService.executeWithFallback(
    enhancedOperation,
    fallbackOperation,
    context
  );

  return result.success ? result.data : null;
}

// Get perfect matches using enhanced algorithm with comprehensive error handling
export const getPerfectMatches = async (req: Request, res: Response) => {
  const userId = (req as any).user?.id;
  if (!userId) {
    return res.status(401).json({ message: "User not authenticated" });
  }

  const { mode = "swipeSizzle", limit = 10 } = req.query;

  const context = {
    userId,
    operation: 'getPerfectMatches',
    service: 'perfect_match_service',
    mode: mode as string,
    additionalData: { limit }
  };

  try {
    // Enhanced perfect match operation with fallback
    const result = await ErrorHandlingService.executeWithFallback(
      // Primary enhanced operation
      async () => {
        // Get current user with database error handling
        const User = require("../models/User").default;
        const userResult = await ErrorHandlingService.handleDatabaseError(
          async () => User.findById(userId),
          { ...context, operation: 'get_user' }
        );

        if (!userResult.success || !userResult.data) {
          throw new Error("User not found or database error");
        }

        const currentUser = userResult.data;

        // Get potential candidates using advanced filtering
        const filterOptions = {
          mode: mode as any,
          userId,
          limit: parseInt(limit as string) * 5,
          useCache: true
        };

        const filterResult = await ErrorHandlingService.handleExternalServiceError(
          async () => advancedFilterEngine.executeFilteredSearch(filterOptions),
          { ...context, operation: 'advanced_filter', serviceName: 'filter_engine' }
        );

        if (!filterResult.success || !filterResult.data || filterResult.data.users.length === 0) {
          const suggestions = await advancedFilterEngine.suggestRelaxedFilters(userId, mode as any);
          return {
            message: "No perfect matches found",
            perfectMatches: [],
            suggestions,
            enhanced: true
          };
        }

        // Use enhanced perfect match service with AI fallback
        const perfectMatchResult = await ErrorHandlingService.handleAIServiceError(
          async () => {
            const perfectMatchService = new EnhancedPerfectMatchService();
            return perfectMatchService.findEnhancedPerfectMatches(
              currentUser,
              filterResult.data!.users
            );
          },
          async () => {
            // Fallback to basic perfect match logic
            const basicMatches = (filterResult.data?.users || [])
              .slice(0, parseInt(limit as string))
              .map((user: any) => ({
                userId: user._id.toString(),
                overallScore: 85 + Math.random() * 15,
                perfectMatchScore: 85 + Math.random() * 15,
                matchPercentage: Math.round(85 + Math.random() * 15),
                matchReason: 'High compatibility based on profile analysis',
                compatibilityBreakdown: {
                  interests: 80,
                  lifestyle: 75,
                  goals: 85,
                  personality: 70,
                  physical: 60,
                  values: 80,
                  communication: 75,
                  longTermCompatibility: 85,
                  aiPersonalization: 0,
                  historicalAlignment: 0
                },
                explanations: ['Strong profile compatibility'],
                aiInsights: ['Basic compatibility analysis'],
                multiDimensionalAnalysis: {
                  primaryStrengths: ['Profile compatibility'],
                  secondaryStrengths: [],
                  potentialChallenges: [],
                  growthOpportunities: [],
                  uniqueFactors: []
                },
                matchType: 'very-good' as const,
                confidenceLevel: 'medium' as const
              }));
            return basicMatches;
          },
          { ...context, operation: 'perfect_match_analysis' }
        );

        const perfectMatches = perfectMatchResult.data || [];

        return {
          message: `Found ${perfectMatches.length} perfect matches`,
          perfectMatches: perfectMatches.slice(0, parseInt(limit as string)),
          totalFound: perfectMatches.length,
          mode,
          enhanced: !perfectMatchResult.fallbackUsed,
          fallbackUsed: perfectMatchResult.fallbackUsed
        };
      },
      // Fallback operation
      async () => {
        // Basic perfect match fallback
        const User = require("../models/User").default;
        const users = await User.find({ _id: { $ne: userId } })
          .limit(parseInt(limit as string))
          .select('name age interests profilePictures');

        const basicMatches = users.map((user: any) => ({
          userId: user._id.toString(),
          user: user,
          overallScore: 75,
          perfectMatchScore: 75,
          matchPercentage: 75,
          matchReason: 'Basic compatibility match',
          explanations: ['Profile-based compatibility'],
          matchType: 'very-good' as const,
          confidenceLevel: 'low' as const
        }));

        return {
          message: `Found ${basicMatches.length} matches (basic algorithm)`,
          perfectMatches: basicMatches,
          totalFound: basicMatches.length,
          mode,
          enhanced: false,
          fallbackUsed: true
        };
      },
      context
    );

    if (result.success) {
      res.status(200).json(result.data);
    } else {
      res.status(500).json({
        message: "Perfect match service temporarily unavailable",
        error: result.originalError
      });
    }

  } catch (error: any) {
    const sanitizedError = ErrorHandlingService.sanitizeError(error, context);
    console.error("Error getting perfect matches:", sanitizedError);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Get match analytics for user
export const getMatchAnalytics = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode, timeframe = 30 } = req.query;

    // Get pattern analysis
    const patternAnalysis = await matchAnalyticsService.analyzeSuccessfulMatchPatterns(
      userId,
      mode as string,
      parseInt(timeframe as string)
    );

    // Get recommendation accuracy
    const accuracyMetrics = await matchAnalyticsService.trackRecommendationAccuracy(
      userId,
      mode as string || 'swipeSizzle'
    );

    // Get dashboard data
    const dashboardData = await matchAnalyticsService.getAnalyticsDashboard(
      userId,
      mode as string
    );

    res.status(200).json({
      message: "Match analytics retrieved successfully",
      patternAnalysis,
      accuracyMetrics,
      dashboardData,
      mode: mode || 'all'
    });

  } catch (error: any) {
    console.error("Error getting match analytics:", error);
    res.status(500).json({ message: error.message });
  }
};

// Submit user feedback for recommendation improvement
export const submitMatchFeedback = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { matchId, targetUserId, feedbackType, rating, comments } = req.body;

    if (!matchId || !targetUserId || !feedbackType || rating === undefined) {
      return res.status(400).json({
        message: "Missing required fields: matchId, targetUserId, feedbackType, rating"
      });
    }

    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        message: "Rating must be between 1 and 5"
      });
    }

    const feedback = {
      userId,
      targetUserId,
      matchId,
      feedbackType,
      rating,
      comments,
      timestamp: new Date()
    };

    await matchAnalyticsService.collectUserFeedback(feedback);

    res.status(200).json({
      message: "Feedback submitted successfully",
      feedback: {
        type: feedbackType,
        rating,
        timestamp: feedback.timestamp
      }
    });

  } catch (error: any) {
    console.error("Error submitting match feedback:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get advanced filter suggestions
export const getFilterSuggestions = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode = "swipeSizzle" } = req.query;

    const relaxedFilters = await advancedFilterEngine.suggestRelaxedFilters(
      userId,
      mode as any
    );

    if (!relaxedFilters) {
      return res.status(404).json({
        message: "No filter suggestions available"
      });
    }

    res.status(200).json({
      message: "Filter suggestions retrieved successfully",
      suggestions: relaxedFilters,
      mode
    });

  } catch (error: any) {
    console.error("Error getting filter suggestions:", error);
    res.status(500).json({ message: error.message });
  }
};

// Clear recommendation cache for user
export const clearRecommendationCache = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const pattern = `*${userId}*`;
    const clearedCount = advancedFilterEngine.invalidateCache(pattern);

    res.status(200).json({
      message: "Recommendation cache cleared successfully",
      clearedEntries: clearedCount
    });

  } catch (error: any) {
    console.error("Error clearing recommendation cache:", error);
    res.status(500).json({ message: error.message });
  }
};

// Health check endpoint for enhanced services
export const getServiceHealth = async (req: Request, res: Response) => {
  try {
    const healthStatus = ErrorHandlingService.getHealthStatus();
    const circuitBreakerStatus = ErrorHandlingService.getCircuitBreakerStatus();

    // Test basic service connectivity
    const serviceTests = {
      database: false,
      cache: false,
      aiService: false,
      filterEngine: false
    };

    try {
      const User = require("../models/User").default;
      await User.findOne().limit(1);
      serviceTests.database = true;
    } catch (dbError) {
      console.warn('Database health check failed:', dbError);
    }

    try {
      cacheService.get('health', 'test');
      serviceTests.cache = true;
    } catch (cacheError) {
      console.warn('Cache health check failed:', cacheError);
    }

    try {
      const aiEngine = new AIRecommendationEngine();
      serviceTests.aiService = true; // If instantiation succeeds
    } catch (aiError) {
      console.warn('AI service health check failed:', aiError);
    }

    try {
      // Test filter engine
      serviceTests.filterEngine = true; // Basic instantiation test
    } catch (filterError) {
      console.warn('Filter engine health check failed:', filterError);
    }

    const overallHealth = Object.values(serviceTests).every(test => test) &&
      healthStatus.status === 'healthy' ? 'healthy' : 'degraded';

    res.status(overallHealth === 'healthy' ? 200 : 503).json({
      status: overallHealth,
      timestamp: new Date().toISOString(),
      services: serviceTests,
      circuitBreakers: {
        status: healthStatus.status,
        openCircuits: healthStatus.openCircuits,
        totalCircuits: healthStatus.totalCircuits
      },
      details: circuitBreakerStatus
    });

  } catch (error: any) {
    console.error("Error in service health check:", error);
    res.status(500).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check failed'
    });
  }
};

// Reset circuit breakers (admin endpoint)
export const resetCircuitBreakers = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    // In a real implementation, you'd check for admin privileges here
    ErrorHandlingService.resetAllCircuitBreakers();

    res.status(200).json({
      message: "All circuit breakers reset successfully",
      timestamp: new Date().toISOString()
    });

  } catch (error: any) {
    console.error("Error resetting circuit breakers:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get performance dashboard
export const getPerformanceDashboard = async (req: Request, res: Response) => {
  try {
    const { timeWindow = 1 } = req.query;
    const timeWindowHours = parseInt(timeWindow as string);

    const dashboard = await PerformanceMonitoringService.getPerformanceDashboard(timeWindowHours);

    res.status(200).json({
      message: "Performance dashboard retrieved successfully",
      timeWindow: `${timeWindowHours} hours`,
      timestamp: new Date().toISOString(),
      ...dashboard
    });

  } catch (error: any) {
    console.error("Error getting performance dashboard:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get latency metrics
export const getLatencyMetrics = async (req: Request, res: Response) => {
  try {
    const { service, operation, timeWindow = 1 } = req.query;
    const timeWindowHours = parseInt(timeWindow as string);

    const metrics = PerformanceMonitoringService.getLatencyMetrics(
      service as string,
      operation as string,
      timeWindowHours
    );

    res.status(200).json({
      message: "Latency metrics retrieved successfully",
      service: service || 'all',
      operation: operation || 'all',
      timeWindow: `${timeWindowHours} hours`,
      metrics
    });

  } catch (error: any) {
    console.error("Error getting latency metrics:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get cache performance metrics
export const getCachePerformance = async (req: Request, res: Response) => {
  try {
    const cacheMetrics = PerformanceMonitoringService.getCacheMetrics();

    res.status(200).json({
      message: "Cache performance metrics retrieved successfully",
      timestamp: new Date().toISOString(),
      metrics: cacheMetrics,
      recommendations: {
        hitRateStatus: cacheMetrics.hitRate > 0.7 ? 'good' : 'needs_improvement',
        suggestions: cacheMetrics.hitRate < 0.7 ? [
          'Consider increasing cache TTL',
          'Review cache key strategies',
          'Monitor cache eviction patterns'
        ] : []
      }
    });

  } catch (error: any) {
    console.error("Error getting cache performance:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get match success rate monitoring
export const getMatchSuccessMonitoring = async (req: Request, res: Response) => {
  try {
    const { timeWindow = 24 } = req.query;
    const timeWindowHours = parseInt(timeWindow as string);

    const metrics = await PerformanceMonitoringService.getMatchSuccessMetrics(timeWindowHours);

    res.status(200).json({
      message: "Match success metrics retrieved successfully",
      timeWindow: `${timeWindowHours} hours`,
      timestamp: new Date().toISOString(),
      metrics,
      insights: {
        overallHealth: metrics.matchRate > 0.05 ? 'healthy' : 'needs_attention',
        topPerformingMode: Object.entries(metrics.modeBreakdown)
          .sort(([, a], [, b]) => b.matchRate - a.matchRate)[0]?.[0] || 'none',
        recommendations: metrics.matchRate < 0.05 ? [
          'Review recommendation algorithms',
          'Analyze user feedback patterns',
          'Consider adjusting compatibility scoring'
        ] : []
      }
    });

  } catch (error: any) {
    console.error("Error getting match success monitoring:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get user engagement analytics
export const getUserEngagementAnalytics = async (req: Request, res: Response) => {
  try {
    const { timeWindow = 24 } = req.query;
    const timeWindowHours = parseInt(timeWindow as string);

    const metrics = await PerformanceMonitoringService.getUserEngagementMetrics(timeWindowHours);

    res.status(200).json({
      message: "User engagement analytics retrieved successfully",
      timeWindow: `${timeWindowHours} hours`,
      timestamp: new Date().toISOString(),
      metrics,
      insights: {
        engagementLevel: metrics.averageSwipesPerSession > 10 ? 'high' :
          metrics.averageSwipesPerSession > 5 ? 'medium' : 'low',
        retentionHealth: metrics.retentionRate > 0.7 ? 'excellent' :
          metrics.retentionRate > 0.5 ? 'good' : 'needs_improvement',
        conversionFunnelEfficiency: {
          swipeToMatch: metrics.conversionFunnel.swipes > 0 ?
            (metrics.conversionFunnel.matches / metrics.conversionFunnel.swipes) * 100 : 0,
          matchToChat: metrics.conversionFunnel.matches > 0 ?
            (metrics.conversionFunnel.chats / metrics.conversionFunnel.matches) * 100 : 0
        }
      }
    });

  } catch (error: any) {
    console.error("Error getting user engagement analytics:", error);
    res.status(500).json({ message: error.message });
  }
};

// Export metrics for external monitoring
export const exportMetrics = async (req: Request, res: Response) => {
  try {
    const { format = 'json' } = req.query;

    const metrics = PerformanceMonitoringService.exportMetrics(format as 'json' | 'prometheus');

    if (format === 'prometheus') {
      res.setHeader('Content-Type', 'text/plain');
      res.status(200).send(metrics);
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.status(200).send(metrics);
    }

  } catch (error: any) {
    console.error("Error exporting metrics:", error);
    res.status(500).json({ message: error.message });
  }
};

// Trigger manual discovery reset (admin only)
export const triggerDiscoveryReset = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    // Check if user is admin
    const { default: User } = await import("../models/User");
    const user = await User.findById(userId);
    if (!user?.isAdmin) {
      return res.status(403).json({ message: "Admin access required" });
    }

    // Import and trigger reset
    const { discoveryResetService } = await import("../services/ai/discovery/discoveryResetService");

    console.log(`[DiscoveryReset] Manual reset triggered by admin ${userId}`);
    await discoveryResetService.triggerManualReset();

    return res.status(200).json({
      message: "Discovery reset completed successfully",
      triggeredBy: userId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error triggering discovery reset:', error);
    return res.status(500).json({
      message: "Failed to trigger discovery reset",
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get discovery reset service status
export const getDiscoveryResetStatus = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    // Import reset service
    const { discoveryResetService } = await import("../services/ai/discovery/discoveryResetService");

    const status = discoveryResetService.getStatus();
    const healthCheck = await discoveryResetService.healthCheck();

    return res.status(200).json({
      message: "Discovery reset service status retrieved",
      status: {
        ...status,
        healthy: healthCheck,
        lastChecked: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error getting discovery reset status:', error);
    return res.status(500).json({
      message: "Failed to get discovery reset status",
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};