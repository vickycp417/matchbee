/**
 * Match Suggestions Controller
 * Handles /api/matches endpoint with intelligent matching
 */

import { Request, Response } from 'express';

const Logger = require('../../utils/logger').default;
const { MatchSuggestionService } = require('../../services/match/matchSuggestionService');

const logger = new Logger('MatchSuggestionsController');
const matchSuggestionService = new MatchSuggestionService();

/**
 * GET /api/matches
 * Generate match profile suggestions for the authenticated user
 * 
 * Query Parameters:
 * - mode: dating mode (swipeSizzle, ninja, backdoor, roam)
 * - page: pagination page number (default: 1)
 * - limit: results per page (default: 20)
 */
export const getMatchSuggestions = async (req: any, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: 'User not authenticated' 
      });
    }

    const { mode = 'swipeSizzle', page = 1, limit = 20 } = req.query;

    console.log(`🎯 [MatchSuggestions] Fetching matches for user: ${userId}`, {
      mode,
      page: parseInt(page as string),
      limit: parseInt(limit as string)
    });

    // Validate input
    if (parseInt(page as string) < 1 || parseInt(limit as string) < 1) {
      return res.status(400).json({
        success: false,
        message: 'Page and limit must be positive integers'
      });
    }

    if (parseInt(limit as string) > 100) {
      return res.status(400).json({
        success: false,
        message: 'Limit cannot exceed 100'
      });
    }

    // Generate match suggestions
    const result = await matchSuggestionService.generateMatchSuggestions(
      userId,
      mode as string,
      parseInt(page as string),
      parseInt(limit as string)
    );

    console.log(`✅ [MatchSuggestions] Generated ${result.data?.profiles?.length || 0} matches`, {
      userId,
      algorithm: result.data?.recommendations?.matchAlgorithm,
      averageScore: result.data?.recommendations?.averageRelevanceScore
    });

    res.status(200).json(result);

  } catch (error: any) {
    logger.error('❌ [MatchSuggestions] Error generating matches', error as Error, {
      userId: (req as any).user?.id
    });

    res.status(500).json({
      success: false,
      message: 'Failed to generate match suggestions',
      error: error.message
    });
  }
};

/**
 * GET /api/matches/:profileId
 * Get details of a specific match profile
 */
export const getMatchProfile = async (req: any, res: Response) => {
  try {
    const userId = req.user?.id;
    const { profileId } = req.params;

    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: 'User not authenticated' 
      });
    }

    const User = require('../../models/User').default;

    console.log(`👁️ [MatchProfile] Fetching profile details`, {
      viewer: userId,
      profile: profileId
    });

    const profile = await User.findById(profileId).select(
      'name age gender bio interests profilePictures location job education'
    );

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    console.log(`✅ [MatchProfile] Profile retrieved`, { profileId });

    res.status(200).json({
      success: true,
      data: {
        profile: profile.toObject()
      }
    });

  } catch (error: any) {
    logger.error('❌ [MatchProfile] Error fetching profile', error as Error);

    res.status(500).json({
      success: false,
      message: 'Failed to fetch profile',
      error: error.message
    });
  }
};

/**
 * GET /api/matches/stats
 * Get matching statistics for the user
 */
export const getMatchStats = async (req: any, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: 'User not authenticated' 
      });
    }

    const Match = require('../../models/Match').default;

    console.log(`📊 [MatchStats] Fetching match statistics`, { userId });

    const likes = await Match.countDocuments({ userId, swipeType: 'like' });
    const passes = await Match.countDocuments({ userId, swipeType: 'pass' });
    const matches = await Match.countDocuments({ 
      $or: [
        { userId, isMatch: true },
        { targetUserId: userId, isMatch: true }
      ]
    });

    const totalSwipes = likes + passes;
    const matchRate = totalSwipes > 0 ? Math.round((matches / totalSwipes) * 100) : 0;

    console.log(`✅ [MatchStats] Statistics retrieved`, {
      userId,
      likes,
      passes,
      matches,
      matchRate
    });

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalLikes: likes,
          totalPasses: passes,
          totalMatches: matches,
          totalSwipes,
          matchRate: `${matchRate}%`,
          engagement: {
            active: totalSwipes > 0,
            lastActive: new Date()
          }
        }
      }
    });

  } catch (error: any) {
    logger.error('❌ [MatchStats] Error fetching statistics', error as Error);

    res.status(500).json({
      success: false,
      message: 'Failed to fetch match statistics',
      error: error.message
    });
  }
};

export default {
  getMatchSuggestions,
  getMatchProfile,
  getMatchStats
};
