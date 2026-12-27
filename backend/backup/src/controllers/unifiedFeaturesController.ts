/**
 * Unified Features Controller
 * 
 * Handles all unified features across all dating modes:
 * - Mode-aware matching and recommendations
 * - Cross-mode chat management
 * - Mode-specific filtering
 * - Who likes you (by mode)
 * - Analytics across modes
 */

import { Request, Response } from 'express';
import { 
  getUserLikesService, 
  getUserLikesCountService,
  getUserMatchesService
} from '../services/core/matching/matchService';
import { getAllUserChatsService } from '../services/core/chat/chatService';
import UnifiedFilterService from '../services/filtering/legacy/unifiedFilterService';
import Match from '../models/Match';
import mongoose from 'mongoose';

// Get user's activity across all modes
export const getUserDashboard = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // Get data across all modes
    const [allChats, allMatches, allLikes] = await Promise.all([
      getAllUserChatsService(userId),
      getUserAllMatches(userId),
      getUserAllLikes(userId)
    ]);

    res.status(200).json({
      message: 'Dashboard data retrieved successfully',
      data: {
        chats: allChats,
        matches: allMatches,
        likes: allLikes
      }
    });
  } catch (error: any) {
    console.error('Error getting user dashboard:', error);
    res.status(500).json({ message: error.message });
  }
};



// Get likes across all modes or specific mode
export const getUnifiedLikes = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const { mode, page = 1, limit = 20 } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);

    if (mode && !['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode as string)) {
      return res.status(400).json({ message: 'Invalid mode specified' });
    }

    let likes, totalCount;
    
    if (mode) {
      // Get likes for specific mode
      [likes, totalCount] = await Promise.all([
        getUserLikesService(userId, pageNum, limitNum, mode as any),
        getUserLikesCountService(userId, mode as any)
      ]);
    } else {
      // Get likes across all modes
      [likes, totalCount] = await Promise.all([
        getUserAllLikes(userId, pageNum, limitNum),
        getUserAllLikesCount(userId)
      ]);
    }

    const hasMore = (pageNum * limitNum) < totalCount;

    res.status(200).json({
      message: 'Likes retrieved successfully',
      data: {
        likes,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalCount,
          hasMore
        }
      },
      mode: mode || 'all'
    });
  } catch (error: any) {
    console.error('Error getting unified likes:', error);
    res.status(500).json({ message: error.message });
  }
};





// Get/Update user filters by mode
export const getUserFiltersByMode = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const { mode } = req.params;

    if (!['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode)) {
      return res.status(400).json({ message: 'Invalid mode specified' });
    }

    const filters = await UnifiedFilterService.getUserFilters(userId, mode as any);

    res.status(200).json({
      message: `${mode} filters retrieved successfully`,
      data: filters,
      mode
    });
  } catch (error: any) {
    console.error('Error getting user filters by mode:', error);
    res.status(500).json({ message: error.message });
  }
};

export const updateUserFiltersByMode = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const { mode } = req.params;
    const filterData = req.body;

    if (!['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode)) {
      return res.status(400).json({ message: 'Invalid mode specified' });
    }

    const updatedFilters = await UnifiedFilterService.updateUserFilters(
      userId, 
      mode as any, 
      filterData
    );

    res.status(200).json({
      message: `${mode} filters updated successfully`,
      data: updatedFilters,
      mode
    });
  } catch (error: any) {
    console.error('Error updating user filters by mode:', error);
    res.status(500).json({ message: error.message });
  }
};

// Get all filters across modes
export const getAllUserFilters = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const allFilters = await UnifiedFilterService.getAllUserFilters(userId);

    res.status(200).json({
      message: 'All user filters retrieved successfully',
      data: allFilters
    });
  } catch (error: any) {
    console.error('Error getting all user filters:', error);
    res.status(500).json({ message: error.message });
  }
};

// Get user analytics across all modes
export const getUserAnalytics = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // Get comprehensive analytics
    const analytics = await generateUserAnalytics(userId);

    res.status(200).json({
      message: 'User analytics retrieved successfully',
      data: analytics
    });
  } catch (error: any) {
    console.error('Error getting user analytics:', error);
    res.status(500).json({ message: error.message });
  }
};

// Helper Functions

async function getUserAllMatches(userId: string) {
  const allModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
  const matchesByMode: any = {};

  for (const mode of allModes) {
    matchesByMode[mode] = await getUserMatchesService(userId, mode as any);
  }

  return matchesByMode;
}

async function getUserAllLikes(userId: string, page = 1, limit = 20) {
  const allLikes = await Match.find({
    targetUserId: new mongoose.Types.ObjectId(userId),
    swipeType: 'like',
    isMatch: false
  })
  .populate('userId', 'name profilePictures bio age mode')
  .sort({ createdAt: -1 })
  .skip((page - 1) * limit)
  .limit(limit);

  // Group by mode
  const likesByMode = allLikes.reduce((acc: any, like: any) => {
    const mode = like.mode || 'swipeSizzle';
    if (!acc[mode]) acc[mode] = [];
    acc[mode].push(like);
    return acc;
  }, {});

  return {
    likesByMode,
    totalLikes: allLikes,
    counts: Object.keys(likesByMode).reduce((acc: any, mode) => {
      acc[mode] = likesByMode[mode].length;
      return acc;
    }, {})
  };
}

async function getUserAllLikesCount(userId: string) {
  return await Match.countDocuments({
    targetUserId: new mongoose.Types.ObjectId(userId),
    swipeType: 'like',
    isMatch: false
  });
}

async function generateUserAnalytics(userId: string) {
  try {
    // Get match statistics by mode
    const matchStats = await Match.aggregate([
      { 
        $match: { 
          $or: [
            { userId: new mongoose.Types.ObjectId(userId) },
            { targetUserId: new mongoose.Types.ObjectId(userId) }
          ]
        } 
      },
      {
        $group: {
          _id: {
            mode: '$mode',
            swipeType: '$swipeType',
            isMatch: '$isMatch'
          },
          count: { $sum: 1 }
        }
      }
    ]);

    // Get like statistics received
    const likeStats = await Match.aggregate([
      { 
        $match: { 
          targetUserId: new mongoose.Types.ObjectId(userId),
          swipeType: 'like'
        } 
      },
      {
        $group: {
          _id: '$mode',
          count: { $sum: 1 }
        }
      }
    ]);

    // Calculate success rates by mode
    const successRates: any = {};
    const modeStats: any = {};

    matchStats.forEach(stat => {
      const mode = stat._id.mode || 'swipeSizzle';
      if (!modeStats[mode]) {
        modeStats[mode] = {
          totalSwipes: 0,
          likes: 0,
          passes: 0,
          matches: 0
        };
      }

      modeStats[mode].totalSwipes += stat.count;
      
      if (stat._id.swipeType === 'like') {
        modeStats[mode].likes += stat.count;
      } else if (stat._id.swipeType === 'pass') {
        modeStats[mode].passes += stat.count;
      }
      
      if (stat._id.isMatch) {
        modeStats[mode].matches += stat.count;
      }
    });

    // Calculate success rate for each mode
    Object.keys(modeStats).forEach(mode => {
      const stats = modeStats[mode];
      successRates[mode] = {
        matchRate: stats.likes > 0 ? (stats.matches / stats.likes) * 100 : 0,
        likeRate: stats.totalSwipes > 0 ? (stats.likes / stats.totalSwipes) * 100 : 0
      };
    });

    return {
      matchStatistics: modeStats,
      successRates,
      likesReceived: likeStats.reduce((acc: any, stat) => {
        acc[stat._id] = stat.count;
        return acc;
      }, {}),
      totalActivity: {
        totalMatches: Object.values(modeStats).reduce((sum: number, stats: any) => sum + stats.matches, 0),
        totalLikes: Object.values(modeStats).reduce((sum: number, stats: any) => sum + stats.likes, 0),
        totalSwipes: Object.values(modeStats).reduce((sum: number, stats: any) => sum + stats.totalSwipes, 0)
      }
    };
  } catch (error) {
    console.error('Error generating user analytics:', error);
    throw error;
  }
}

export default {
  getUserDashboard,
  getUnifiedLikes,
  getUserFiltersByMode,
  updateUserFiltersByMode,
  getAllUserFilters,
  getUserAnalytics
};