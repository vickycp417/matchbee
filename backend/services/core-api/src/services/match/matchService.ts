import Match from '../../models/Match';
import User from '../../models/User';
import Filter from '../../models/Filter';
import mongoose from 'mongoose';
import { getAIServiceClient } from '../clients/aiServiceClient';
import { getWorkerServiceClient } from '../clients/workerServiceClient';
import { getRecommendationCacheService } from './cacheService';
import { queueSwipeEvent, queueMatchEvent } from './eventQueueService';
import { gamificationInitService } from '../gamification/core/gamificationInitService';
import Logger from '../../utils/logger';

interface RecommendationParams {
  userId: string;
  latitude?: number;
  longitude?: number;
  limit?: number;
  page?: number;
}

interface AIRecommendationScore {
  userId: string;
  score: number;
  reasons: string[];
}

// Helper function to get users who have a specific mode enabled
async function getModeEnabledUsers(mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'): Promise<mongoose.Types.ObjectId[]> {
  let modeEnabledUserIds: mongoose.Types.ObjectId[] = [];

  if (mode === 'swipeSizzle') {
    // For swipeSizzle, get all users (default mode)
    const allUsers = await User.find({}).distinct('_id');
    modeEnabledUserIds = allUsers;
  } else {
    // For special modes, check mode enablement and active profiles
    const { UserModes } = await import('../../models/UserModes');

    const modeEnabledQuery: any = {};
    modeEnabledQuery[`modes.${mode}`] = true;
    modeEnabledQuery[`setupCompleted.${mode}`] = true;

    modeEnabledUserIds = await UserModes.find(modeEnabledQuery).distinct('userId');

    // Check active profiles for special modes
    if (mode === 'backdoor') {
      const { BackdoorProfile } = await import('../../models/BackdoorProfile');
      const activeBackdoorUserIds = await BackdoorProfile.find({ isActive: true }).distinct('userId');
      modeEnabledUserIds = modeEnabledUserIds.filter(id =>
        activeBackdoorUserIds.some(activeId => activeId.toString() === id.toString())
      );
    } else if (mode === 'ninja') {
      const { NinjaProfile } = await import('../../models/NinjaProfile');
      const activeNinjaUserIds = await NinjaProfile.find({ isActive: true }).distinct('userId');
      modeEnabledUserIds = modeEnabledUserIds.filter(id =>
        activeNinjaUserIds.some(activeId => activeId.toString() === id.toString())
      );
    } else if (mode === 'roam') {
      const { RoamProfile } = await import('../../models/RoamProfile');
      const activeRoamUserIds = await RoamProfile.find({ isActive: true }).distinct('userId');
      modeEnabledUserIds = modeEnabledUserIds.filter(id =>
        activeRoamUserIds.some(activeId => activeId.toString() === id.toString())
      );
    }
  }

  return modeEnabledUserIds;
}

// Helper function to check if a user has a specific mode enabled
async function isUserModeEnabled(userId: string, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'): Promise<boolean> {
  if (mode === 'swipeSizzle') {
    return true; // SwipeSizzle is default mode for all users
  }

  const modeEnabledUsers = await getModeEnabledUsers(mode);
  return modeEnabledUsers.some(id => id.toString() === userId);
}

export async function getRecommendedProfilesService(params: RecommendationParams, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam' = 'swipeSizzle') {
  const logger = new Logger('getRecommendedProfilesService');
  
  try {
    const { userId, latitude, longitude, page = 1 } = params;
    let limit = params.limit || 20;
    const skip = (page - 1) * limit;

    // NOTE: Cache can return stale empty results when user applies explicit filters (eg. gender).
    // We'll defer cache lookup until after we fetch the user's saved filters and skip cache
    // if the user has any explicit filters set. Cache is only used for the default no-filter flow.

    // Get current user
    const currentUser = await User.findById(userId);
    if (!currentUser) {
      throw new Error('User not found');
    }

    // Get user's filter preferences for the specific mode
    const userFilter = await Filter.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      mode: mode
    });

    // Check cache after loading userFilter. Use cache only when page=1 and user has no explicit filters.
    const cacheService = getRecommendationCacheService();
    if (page === 1 && (!userFilter || Object.keys(userFilter.toObject ? userFilter.toObject() : userFilter).length === 0)) {
      const cachedRecommendations = cacheService.get(userId, mode, latitude, longitude);
      if (cachedRecommendations) {
        logger.info('Returning cached recommendations', { userId, mode, count: cachedRecommendations.length });
        const paginatedUsers = cachedRecommendations.slice(skip, skip + limit);
        return {
          users: paginatedUsers,
          pagination: {
            page,
            limit,
            total: cachedRecommendations.length,
            hasMore: skip + limit < cachedRecommendations.length
          },
          mode: mode,
          modeStats: {
            totalModeEnabledUsers: cachedRecommendations.length,
            candidatesFound: cachedRecommendations.length,
            scoredCandidates: cachedRecommendations.length
          },
          fatigueStatus: {
            isFatigued: false
          },
          cached: true
        };
      }
    }

    // Get users that current user has already swiped on
    const swipedUserIds = await Match.find({ userId: new mongoose.Types.ObjectId(userId), mode: mode })
      .distinct('targetUserId');

    // Get users who have the specific mode enabled and setup completed
    const modeEnabledUserIds = await getModeEnabledUsers(mode);

    // Check if any users have the mode enabled
    if (mode !== 'swipeSizzle' && modeEnabledUserIds.length === 0) {
      return {
        users: [],
        pagination: {
          page,
          limit,
          total: 0,
          hasMore: false
        },
        mode: mode,
        modeStats: {
          totalModeEnabledUsers: 0,
          candidatesFound: 0,
          scoredCandidates: 0
        },
        fatigueStatus: {
          isFatigued: false,
          warningMessage: `No users found with ${mode} mode enabled.`
        }
      };
    }

    // Build base query - include mode filtering
    const blockedUsersArr = Array.isArray(currentUser.blockedUsers) ? currentUser.blockedUsers : [];
    const baseQuery: any = {
      _id: {
        $ne: new mongoose.Types.ObjectId(userId),
        $nin: [...swipedUserIds, ...blockedUsersArr]
      }
    };

    // Add mode filtering only for non-swipeSizzle modes
    if (mode !== 'swipeSizzle' && modeEnabledUserIds.length > 0) {
      const excludedIds = [...swipedUserIds, ...currentUser.blockedUsers, new mongoose.Types.ObjectId(userId)];
      const validModeUserIds = modeEnabledUserIds.filter(id =>
        !excludedIds.some(excludedId => excludedId.toString() === id.toString())
      );

      const validObjectIds = validModeUserIds.map(id =>
        typeof id === 'string' ? new mongoose.Types.ObjectId(id) : id
      );

      const filteredObjectIds = validObjectIds.filter(id => id.toString() !== userId);
      baseQuery._id = { $in: filteredObjectIds };
    }

    // Apply mode-specific filters
    if (mode === 'backdoor') {
      if (!baseQuery.lookingFor) {
        baseQuery.lookingFor = { $in: ['Something casual', 'One night adventure', 'Intimacy'] };
      }
    } else if (mode === 'roam') {
      if (!baseQuery.lookingFor) {
        baseQuery.lookingFor = { $in: ['Just friends', 'Partner in crime', 'Someone to share memes with'] };
      }
    } else if (mode === 'swipeSizzle') {
      if (!baseQuery.lookingFor) {
        baseQuery.lookingFor = { $in: ['Life partner', 'Something casual'] };
      }
    }

    // Apply user filters if they exist
    if (userFilter) {
      if (userFilter.gender) {
        // Normalize gender filter to case-insensitive matching. Accept string or array.
        if (Array.isArray(userFilter.gender)) {
          baseQuery.gender = { $in: userFilter.gender.map((g: string) => new RegExp(`^${g}$`, 'i')) };
        } else {
          baseQuery.gender = new RegExp(`^${userFilter.gender}$`, 'i');
        }
      }

      if (userFilter.ageRange) {
        const currentDate = new Date();
        const ageMin = userFilter.ageRange.min;
        const ageMax = userFilter.ageRange.max;

        const maxBirthDate = new Date(currentDate.getFullYear() - ageMin, currentDate.getMonth(), currentDate.getDate());
        const minBirthDate = new Date(currentDate.getFullYear() - ageMax - 1, currentDate.getMonth(), currentDate.getDate());

        baseQuery.dateOfBirth = {
          $gte: minBirthDate,
          $lte: maxBirthDate
        };
      }

      if (userFilter.exercise) {
        baseQuery.exercise = userFilter.exercise;
      }
      if (userFilter.drinking) {
        baseQuery.drinking = userFilter.drinking;
      }
      if (userFilter.smoking) {
        baseQuery.smoking = userFilter.smoking;
      }
      if (userFilter.lookingFor) {
        baseQuery.lookingFor = userFilter.lookingFor;
      }
      if (userFilter.kids) {
        baseQuery.kids = userFilter.kids;
      }
      if (userFilter.zodiac) {
        baseQuery.zodiac = userFilter.zodiac;
      }
      if (userFilter.religion) {
        baseQuery.religion = userFilter.religion;
      }

      if (userFilter.hometown) {
        baseQuery.hometown = { $regex: userFilter.hometown, $options: 'i' };
      }
      if (userFilter.job) {
        baseQuery.job = { $regex: userFilter.job, $options: 'i' };
      }
      if (userFilter.education) {
        baseQuery.education = { $regex: userFilter.education, $options: 'i' };
      }

      if (userFilter.interests && userFilter.interests.length > 0) {
        baseQuery.interests = { $in: userFilter.interests };
      }

      if (userFilter.landmarkFeatures && Object.keys(userFilter.landmarkFeatures).length > 0) {
        const landmarkQuery: any = {};
        Object.keys(userFilter.landmarkFeatures).forEach(key => {
          const value = (userFilter.landmarkFeatures as any)[key];
          if (value && value !== null && value !== undefined && value !== '') {
            landmarkQuery[`avgLandmarkFeatures.${key}`] = value;
          }
        });

        if (Object.keys(landmarkQuery).length > 0) {
          Object.assign(baseQuery, landmarkQuery);
        }
      }
    }

    let candidates;

    // Location-based filtering
    if (latitude && longitude && (userFilter?.nearbyOnly || userFilter?.distanceRange)) {
      const maxDistance = userFilter?.distanceRange?.max ? userFilter.distanceRange.max * 1000 : 50000;
      const radiusInRadians = (maxDistance / 1000) / 6371;
      const nearQuery: any = {
        location: {
          $geoWithin: {
            $centerSphere: [[longitude, latitude], radiusInRadians]
          }
        },
        ...baseQuery
      };

      candidates = await User.find(nearQuery)
        .select('-__v -blockedUsers')
        .limit(limit * 3)
        .lean();

      // Fallback to regular query if geolocation returns no results
      if (candidates.length === 0 && mode !== 'swipeSizzle') {
        candidates = await User.find(baseQuery)
          .select('-__v -blockedUsers')
          .sort({ lastActive: -1, profileScore: -1 })
          .limit(limit * 5)
          .lean();
      }
    } else {
      candidates = await User.find(baseQuery)
        .select('-__v -blockedUsers')
        .sort({ lastActive: -1, profileScore: -1 })
        .limit(limit * 5)
        .lean();
    }

    // Apply height and weight filtering (post-query since they're stored as strings)
    if (userFilter?.heightRange || userFilter?.weightRange) {
      candidates = candidates.filter(candidate => {
        let passesFilter = true;

        if (userFilter.heightRange && candidate.height) {
          const height = parseInt(candidate.height.toString());
          if (!isNaN(height)) {
            passesFilter = passesFilter && height >= userFilter.heightRange.min && height <= userFilter.heightRange.max;
          }
        }

        if (userFilter.weightRange && candidate.weight) {
          const weight = parseInt(candidate.weight.toString());
          if (!isNaN(weight)) {
            passesFilter = passesFilter && weight >= userFilter.weightRange.min && weight <= userFilter.weightRange.max;
          }
        }

        return passesFilter;
      });
    }

    // Try to get AI recommendations from AI Service
    let scoredCandidates = [];
    const aiServiceClient = getAIServiceClient();
    
    try {
      const aiResponse = await aiServiceClient.getRecommendations({
        userId,
        latitude: latitude || 0,
        longitude: longitude || 0,
        mode: (mode as string).toLowerCase(), // Convert to lowercase for AI Service validation
        limit: Math.min(candidates.length, limit * 5),
        filters: userFilter ? {
          ageRange: userFilter.ageRange,
          distance: userFilter.distanceRange?.max,
          interests: userFilter.interests
        } : undefined
      });

      if (aiResponse && aiResponse.recommendations && aiResponse.recommendations.length > 0) {
        // Use AI Service recommendations
        logger.info('Using AI Service recommendations', { userId, mode, count: aiResponse.recommendations.length });
        
        scoredCandidates = aiResponse.recommendations.map(rec => ({
          userId: rec.userId,
          score: rec.score,
          reasons: [`AI Score: ${rec.score}`]
        }));
      } else {
        // Fallback to local scoring if AI Service returns empty
        logger.warn('AI Service returned empty recommendations, using local scoring', { userId, mode });
        scoredCandidates = await calculateAIRecommendationScores(currentUser, candidates);
      }
    } catch (error) {
      // Fallback to local scoring if AI Service fails
      logger.warn('AI Service call failed, using local scoring', { userId, mode, error: error instanceof Error ? error.message : 'Unknown error' });
      scoredCandidates = await calculateAIRecommendationScores(currentUser, candidates);
    }

    // Sort by AI score and apply pagination
    const recommendedUsers = scoredCandidates
      .sort((a, b) => b.score - a.score)
      .slice(skip, skip + limit);

    // Fetch full user data for recommended users
    const usersWithModeProfiles = await Promise.all(
      recommendedUsers.map(async (item) => {
        const candidate = candidates.find(c => (c._id as mongoose.Types.ObjectId).toString() === item.userId);

        if (!candidate) {
          return null;
        }

        return {
          ...candidate,
          aiScore: item.score,
          matchReasons: item.reasons
        };
      })
    ).then(results => results.filter(user => user !== null));

    // Cache the full results (only for page 1)
    if (page === 1) {
      const allRecommendedUsers = scoredCandidates
        .sort((a, b) => b.score - a.score)
        .map(item => {
          const candidate = candidates.find(c => (c._id as mongoose.Types.ObjectId).toString() === item.userId);
          if (!candidate) return null;
          return {
            ...candidate,
            aiScore: item.score,
            matchReasons: item.reasons
          };
        })
        .filter(user => user !== null);

      cacheService.set(userId, mode, allRecommendedUsers, 300, latitude, longitude);
      logger.info('Cached recommendations', { userId, mode, count: allRecommendedUsers.length });
    }

    return {
      users: usersWithModeProfiles,
      pagination: {
        page,
        limit,
        total: scoredCandidates.length,
        hasMore: skip + limit < scoredCandidates.length
      },
      mode: mode,
      modeStats: {
        totalModeEnabledUsers: modeEnabledUserIds.length,
        candidatesFound: candidates.length,
        scoredCandidates: scoredCandidates.length
      },
      fatigueStatus: {
        isFatigued: false
      },
      cached: false
    };
  } catch (error) {
    logger.error('Error in getRecommendedProfilesService', error as Error);
    throw new Error(`Failed to get recommended profiles: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function calculateAIRecommendationScores(currentUser: any, candidates: any[]): Promise<AIRecommendationScore[]> {
  return candidates.map(candidate => {
    let score = 0;
    const reasons: string[] = [];

    // Base profile completeness score (0-20 points)
    const profileCompleteness = calculateProfileCompleteness(candidate);
    score += profileCompleteness * 0.2;
    if (profileCompleteness > 80) reasons.push('Complete profile');

    // Interest compatibility (0-25 points)
    const interestScore = calculateInterestCompatibility(currentUser.interests, candidate.interests);
    score += interestScore * 0.25;
    if (interestScore > 60) reasons.push('Shared interests');

    // Lifestyle compatibility (0-20 points)
    const lifestyleScore = calculateLifestyleCompatibility(currentUser, candidate);
    score += lifestyleScore * 0.2;
    if (lifestyleScore > 70) reasons.push('Compatible lifestyle');

    // Activity score (0-10 points)
    const activityScore = calculateActivityScore(candidate);
    score += activityScore * 0.1;
    if (activityScore > 80) reasons.push('Recently active');

    // Profile score bonus (0-10 points)
    if (candidate.profileScore) {
      score += (candidate.profileScore / 100) * 10;
      if (candidate.profileScore > 80) reasons.push('High-quality profile');
    }

    // Online status bonus (5 points)
    if (candidate.isOnline) {
      score += 5;
      reasons.push('Online now');
    }

    return {
      userId: candidate._id.toString(),
      score: Math.min(100, Math.round(score)),
      reasons
    };
  });
}

function calculateProfileCompleteness(user: any): number {
  const fields = ['name', 'bio', 'interests', 'profilePictures', 'hometown', 'job', 'education'];
  let completedFields = 0;

  fields.forEach(field => {
    if (user[field]) {
      if (Array.isArray(user[field]) && user[field].length > 0) {
        completedFields++;
      } else if (typeof user[field] === 'string' && user[field].trim().length > 0) {
        completedFields++;
      }
    }
  });

  return (completedFields / fields.length) * 100;
}

function calculateInterestCompatibility(userInterests: string[], candidateInterests: string[]): number {
  if (!userInterests?.length || !candidateInterests?.length) return 0;

  const commonInterests = userInterests.filter(interest =>
    candidateInterests.includes(interest)
  );

  return (commonInterests.length / Math.min(userInterests.length, candidateInterests.length)) * 100;
}

function calculateLifestyleCompatibility(currentUser: any, candidate: any): number {
  const lifestyleFields = ['exercise', 'drinking', 'smoking', 'lookingFor', 'kids', 'religion'];
  let compatibleFields = 0;
  let totalFields = 0;

  lifestyleFields.forEach(field => {
    if (currentUser[field] && candidate[field]) {
      totalFields++;
      if (currentUser[field] === candidate[field]) {
        compatibleFields++;
      }
    }
  });

  return totalFields > 0 ? (compatibleFields / totalFields) * 100 : 50;
}

function calculateActivityScore(user: any): number {
  if (!user.lastActive) return 0;

  const now = new Date();
  const lastActive = new Date(user.lastActive);
  const hoursSinceActive = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);

  if (hoursSinceActive < 1) return 100;
  if (hoursSinceActive < 24) return 80;
  if (hoursSinceActive < 72) return 60;
  if (hoursSinceActive < 168) return 40;
  return 20;
}

export async function swipeProfileService(userId: string, targetUserId: string, swipeType: 'like' | 'pass', mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam' = 'swipeSizzle') {
  const logger = new Logger('swipeProfileService');
  
  try {
    // Validate inputs
    if (!userId || !targetUserId) {
      throw new Error('User ID and target user ID are required');
    }

    if (userId === targetUserId) {
      throw new Error('Cannot swipe on your own profile');
    }

    // Check if target user exists
    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      throw new Error('Target user not found');
    }

    // Check if target user has the required mode enabled
    const isTargetModeEnabled = await isUserModeEnabled(targetUserId, mode);
    if (!isTargetModeEnabled) {
      throw new Error(`Target user does not have ${mode} mode enabled`);
    }

    // Check if user has already swiped on this target in the current mode
    const existingModeSwipe = await Match.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      targetUserId: new mongoose.Types.ObjectId(targetUserId),
      mode: mode
    });

    if (existingModeSwipe) {
      throw new Error(`You have already swiped on this profile in ${mode} mode`);
    }

    // Create new swipe record
    const newSwipe = new Match({
      userId: new mongoose.Types.ObjectId(userId),
      targetUserId: new mongoose.Types.ObjectId(targetUserId),
      swipeType,
      mode,
      isMatch: false
    });

    // Check for mutual match (if current swipe is a like)
    if (swipeType === 'like') {
      const reverseSwipe = await Match.findOne({
        userId: new mongoose.Types.ObjectId(targetUserId),
        targetUserId: new mongoose.Types.ObjectId(userId),
        swipeType: 'like',
        mode: mode
      });

      if (reverseSwipe) {
        newSwipe.isMatch = true;
        reverseSwipe.isMatch = true;
        reverseSwipe.matchedAt = new Date();
        await reverseSwipe.save();
      }
    }

    newSwipe.matchedAt = swipeType === 'like' && newSwipe.isMatch ? new Date() : undefined;
    await newSwipe.save();

    // Award gamification points immediately (async, don't block response)
    if (swipeType === 'like' || swipeType === 'pass') {
      gamificationInitService.awardSwipePoints(userId, swipeType, targetUserId).catch((error) => {
        logger.error('Failed to award swipe points', error as Error, {
          userId,
          targetUserId,
          swipeType,
        });
      });
    }

    // Queue swipe event for Worker Service (asynchronous, don't wait for response)
    queueSwipeEvent(userId, targetUserId, swipeType, mode).catch((error) => {
      logger.error('Failed to queue swipe event', error as Error, {
        userId,
        targetUserId,
        swipeType,
        mode,
      });
    });

    // If it's a match, queue match event for Worker Service (asynchronous)
    if (newSwipe.isMatch && newSwipe._id) {
      queueMatchEvent(userId, targetUserId, newSwipe._id.toString(), mode).catch((error) => {
        logger.error('Failed to queue match event', error as Error, {
          userId,
          targetUserId,
          matchId: newSwipe._id,
          mode,
        });
      });

      // Also queue match event for the other user
      queueMatchEvent(targetUserId, userId, newSwipe._id.toString(), mode).catch((error) => {
        logger.error('Failed to queue match event for target user', error as Error, {
          userId: targetUserId,
          targetUserId: userId,
          matchId: newSwipe._id,
          mode,
        });
      });
    }

    return {
      success: true,
      isMatch: newSwipe.isMatch,
      matchedAt: newSwipe.matchedAt,
      message: newSwipe.isMatch ? 'It\'s a match!' : 'Swipe recorded'
    };
  } catch (error) {
    logger.error('Error in swipeProfileService', error as Error);
    throw error;
  }
}

export async function getUserMatchesService(userId: string, mode: string, page: number, limit: number) {
  try {
    const skip = (page - 1) * limit;

    const matches = await Match.find({
      $or: [
        { userId: new mongoose.Types.ObjectId(userId), isMatch: true },
        { targetUserId: new mongoose.Types.ObjectId(userId), isMatch: true }
      ],
      mode: mode
    })
      .sort({ matchedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Match.countDocuments({
      $or: [
        { userId: new mongoose.Types.ObjectId(userId), isMatch: true },
        { targetUserId: new mongoose.Types.ObjectId(userId), isMatch: true }
      ],
      mode: mode
    });

    // Get matched user details
    const matchedUserIds = matches.map(m =>
      m.userId.toString() === userId ? m.targetUserId : m.userId
    );

    const matchedUsers = await User.find({ _id: { $in: matchedUserIds } })
      .select('-__v -blockedUsers')
      .lean();

    return {
      matches: matches.map(m => {
        const matchedUser = matchedUsers.find(u => (u._id as mongoose.Types.ObjectId).toString() === (m.userId.toString() === userId ? m.targetUserId.toString() : m.userId.toString()));
        return {
          ...m,
          matchedUser
        };
      }),
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + limit < total
      }
    };
  } catch (error) {
    console.error('Error in getUserMatchesService:', error);
    throw error;
  }
}

export async function getSwipeHistoryService(userId: string, page: number, limit: number) {
  try {
    const skip = (page - 1) * limit;

    const history = await Match.find({ userId: new mongoose.Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Match.countDocuments({ userId: new mongoose.Types.ObjectId(userId) });

    return {
      history,
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + limit < total
      }
    };
  } catch (error) {
    console.error('Error in getSwipeHistoryService:', error);
    throw error;
  }
}

export async function getUserLikesService(userId: string, page: number, limit: number, mode: string) {
  try {
    const skip = (page - 1) * limit;

    const likes = await Match.find({
      targetUserId: new mongoose.Types.ObjectId(userId),
      swipeType: 'like',
      mode: mode
    })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Match.countDocuments({
      targetUserId: new mongoose.Types.ObjectId(userId),
      swipeType: 'like',
      mode: mode
    });

    // Get user details for those who liked
    const likerUserIds = likes.map(l => l.userId);
    const likerUsers = await User.find({ _id: { $in: likerUserIds } })
      .select('-__v -blockedUsers')
      .lean();

    return {
      likes: likes.map(l => {
        const likerUser = likerUsers.find(u => (u._id as mongoose.Types.ObjectId).toString() === l.userId.toString());
        return {
          ...l,
          likerUser
        };
      }),
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + limit < total
      }
    };
  } catch (error) {
    console.error('Error in getUserLikesService:', error);
    throw error;
  }
}
