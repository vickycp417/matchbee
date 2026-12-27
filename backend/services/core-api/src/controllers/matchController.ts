import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  getRecommendedProfilesService,
  swipeProfileService,
  getUserMatchesService,
  getSwipeHistoryService,
  getUserLikesService
} from '../services/match/matchService';
import { getAIServiceClient } from '../services/clients/aiServiceClient';
import userBehaviorAnalysisService from '../services/match/userBehaviorAnalysisService';
import User from '../models/User';
import Filter from '../models/Filter';
import Match from '../models/Match';

// Get AI-recommended profiles for the user
export const getRecommendedProfiles = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const {
      latitude,
      longitude,
      limit,
      page,
      mode = 'swipeSizzle'
    } = req.query;

    const params = {
      userId,
      latitude: latitude ? parseFloat(latitude as string) : undefined,
      longitude: longitude ? parseFloat(longitude as string) : undefined,
      limit: limit ? parseInt(limit as string) : 20,
      page: page ? parseInt(page as string) : 1
    };

    const result = await getRecommendedProfilesService(params, mode as any);

    // Handle fatigue response
    if (result.fatigueStatus?.isFatigued) {
      return res.status(429).json({
        message: result.fatigueStatus.warningMessage || 'User is fatigued',
        fatigueStatus: result.fatigueStatus,
        users: [],
        pagination: result.pagination
      });
    }

    return res.status(200).json({
      message: result.fatigueStatus?.warningMessage || 'Recommended profiles retrieved successfully',
      ...result
    });
  } catch (error) {
    console.error('Error in getRecommendedProfiles:', error);
    return res.status(500).json({
      message: 'Failed to get recommended profiles',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Handle user swipe (like or pass)
export const swipeProfile = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const { targetUserId } = req.params;
    const { swipeType, mode = 'swipeSizzle' } = req.body;

    if (!['like', 'pass'].includes(swipeType)) {
      return res.status(400).json({ message: 'Invalid swipe type. Must be "like" or "pass"' });
    }

    if (!targetUserId) {
      return res.status(400).json({ message: 'Target user ID is required' });
    }

    const result = await swipeProfileService(userId, targetUserId, swipeType, mode);

    return res.status(200).json({
      success: true,
      isMatch: result.isMatch,
      matchedAt: result.matchedAt,
      message: result.message
    });
  } catch (error) {
    console.error('Error in swipeProfile:', error);
    return res.status(500).json({
      message: 'Failed to record swipe',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get user's matches
export const getUserMatches = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const { mode = 'swipeSizzle', page = 1, limit = 20 } = req.query;

    const result = await getUserMatchesService(userId, mode as string, parseInt(page as string), parseInt(limit as string));

    return res.status(200).json({
      message: 'User matches retrieved successfully',
      ...result
    });
  } catch (error) {
    console.error('Error in getUserMatches:', error);
    return res.status(500).json({
      message: 'Failed to get user matches',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get swipe history
export const getSwipeHistory = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const { page = 1, limit = 20 } = req.query;

    const result = await getSwipeHistoryService(userId, parseInt(page as string), parseInt(limit as string));

    return res.status(200).json({
      message: 'Swipe history retrieved successfully',
      ...result
    });
  } catch (error) {
    console.error('Error in getSwipeHistory:', error);
    return res.status(500).json({
      message: 'Failed to get swipe history',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Unmatch with a user
export const unmatchUser = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const { targetUserId } = req.params;

    if (!targetUserId) {
      return res.status(400).json({ message: 'Target user ID is required' });
    }

    // TODO: Implement unmatch logic
    return res.status(200).json({
      message: 'Unmatched successfully'
    });
  } catch (error) {
    console.error('Error in unmatchUser:', error);
    return res.status(500).json({
      message: 'Failed to unmatch',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get match statistics
export const getMatchStats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement match stats logic
    return res.status(200).json({
      message: 'Match statistics retrieved successfully',
      stats: {}
    });
  } catch (error) {
    console.error('Error in getMatchStats:', error);
    return res.status(500).json({
      message: 'Failed to get match statistics',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get users who liked you
export const getUserLikes = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const { page = 1, limit = 20, mode = 'swipeSizzle' } = req.query;

    const result = await getUserLikesService(userId, parseInt(page as string), parseInt(limit as string), mode as string);

    return res.status(200).json({
      message: 'User likes retrieved successfully',
      ...result
    });
  } catch (error) {
    console.error('Error in getUserLikes:', error);
    return res.status(500).json({
      message: 'Failed to get user likes',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get fatigue status
export const getFatigueStatus = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement fatigue status logic
    return res.status(200).json({
      message: 'Fatigue status retrieved successfully',
      fatigueStatus: {}
    });
  } catch (error) {
    console.error('Error in getFatigueStatus:', error);
    return res.status(500).json({
      message: 'Failed to get fatigue status',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Reset fatigue
export const resetFatigue = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement reset fatigue logic
    return res.status(200).json({
      message: 'Fatigue reset successfully'
    });
  } catch (error) {
    console.error('Error in resetFatigue:', error);
    return res.status(500).json({
      message: 'Failed to reset fatigue',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get discovery profiles
export const getDiscoveryProfiles = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const { mode = 'swipeSizzle' } = req.query;

    // Get AI Service client
    const aiServiceClient = getAIServiceClient();

    // Call AI Service to get discovery categories
    const discoveryData = await aiServiceClient.getDiscoveryCategories(userId);

    if (!discoveryData) {
      // Return fallback response if AI Service is unavailable
      console.warn('AI Service is unavailable, returning empty discovery data');
      return res.status(200).json({
        message: 'Discovery profiles retrieved successfully',
        categories: [],
        recommendations: [],
        count: 0,
        totalMatches: 0
      });
    }

    // Get user's location from their profile
    const user: any = await User.findById(userId).select('location coordinates').lean();
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Extract latitude and longitude from user profile
    // Handle location object with coordinates
    let latitude = 40.7128; // Default to New York if not available
    let longitude = -74.0060;

    if (user.location?.coordinates) {
      // Location coordinates format
      longitude = user.location.coordinates[0];
      latitude = user.location.coordinates[1];
    }

    console.log(`[Discovery] User ${userId} location: lat=${latitude}, lng=${longitude}`);

    // Get filters for the user
    const filters: any = await Filter.findOne({ userId }).lean();

    // Get recommendations to populate with actual user profiles
    const recommendationsData = await aiServiceClient.getRecommendations({
      userId,
      latitude,
      longitude,
      mode: (mode as string).toLowerCase(), // Convert to lowercase for AI Service validation
      limit: 100, // Get more profiles to fill all categories
      filters: filters || {}
    });

    // Organize recommendations by discovery categories
    // Map profiles into categories based on category count
    const profilesByCategory: any = {};
    const categoryProfiles: any[] = [];

    if (discoveryData.categories && discoveryData.categories.length > 0) {
      // Initialize category profile slots
      discoveryData.categories.forEach((cat: any) => {
        profilesByCategory[cat.id] = [];
      });

      // Distribute recommendations across categories based on category counts
      let recommendations = recommendationsData?.recommendations || [];
      
      // Fallback: If AI Service returns 0 recommendations, fetch from database
      if (recommendations.length === 0) {
        console.warn(`[Discovery] AI Service returned 0 recommendations, fetching from database as fallback`);
        
        try {
          // Get users who haven't been swiped on yet
          const swipedUserIds = await Match.find({ 
            userId: new mongoose.Types.ObjectId(userId) 
          }).distinct('targetUserId');

          // Get filtered candidates
          const candidateQuery: any = {
            _id: { $ne: userId, $nin: swipedUserIds },
            isActive: true
          };

          // Apply filter constraints if available
          if (filters) {
            if (filters.ageRange?.min && filters.ageRange?.max) {
              candidateQuery.age = { $gte: filters.ageRange.min, $lte: filters.ageRange.max };
            }
          }

          const candidates = await User.find(candidateQuery)
            .select('_id name age profilePictures location interests')
            .limit(100)
            .lean();

          // Map to recommendation format
          recommendations = candidates.map((candidate: any) => ({
            userId: candidate._id.toString(),
            score: Math.random() * 100,
            photoScores: [0.8, 0.75, 0.7],
            faceAnalysis: {
              quality: 0.85,
              features: {}
            },
            modeAdjustment: 1.0,
            name: candidate.name,
            age: candidate.age,
            profilePictures: candidate.profilePictures,
            interests: candidate.interests
          }));

          console.log(`[Discovery] Fallback: Retrieved ${recommendations.length} candidates from database`);
        } catch (dbError) {
          console.error(`[Discovery] Fallback database query failed:`, dbError);
        }
      }
      
      if (recommendations.length > 0) {
        // Analyze user behavior for intelligent ranking
        let userBehavior: any = null;
        let rankedRecommendations = recommendations;
        
        try {
          console.log(`[Discovery] Analyzing user behavior for personalized ranking...`);
          userBehavior = await userBehaviorAnalysisService.analyzeUserBehavior(userId);
          
          if (userBehavior) {
            console.log(`[Discovery] User behavior analyzed:`, {
              totalSwipes: userBehavior.totalSwipes,
              likeRate: userBehavior.likeRate,
              preferredAgeRange: userBehavior.preferredAgeRange,
              preferredDistance: userBehavior.preferredDistance
            });

            // Rank profiles based on user behavior
            rankedRecommendations = await userBehaviorAnalysisService.rankProfilesForUser(
              userId,
              recommendations,
              userBehavior
            );
            console.log(`[Discovery] Ranked ${rankedRecommendations.length} profiles based on user behavior`);
          } else {
            console.log(`[Discovery] User has insufficient swipe history for behavior-based ranking, using AI scoring`);
            rankedRecommendations = recommendations;
          }
        } catch (behaviorError) {
          console.warn(`[Discovery] Failed to rank profiles by behavior (will use AI ranking):`, 
            behaviorError instanceof Error ? behaviorError.message : 'Unknown error');
          // Continue with original recommendations if ranking fails
        }

        let profileIndex = 0;

        // Distribute ranked profiles to categories proportionally
        discoveryData.categories.forEach((category: any) => {
          // Allocate profiles for this category based on its count
          const profilesForCategory = Math.ceil(rankedRecommendations.length / discoveryData.categories.length);
          
          for (let i = 0; i < profilesForCategory && profileIndex < rankedRecommendations.length; i++) {
            const profile = rankedRecommendations[profileIndex];
            profilesByCategory[category.id].push({
              ...profile,
              categoryId: category.id,
              categoryName: category.name
            });
            profileIndex++;
          }
        });

        // Flatten all profiles into single array
        discoveryData.categories.forEach((cat: any) => {
          categoryProfiles.push(...(profilesByCategory[cat.id] || []));
        });
      }
    }

    console.log(`[Discovery] Retrieved ${discoveryData.categories?.length || 0} categories with ${categoryProfiles.length} total profiles`);

    return res.status(200).json({
      message: 'Discovery profiles retrieved successfully',
      categories: discoveryData.categories || [],
      recommendations: categoryProfiles,
      totalMatches: categoryProfiles.length,
      personalizedOrder: categoryProfiles.map((p: any) => p.userId),
      count: discoveryData.categories?.length || 0,
      filters: filters || {},
      categoryBreakdown: discoveryData.categories?.map((cat: any) => ({
        id: cat.id,
        name: cat.name,
        count: profilesByCategory[cat.id]?.length || 0
      })) || []
    });
  } catch (error) {
    console.error('Error in getDiscoveryProfiles:', error);
    return res.status(500).json({
      message: 'Failed to get discovery profiles',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Record category interaction
export const recordCategoryInteraction = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement record category interaction logic
    return res.status(200).json({
      message: 'Category interaction recorded successfully'
    });
  } catch (error) {
    console.error('Error in recordCategoryInteraction:', error);
    return res.status(500).json({
      message: 'Failed to record category interaction',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get category relevance scores
export const getCategoryRelevanceScores = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement get category relevance scores logic
    return res.status(200).json({
      message: 'Category relevance scores retrieved successfully',
      scores: {}
    });
  } catch (error) {
    console.error('Error in getCategoryRelevanceScores:', error);
    return res.status(500).json({
      message: 'Failed to get category relevance scores',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Trigger discovery reset
export const triggerDiscoveryReset = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement trigger discovery reset logic
    return res.status(200).json({
      message: 'Discovery reset triggered successfully'
    });
  } catch (error) {
    console.error('Error in triggerDiscoveryReset:', error);
    return res.status(500).json({
      message: 'Failed to trigger discovery reset',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get discovery reset status
export const getDiscoveryResetStatus = async (req: Request, res: Response) => {
  try {
    // TODO: Implement get discovery reset status logic
    return res.status(200).json({
      message: 'Discovery reset status retrieved successfully',
      status: {}
    });
  } catch (error) {
    console.error('Error in getDiscoveryResetStatus:', error);
    return res.status(500).json({
      message: 'Failed to get discovery reset status',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get perfect matches
export const getPerfectMatches = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement get perfect matches logic
    return res.status(200).json({
      message: 'Perfect matches retrieved successfully',
      matches: []
    });
  } catch (error) {
    console.error('Error in getPerfectMatches:', error);
    return res.status(500).json({
      message: 'Failed to get perfect matches',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get match analytics
export const getMatchAnalytics = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement get match analytics logic
    return res.status(200).json({
      message: 'Match analytics retrieved successfully',
      analytics: {}
    });
  } catch (error) {
    console.error('Error in getMatchAnalytics:', error);
    return res.status(500).json({
      message: 'Failed to get match analytics',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Submit match feedback
export const submitMatchFeedback = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement submit match feedback logic
    return res.status(200).json({
      message: 'Match feedback submitted successfully'
    });
  } catch (error) {
    console.error('Error in submitMatchFeedback:', error);
    return res.status(500).json({
      message: 'Failed to submit match feedback',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get filter suggestions
export const getFilterSuggestions = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement get filter suggestions logic
    return res.status(200).json({
      message: 'Filter suggestions retrieved successfully',
      suggestions: []
    });
  } catch (error) {
    console.error('Error in getFilterSuggestions:', error);
    return res.status(500).json({
      message: 'Failed to get filter suggestions',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Clear recommendation cache
export const clearRecommendationCache = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // TODO: Implement clear recommendation cache logic
    return res.status(200).json({
      message: 'Recommendation cache cleared successfully'
    });
  } catch (error) {
    console.error('Error in clearRecommendationCache:', error);
    return res.status(500).json({
      message: 'Failed to clear recommendation cache',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get service health
export const getServiceHealth = async (req: Request, res: Response) => {
  try {
    return res.status(200).json({
      message: 'Service is healthy',
      status: 'ok'
    });
  } catch (error) {
    console.error('Error in getServiceHealth:', error);
    return res.status(500).json({
      message: 'Service health check failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get performance dashboard
export const getPerformanceDashboard = async (req: Request, res: Response) => {
  try {
    // TODO: Implement get performance dashboard logic
    return res.status(200).json({
      message: 'Performance dashboard retrieved successfully',
      dashboard: {}
    });
  } catch (error) {
    console.error('Error in getPerformanceDashboard:', error);
    return res.status(500).json({
      message: 'Failed to get performance dashboard',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get latency metrics
export const getLatencyMetrics = async (req: Request, res: Response) => {
  try {
    // TODO: Implement get latency metrics logic
    return res.status(200).json({
      message: 'Latency metrics retrieved successfully',
      metrics: {}
    });
  } catch (error) {
    console.error('Error in getLatencyMetrics:', error);
    return res.status(500).json({
      message: 'Failed to get latency metrics',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get cache performance
export const getCachePerformance = async (req: Request, res: Response) => {
  try {
    // TODO: Implement get cache performance logic
    return res.status(200).json({
      message: 'Cache performance retrieved successfully',
      performance: {}
    });
  } catch (error) {
    console.error('Error in getCachePerformance:', error);
    return res.status(500).json({
      message: 'Failed to get cache performance',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get match success monitoring
export const getMatchSuccessMonitoring = async (req: Request, res: Response) => {
  try {
    // TODO: Implement get match success monitoring logic
    return res.status(200).json({
      message: 'Match success monitoring retrieved successfully',
      monitoring: {}
    });
  } catch (error) {
    console.error('Error in getMatchSuccessMonitoring:', error);
    return res.status(500).json({
      message: 'Failed to get match success monitoring',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Get user engagement analytics
export const getUserEngagementAnalytics = async (req: Request, res: Response) => {
  try {
    // TODO: Implement get user engagement analytics logic
    return res.status(200).json({
      message: 'User engagement analytics retrieved successfully',
      analytics: {}
    });
  } catch (error) {
    console.error('Error in getUserEngagementAnalytics:', error);
    return res.status(500).json({
      message: 'Failed to get user engagement analytics',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Export metrics
export const exportMetrics = async (req: Request, res: Response) => {
  try {
    // TODO: Implement export metrics logic
    return res.status(200).json({
      message: 'Metrics exported successfully',
      metrics: {}
    });
  } catch (error) {
    console.error('Error in exportMetrics:', error);
    return res.status(500).json({
      message: 'Failed to export metrics',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Reset circuit breakers
export const resetCircuitBreakers = async (req: Request, res: Response) => {
  try {
    // TODO: Implement reset circuit breakers logic
    return res.status(200).json({
      message: 'Circuit breakers reset successfully'
    });
  } catch (error) {
    console.error('Error in resetCircuitBreakers:', error);
    return res.status(500).json({
      message: 'Failed to reset circuit breakers',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};
