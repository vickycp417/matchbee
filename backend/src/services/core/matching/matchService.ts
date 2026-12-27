import Match from '../../../models/Match';
import User from '../../../models/User';
import Filter from '../../../models/Filter';
import mongoose from 'mongoose';
import { checkSwipeFatigue, getWarningMessage, isUserFatigued } from '../../analytics/swipeFatigueService';
import { checkUserEngagementStatus } from '../../notifications/engagement/popularUserEngagementService';
import { NotificationTriggerService } from '../../notifications/core/notificationTriggerService';
import { EnhancedPerfectMatchService } from './enhancedPerfectMatchService';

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

// Helper function to get mode profile for a user
async function getUserModeProfile(userId: string, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam') {
  if (mode === 'swipeSizzle') {
    return null; // SwipeSizzle doesn't need additional profile data
  }

  try {
    let modeProfile = null;
    
    switch (mode) {
      case 'ninja':
        const { NinjaProfile } = await import('../../../models/NinjaProfile');
        modeProfile = await NinjaProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) }).select('-__v');
        break;
        
      case 'backdoor':
        const { BackdoorProfile } = await import('../../../models/BackdoorProfile');
        modeProfile = await BackdoorProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) }).select('-__v');
        break;
        
      case 'roam':
        const { RoamProfile } = await import('../../../models/RoamProfile');
        modeProfile = await RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) }).select('-__v');
        break;
    }
    
    return modeProfile ? modeProfile.toObject() : null;
  } catch (error) {
    console.error(`Error fetching ${mode} profile for user ${userId}:`, error);
    return null;
  }
}

// Helper function to get users who have a specific mode enabled
async function getModeEnabledUsers(mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam', logPrefix?: string): Promise<mongoose.Types.ObjectId[]> {
  let modeEnabledUserIds: mongoose.Types.ObjectId[] = [];
  
  const prefix = logPrefix ? `[${logPrefix}]` : '[getModeEnabledUsers]';
  console.log(`${prefix} Fetching users for mode: ${mode}`);
  
  if (mode === 'swipeSizzle') {
    // For swipeSizzle, get all users (default mode)
    const allUsers = await User.find({}).distinct('_id');
    modeEnabledUserIds = allUsers;
    console.log(`${prefix} SwipeSizzle mode: ${modeEnabledUserIds.length} total users found`);
  } else {
    // For special modes, check mode enablement and active profiles
    const { UserModes } = await import('../../../models/UserModes');
    
    const modeEnabledQuery: any = {};
    modeEnabledQuery[`modes.${mode}`] = true;
    modeEnabledQuery[`setupCompleted.${mode}`] = true;
    
    modeEnabledUserIds = await UserModes.find(modeEnabledQuery).distinct('userId');
    console.log(`${prefix} ${mode} mode: ${modeEnabledUserIds.length} users with mode enabled`);
    
    // Check active profiles for special modes
    if (mode === 'backdoor') {
      const { BackdoorProfile } = await import('../../../models/BackdoorProfile');
      const activeBackdoorUserIds = await BackdoorProfile.find({ isActive: true }).distinct('userId');
      console.log(`${prefix} Found ${activeBackdoorUserIds.length} active backdoor profiles`);
      modeEnabledUserIds = modeEnabledUserIds.filter(id => 
        activeBackdoorUserIds.some(activeId => activeId.toString() === id.toString())
      );
      console.log(`${prefix} After profile filtering: ${modeEnabledUserIds.length} backdoor users`);
    } else if (mode === 'ninja') {
      const { NinjaProfile } = await import('../../../models/NinjaProfile');
      const activeNinjaUserIds = await NinjaProfile.find({ isActive: true }).distinct('userId');
      console.log(`${prefix} Found ${activeNinjaUserIds.length} active ninja profiles`);
      modeEnabledUserIds = modeEnabledUserIds.filter(id => 
        activeNinjaUserIds.some(activeId => activeId.toString() === id.toString())
      );
      console.log(`${prefix} After profile filtering: ${modeEnabledUserIds.length} ninja users`);
    } else if (mode === 'roam') {
      const { RoamProfile } = await import('../../../models/RoamProfile');
      const activeRoamUserIds = await RoamProfile.find({ isActive: true }).distinct('userId');
      console.log(`${prefix} Found ${activeRoamUserIds.length} active roam profiles`);
      modeEnabledUserIds = modeEnabledUserIds.filter(id => 
        activeRoamUserIds.some(activeId => activeId.toString() === id.toString())
      );
      console.log(`${prefix} After profile filtering: ${modeEnabledUserIds.length} roam users`);
    }
  }
  
  return modeEnabledUserIds;
}

// Helper function to check if a user has a specific mode enabled
async function isUserModeEnabled(userId: string, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'): Promise<boolean> {
  if (mode === 'swipeSizzle') {
    return true; // SwipeSizzle is default mode for all users
  }
  
  const modeEnabledUsers = await getModeEnabledUsers(mode, `isUserModeEnabled-${mode}`);
  return modeEnabledUsers.some(id => id.toString() === userId);
}

export async function getRecommendedProfilesService(params: RecommendationParams, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam' = 'swipeSizzle') {
  try {
    const { userId, latitude, longitude, page = 1 } = params;
    let limit = params.limit || 20;
    const skip = (page - 1) * limit;

    // Get current user
    const currentUser = await User.findById(userId);
    if (!currentUser) {
      throw new Error('User not found');
    }

    // Check if user is fatigued from too much swiping
    const fatigueStatus = await isUserFatigued(userId);
    if (fatigueStatus.isFatigued) {
      return {
        users: [],
        pagination: {
          page,
          limit,
          total: 0,
          hasMore: false
        },
        fatigueStatus: {
          isFatigued: true,
          message: fatigueStatus.message,
          cooldownEndsAt: fatigueStatus.cooldownEndsAt
        }
      };
    }

    // Check engagement status (popular user system)
    const engagementStatus = await checkUserEngagementStatus(userId);
    if (engagementStatus.isRestricted) {
      // Calculate how many recommendations to show based on engagement tier
      const adjustedLimit = Math.ceil(limit * (engagementStatus.newRecommendationPercentage / 100));

      if (adjustedLimit === 0) {
        // No new recommendations until backlog is cleared
        return {
          users: [],
          pagination: {
            page,
            limit,
            total: 0,
            hasMore: false
          },
          engagementStatus: {
            isRestricted: true,
            message: engagementStatus.message,
            tier: engagementStatus.currentTier,
            remainingToReview: engagementStatus.remainingToReview
          }
        };
      }

      // Reduce the limit based on engagement percentage
      limit = adjustedLimit;
    }

    // Get user's filter preferences for the specific mode
    const userFilter = await Filter.findOne({ 
      userId: new mongoose.Types.ObjectId(userId),
      mode: mode  // Filter must match the current mode
    });
    console.log(`[getRecommendedProfilesService] User filters for ${mode} mode:`, userFilter ? {
      gender: userFilter.gender,
      ageRange: userFilter.ageRange,
      lookingFor: userFilter.lookingFor,
      exercise: userFilter.exercise,
      drinking: userFilter.drinking,
      smoking: userFilter.smoking
    } : `No ${mode}-specific filters set`);

    // Get users that current user has already swiped on
    const swipedUserIds = await Match.find({ userId: new mongoose.Types.ObjectId(userId), mode: mode })
      .distinct('targetUserId');

    // Get users who have the specific mode enabled and setup completed
    const modeEnabledUserIds = await getModeEnabledUsers(mode, 'getRecommendedProfilesService');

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
          consecutivePasses: fatigueStatus.consecutivePasses,
          warningMessage: `No users found with ${mode} mode enabled.`
        },
        engagementStatus: {
          isRestricted: false
        }
      };
    }

    // Build base query - include mode filtering
    const baseQuery: any = {
      _id: {
        $ne: new mongoose.Types.ObjectId(userId),
        $nin: [...swipedUserIds, ...currentUser.blockedUsers]
      }
    };

    // Add mode filtering only for non-swipeSizzle modes
    if (mode !== 'swipeSizzle' && modeEnabledUserIds.length > 0) {
      // For ninja mode, we need to filter by mode-enabled users
      // But we also need to exclude swiped and blocked users
      const excludedIds = [...swipedUserIds, ...currentUser.blockedUsers, new mongoose.Types.ObjectId(userId)];
      const validModeUserIds = modeEnabledUserIds.filter(id => 
        !excludedIds.some(excludedId => excludedId.toString() === id.toString())
      );
      
      // Ensure all IDs are properly formatted as ObjectIds
      const validObjectIds = validModeUserIds.map(id => 
        typeof id === 'string' ? new mongoose.Types.ObjectId(id) : id
      );
      
      // Filter out current user from the list
      const filteredObjectIds = validObjectIds.filter(id => id.toString() !== userId);
      
      baseQuery._id = { $in: filteredObjectIds };
      console.log(`[getRecommendedProfilesService] Using mode-filtered IDs: ${validModeUserIds.length} users (${filteredObjectIds.length} after excluding current user)`);
      console.log(`[getRecommendedProfilesService] Valid ObjectIds:`, filteredObjectIds.map(id => id.toString()));
      
      // Debug: Let's also check what these IDs actually point to
      const debugUsers = await User.find({ _id: { $in: validObjectIds } }).select('_id email name dateOfBirth').lean();
      console.log(`[getRecommendedProfilesService] Debug - Users found for these IDs:`, debugUsers.map(u => ({ 
        id: u._id, 
        email: u.email, 
        name: u.name,
        dateOfBirth: u.dateOfBirth,
        calculatedAge: u.dateOfBirth ? Math.floor((new Date().getTime() - new Date(u.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : 'No DOB'
      })));
    }

    // Apply additional mode-specific filters
    if (mode === 'backdoor') {
      // Backdoor mode - filter for users looking for adult/casual connections
      if (!baseQuery.lookingFor) {
        baseQuery.lookingFor = { $in: ['Something casual', 'One night adventure', 'Intimacy'] };
      }
    } else if (mode === 'ninja') {
      // Ninja mode - users who prefer anonymity and mystery
      // Could add preference for users who also value privacy
    } else if (mode === 'roam') {
      // Roam mode - filter for users interested in activities and companionship
      if (!baseQuery.lookingFor) {
        baseQuery.lookingFor = { $in: ['Just friends', 'Partner in crime', 'Someone to share memes with'] };
      }
    } else if (mode === 'swipeSizzle') {
      // SwipeSizzle mode - traditional dating, looking for relationships
      if (!baseQuery.lookingFor) {
        baseQuery.lookingFor = { $in: ['Life partner', 'Something casual'] };
      }
    }

    // Apply filters if they exist (mode-specific filters should be respected)
    if (userFilter) {
      console.log(`[getRecommendedProfilesService] Applying ${mode}-specific filters`);
      
      // Gender filter - always apply if set in mode-specific filter
      if (userFilter.gender) {
        baseQuery.gender = userFilter.gender;
        console.log(`[getRecommendedProfilesService] Applied gender filter: ${userFilter.gender}`);
      }

      // Age filter - always apply if set in mode-specific filter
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
        
        console.log(`[getRecommendedProfilesService] Applied age filter: ${ageMin}-${ageMax} years`);
      }

      // Lifestyle filters - apply if set in mode-specific filter
      if (userFilter.exercise) {
        baseQuery.exercise = userFilter.exercise;
        console.log(`[getRecommendedProfilesService] Applied exercise filter: ${userFilter.exercise}`);
      }
      if (userFilter.drinking) {
        baseQuery.drinking = userFilter.drinking;
        console.log(`[getRecommendedProfilesService] Applied drinking filter: ${userFilter.drinking}`);
      }
      if (userFilter.smoking) {
        baseQuery.smoking = userFilter.smoking;
        console.log(`[getRecommendedProfilesService] Applied smoking filter: ${userFilter.smoking}`);
      }
      if (userFilter.lookingFor) {
        baseQuery.lookingFor = userFilter.lookingFor;
        console.log(`[getRecommendedProfilesService] Applied lookingFor filter: ${userFilter.lookingFor}`);
      }
      if (userFilter.kids) {
        baseQuery.kids = userFilter.kids;
        console.log(`[getRecommendedProfilesService] Applied kids filter: ${userFilter.kids}`);
      }
      if (userFilter.zodiac) {
        baseQuery.zodiac = userFilter.zodiac;
        console.log(`[getRecommendedProfilesService] Applied zodiac filter: ${userFilter.zodiac}`);
      }
      if (userFilter.religion) {
        baseQuery.religion = userFilter.religion;
        console.log(`[getRecommendedProfilesService] Applied religion filter: ${userFilter.religion}`);
      }

      // Text-based filters - apply if set in mode-specific filter
      if (userFilter.hometown) {
        baseQuery.hometown = { $regex: userFilter.hometown, $options: 'i' };
        console.log(`[getRecommendedProfilesService] Applied hometown filter: ${userFilter.hometown}`);
      }
      if (userFilter.job) {
        baseQuery.job = { $regex: userFilter.job, $options: 'i' };
        console.log(`[getRecommendedProfilesService] Applied job filter: ${userFilter.job}`);
      }
      if (userFilter.education) {
        baseQuery.education = { $regex: userFilter.education, $options: 'i' };
        console.log(`[getRecommendedProfilesService] Applied education filter: ${userFilter.education}`);
      }

      // Interests filter - apply if set in mode-specific filter
      if (userFilter.interests && userFilter.interests.length > 0) {
        baseQuery.interests = { $in: userFilter.interests };
        console.log(`[getRecommendedProfilesService] Applied interests filter: ${userFilter.interests.length} interests`);
      }

      // Landmark features filter
      if (userFilter.landmarkFeatures && Object.keys(userFilter.landmarkFeatures).length > 0) {
        const landmarkQuery: any = {};

        Object.keys(userFilter.landmarkFeatures).forEach(key => {
          const value = (userFilter.landmarkFeatures as any)[key];
          if (value && value !== null && value !== undefined && value !== '') {
            landmarkQuery[`avgLandmarkFeatures.${key}`] = value;
          }
        });

        // Only apply landmark query if there are actual filters
        if (Object.keys(landmarkQuery).length > 0) {
          Object.assign(baseQuery, landmarkQuery);
        }
      }
    }

    let candidates;

    // Location-based filtering
    if (latitude && longitude && (userFilter?.nearbyOnly || userFilter?.distanceRange)) {
      const maxDistance = userFilter?.distanceRange?.max ? userFilter.distanceRange.max * 1000 : 50000;
      
      console.log(`[getRecommendedProfilesService] Using geolocation query with maxDistance: ${maxDistance}m`);
      console.log(`[getRecommendedProfilesService] Geo query baseQuery:`, JSON.stringify(baseQuery, null, 2));

      // Use $geoWithin instead of $nearSphere to avoid aggregation context errors
      // This requires a 2dsphere index on the `location` field.
      const radiusInRadians = (maxDistance / 1000) / 6371; // Convert to radians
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
      console.log(`[getRecommendedProfilesService] Geolocation aggregation found: ${candidates.length} candidates`);
      
      // For special modes, if geolocation returns no results, fallback to regular query
      if (candidates.length === 0 && mode !== 'swipeSizzle') {
        console.log(`[getRecommendedProfilesService] ${mode} mode: Geolocation returned 0 results, falling back to regular query`);
        candidates = await User.find(baseQuery)
          .select('-__v -blockedUsers')
          .sort({ lastActive: -1, profileScore: -1 })
          .limit(limit * 5)
          .lean();
        console.log(`[getRecommendedProfilesService] Fallback query found: ${candidates.length} candidates`);
      }
    } else {
      console.log(`[getRecommendedProfilesService] Base query before DB call:`, JSON.stringify(baseQuery, null, 2));
      candidates = await User.find(baseQuery)
        .select('-__v -blockedUsers')
        .sort({ lastActive: -1, profileScore: -1 })
        .limit(limit * 5) // Get more candidates to account for height/weight filtering
        .lean();
    }

    console.log(`[getRecommendedProfilesService] Found ${candidates.length} candidates after query`);
    
    // Debug: If no candidates found but we expected some, check why
    if (candidates.length === 0 && mode !== 'swipeSizzle' && baseQuery._id && baseQuery._id.$in) {
      console.log(`[getRecommendedProfilesService] No candidates found, checking if user documents exist...`);
      const userExists = await User.find({ _id: { $in: baseQuery._id.$in } }).select('_id email').lean();
      console.log(`[getRecommendedProfilesService] Found ${userExists.length} existing User documents:`, userExists.map(u => ({ id: u._id, email: u.email })));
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

    // Apply AI recommendation scoring
    const scoredCandidates = await calculateAIRecommendationScores(currentUser, candidates);
    console.log(`[getRecommendedProfilesService] AI scored ${scoredCandidates.length} candidates`);

    // Sort by AI score and apply pagination
    const recommendedUsers = scoredCandidates
      .sort((a, b) => b.score - a.score)
      .slice(skip, skip + limit);
    
    console.log(`[getRecommendedProfilesService] Selected ${recommendedUsers.length} recommended users for page ${page}`);

    // Check for warning message based on AI analysis
    const warningMessage = await getWarningMessage(userId);

    // Fetch mode profiles for users (for special modes)
    const usersWithModeProfiles = await Promise.all(
      recommendedUsers.map(async (item) => {
        const candidate = candidates.find(c => c._id.toString() === item.userId);
        
        // If candidate not found, skip this user
        if (!candidate) {
          console.warn(`[getRecommendedProfilesService] Candidate not found for userId: ${item.userId}`);
          return null;
        }
        
        let modeProfile = null;
        
        // Only fetch mode profile for special modes
        if (mode !== 'swipeSizzle') {
          modeProfile = await getUserModeProfile(item.userId, mode);
        }
        
        return {
          ...candidate,
          aiScore: item.score,
          matchReasons: item.reasons,
          modeProfile: modeProfile
        };
      })
    ).then(results => results.filter(user => user !== null)); // Filter out null results

    console.log(`[getRecommendedProfilesService] Final users with mode profiles: ${usersWithModeProfiles.length}`);

    return {
      users: usersWithModeProfiles,
      pagination: {
        page,
        limit,
        total: scoredCandidates.length,
        hasMore: skip + limit < scoredCandidates.length
      },
      mode: mode, // Include the mode in the response
      modeStats: {
        totalModeEnabledUsers: modeEnabledUserIds.length,
        candidatesFound: candidates.length,
        scoredCandidates: scoredCandidates.length
      },
      fatigueStatus: {
        isFatigued: false,
        consecutivePasses: fatigueStatus.consecutivePasses,
        warningMessage
      },
      engagementStatus: engagementStatus.isRestricted ? {
        isRestricted: true,
        message: engagementStatus.message,
        tier: engagementStatus.currentTier,
        remainingToReview: engagementStatus.remainingToReview,
        newRecommendationPercentage: engagementStatus.newRecommendationPercentage
      } : {
        isRestricted: false
      }
    };
  } catch (error) {
    console.error('Error in getRecommendedProfilesService:', error);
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

    // Face matching bonus (0-15 points)
    if (candidate.faceMatching && currentUser.faceMatching) {
      score += 15;
      reasons.push('Verified photos');
    }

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

    // Facial feature compatibility (bonus 0-10 points)
    if (currentUser.avgLandmarkFeatures && candidate.avgLandmarkFeatures) {
      const faceScore = calculateFacialCompatibility(currentUser.avgLandmarkFeatures, candidate.avgLandmarkFeatures);
      score += faceScore * 0.1;
      if (faceScore > 70) reasons.push('Facial compatibility');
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

function calculateFacialCompatibility(userFeatures: any, candidateFeatures: any): number {
  const features = ['faceShape', 'eyeColor', 'noseLengthType', 'mouthWidthType'];
  let compatibleFeatures = 0;
  let totalFeatures = 0;

  features.forEach(feature => {
    if (userFeatures[feature] && candidateFeatures[feature]) {
      totalFeatures++;
      if (userFeatures[feature] === candidateFeatures[feature]) {
        compatibleFeatures++;
      }
    }
  });

  return totalFeatures > 0 ? (compatibleFeatures / totalFeatures) * 100 : 50;
}

export async function swipeProfileService(userId: string, targetUserId: string, swipeType: 'like' | 'pass', mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam' = 'swipeSizzle') {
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

    console.log(`[swipeProfileService] Mode validation passed: target user ${targetUserId} has ${mode} mode enabled`);

    // Check if user has already swiped on this target in the current mode
    console.log(`[swipeProfileService] Checking for existing swipe: userId=${userId}, targetUserId=${targetUserId}, mode=${mode}`);
    console.log(`[swipeProfileService] MongoDB query: { userId: ObjectId("${userId}"), targetUserId: ObjectId("${targetUserId}"), mode: "${mode}" }`);
    
    const existingModeSwipe = await Match.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      targetUserId: new mongoose.Types.ObjectId(targetUserId),
      mode: mode
    });

    console.log(`[swipeProfileService] Existing mode swipe query result:`, existingModeSwipe ? {
      id: existingModeSwipe._id,
      swipeType: existingModeSwipe.swipeType,
      mode: existingModeSwipe.mode,
      createdAt: existingModeSwipe.createdAt,
      isMatch: existingModeSwipe.isMatch
    } : null);

    if (existingModeSwipe) {
      console.log(`[swipeProfileService] ❌ VALIDATION FAILED: Found existing swipe in ${mode} mode`);
      throw new Error(`You have already swiped on this profile in ${mode} mode`);
    }

    // Optional: Check for swipes in other modes (for informational purposes)
    const existingOtherModeSwipes = await Match.find({
      userId: new mongoose.Types.ObjectId(userId),
      targetUserId: new mongoose.Types.ObjectId(targetUserId),
      mode: { $ne: mode }
    });

    console.log(`[swipeProfileService] Other mode swipes found: ${existingOtherModeSwipes.length}`);
    if (existingOtherModeSwipes.length > 0) {
      console.log(`[swipeProfileService] Other mode swipes:`, 
        existingOtherModeSwipes.map(s => `${s.mode}(${s.swipeType})`));
    }

    console.log(`[swipeProfileService] ✅ VALIDATION PASSED: No existing swipe found for ${mode} mode, proceeding with swipe`);

    // Check and update swipe fatigue
    const fatigueResult = await checkSwipeFatigue(userId, swipeType);
    if (fatigueResult.isFatigued) {
      // Still record the swipe but return fatigue info
      const swipe = new Match({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: new mongoose.Types.ObjectId(targetUserId),
        swipeType,
        mode,
        isMatch: false
      });
      await swipe.save();

      return {
        swipeType,
        isMatch: false,
        shouldBlock: false,
        fatigueTriggered: true,
        message: fatigueResult.message,
        cooldownEndsAt: fatigueResult.cooldownEndsAt
      };
    }

    // Create the swipe record using a simpler, more robust approach
    console.log(`[swipeProfileService] Creating swipe record: userId=${userId}, targetUserId=${targetUserId}, swipeType=${swipeType}, mode=${mode}`);
    
    try {
      // Create the swipe record
      const swipe = new Match({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: new mongoose.Types.ObjectId(targetUserId),
        swipeType,
        mode,
        isMatch: false
      });

      await swipe.save();
      console.log(`[swipeProfileService] ✅ Swipe record created successfully: ${swipe._id}`);
      
    } catch (saveError: any) {
      console.error(`[swipeProfileService] ❌ Error creating swipe:`, saveError);
      
      // Handle duplicate key error (E11000)
      if (saveError.code === 11000) {
        console.log(`[swipeProfileService] Duplicate key error detected - user has already swiped on this profile`);
        throw new Error(`You have already swiped on this profile in ${mode} mode`);
      }
      
      // Re-throw other errors
      throw saveError;
    }

    // Get the final swipe object for further processing
    const swipe = await Match.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      targetUserId: new mongoose.Types.ObjectId(targetUserId),
      mode: mode
    }).sort({ createdAt: -1 }); // Get the most recent one

    if (!swipe) {
      throw new Error('Failed to create or retrieve swipe record');
    }

    // Send like notification
    if (swipeType === 'like') {
      const liker = await User.findById(userId).select('name');
      await NotificationTriggerService.onProfileLiked(targetUserId, userId, liker?.name);
    }

    let isMatch = false;
    let shouldBlock = false;

    if (swipeType === 'like') {
      // Check if target user also liked current user
      const reciprocalLike = await Match.findOne({
        userId: new mongoose.Types.ObjectId(targetUserId),
        targetUserId: new mongoose.Types.ObjectId(userId),
        swipeType: 'like',
        mode: mode
      });

      if (reciprocalLike) {
        // It's a match!
        isMatch = true;

        // Update both swipe records
        await Match.updateMany(
          {
            $or: [
              { userId: new mongoose.Types.ObjectId(userId), targetUserId: new mongoose.Types.ObjectId(targetUserId) },
              { userId: new mongoose.Types.ObjectId(targetUserId), targetUserId: new mongoose.Types.ObjectId(userId) }
            ],
            mode: mode
          },
          {
            isMatch: true,
            matchedAt: new Date()
          }
        );

        // Send match notification
        const user1 = await User.findById(userId);
        const user2 = await User.findById(targetUserId);
        if (user1 && user2) {
          await NotificationTriggerService.onNewMatch(swipe, user1, user2);
        }
      }
    } else {
      // Check if both users passed each other
      const reciprocalPass = await Match.findOne({
        userId: new mongoose.Types.ObjectId(targetUserId),
        targetUserId: new mongoose.Types.ObjectId(userId),
        swipeType: 'pass'
      });

      if (reciprocalPass) {
        shouldBlock = true;

        // Add each user to the other's blocklist
        await User.updateMany(
          { _id: { $in: [new mongoose.Types.ObjectId(userId), new mongoose.Types.ObjectId(targetUserId)] } },
          {
            $addToSet: {
              blockedUsers: {
                $each: [new mongoose.Types.ObjectId(userId), new mongoose.Types.ObjectId(targetUserId)]
              }
            }
          }
        );
      }
    }

    return {
      swipeType,
      isMatch,
      shouldBlock,
      fatigueTriggered: false,
      message: isMatch ? 'It\'s a match!' : shouldBlock ? 'User blocked due to mutual pass' : 'Swipe recorded'
    };
  } catch (error) {
    console.error('Error in swipeProfileService:', error);
    throw new Error(`Failed to process swipe: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function getUserMatchesService(userId: string, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam' = 'swipeSizzle') {
  // Get mode-enabled users to filter matches
  const modeEnabledUserIds = await getModeEnabledUsers(mode, 'getUserMatchesService');
  
  const matches = await Match.find({
    $or: [
      { userId: new mongoose.Types.ObjectId(userId), isMatch: true },
      { targetUserId: new mongoose.Types.ObjectId(userId), isMatch: true }
    ],
    mode: mode
  })
    .populate('userId', 'name profilePictures bio')
    .populate('targetUserId', 'name profilePictures bio')
    .sort({ matchedAt: -1 });

  // Process matches to remove duplicates and filter by mode-enabled users
  const processedMatches: any[] = [];
  const uniqueMatchedUsers = new Set<string>();
  
  matches.forEach(match => {
    const isCurrentUserInitiator = match.userId._id.toString() === userId;
    const matchedUserId = isCurrentUserInitiator ? 
      match.targetUserId._id.toString() : 
      match.userId._id.toString();
    
    // Check if matched user has the required mode enabled
    const isMatchedUserModeEnabled = modeEnabledUserIds.some(id => id.toString() === matchedUserId);
    
    // Only add this match if we haven't seen this matched user before AND they have the mode enabled
    if (!uniqueMatchedUsers.has(matchedUserId) && isMatchedUserModeEnabled) {
      uniqueMatchedUsers.add(matchedUserId);
      processedMatches.push({
        matchId: match._id,
        user: isCurrentUserInitiator ? match.targetUserId : match.userId,
        matchedAt: match.matchedAt,
        createdAt: match.createdAt
      });
    }
  });

  console.log(`[getUserMatchesService] Found ${matches.length} total matches, ${processedMatches.length} with ${mode} mode enabled`);
  return processedMatches;
}

export async function getSwipeHistoryService(userId: string, page = 1, limit = 20) {
  const skip = (page - 1) * limit;

  const swipes = await Match.find({ userId: new mongoose.Types.ObjectId(userId) })
    .populate('targetUserId', 'name profilePictures')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Match.countDocuments({ userId: new mongoose.Types.ObjectId(userId) });

  return {
    swipes,
    pagination: {
      page,
      limit,
      total,
      hasMore: skip + limit < total
    }
  };
}

export async function getUserLikesService(userId: string, page?: number, limit?: number, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam' = 'swipeSizzle') {
  try {
    // Get mode-enabled users to filter likes
    const modeEnabledUserIds = await getModeEnabledUsers(mode, 'getUserLikesService');
    
    const query = {
      targetUserId: new mongoose.Types.ObjectId(userId),
      swipeType: 'like',
      isMatch: false,
      mode: mode,
      userId: { $in: modeEnabledUserIds } // Only include likes from mode-enabled users
    };

    // Build the base query
    let likesQuery = Match.find(query)
      .populate('userId', {
        // Include all relevant user fields except sensitive data
        name: 1,
        profilePictures: 1,
        bio: 1,
        dateOfBirth: 1,
        interests: 1,
        gender: 1,
        height: 1,
        weight: 1,
        hometown: 1,
        job: 1,
        education: 1,
        exercise: 1,
        drinking: 1,
        smoking: 1,
        lookingFor: 1,
        kids: 1,
        zodiac: 1,
        religion: 1,
        profileScore: 1,
        lastActive: 1,
        isOnline: 1,
        faceMatching: 1,
        avgLandmarkFeatures: 1,
        location: 1,
        profileStatus: 1
      })
      .sort({ createdAt: -1 });

    // Apply pagination if provided
    if (page && limit) {
      const skip = (page - 1) * limit;
      likesQuery = likesQuery.skip(skip).limit(limit);
    }

    const likes = await likesQuery;
    console.log(`[getUserLikesService] Found ${likes.length} likes from ${mode} mode enabled users`);

    // Calculate age from dateOfBirth and add additional computed fields
    return likes.map(like => {
      const user = like.userId as any;
      
      // Calculate age
      let age = null;
      if (user.dateOfBirth) {
        const today = new Date();
        const birthDate = new Date(user.dateOfBirth);
        age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
      }

      // Calculate distance if both users have location
      let distance = null;
      if (user.location?.coordinates && user.location.coordinates.length === 2) {
        // Distance calculation would require current user's location
        // For now, we'll include the location data for frontend calculation
        distance = 'Available'; // Placeholder - frontend can calculate
      }

      return {
        likeId: like._id,
        user: {
          ...user.toObject(),
          age, // Add computed age
          distance // Add distance info
        },
        likedAt: like.createdAt,
        canMatch: true // They can swipe right to create a match
      };
    });
  } catch (error) {
    console.error('Error getting user likes:', error);
    throw error;
  }
}

// Helper function to get total count of likes for pagination
export async function getUserLikesCountService(userId: string, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam' = 'swipeSizzle'): Promise<number> {
  try {
    // Get mode-enabled users to filter count
    const modeEnabledUserIds = await getModeEnabledUsers(mode, 'getUserLikesCountService');
    
    const count = await Match.countDocuments({
      targetUserId: new mongoose.Types.ObjectId(userId),
      swipeType: 'like',
      isMatch: false,
      mode: mode,
      userId: { $in: modeEnabledUserIds } // Only count likes from mode-enabled users
    });
    
    console.log(`[getUserLikesCountService] Found ${count} likes from ${mode} mode enabled users`);
    return count;
  } catch (error) {
    console.error('Error getting user likes count:', error);
    throw error;
  }
}

// Get discovery profiles with categorized best matches
export async function getDiscoveryProfilesService(userId: string) {
  try {
    // Get current user with all details
    const currentUser = await User.findById(userId);
    if (!currentUser) {
      throw new Error('User not found');
    }

    // Get users that current user has already swiped on
    const swipedUserIds = await Match.find({ userId: new mongoose.Types.ObjectId(userId) })
      .distinct('targetUserId');

    // Build base query to exclude swiped users and blocked users
    const baseQuery: any = {
      _id: {
        $ne: new mongoose.Types.ObjectId(userId),
        $nin: [...swipedUserIds, ...currentUser.blockedUsers]
      }
    };

    // Get all potential candidates
    const allCandidates = await User.find(baseQuery)
      .select('-__v -blockedUsers')
      .lean();

    // Calculate matches for different categories
    const interestMatches = findBestInterestMatches(currentUser, allCandidates);
    const lookingForMatches = findBestLookingForMatches(currentUser, allCandidates);
    const lifestyleMatches = findBestLifestyleMatches(currentUser, allCandidates);
    const zodiacMatches = findBestZodiacMatches(currentUser, allCandidates);
    const perfectMatches = await findPerfectMatches(currentUser, allCandidates);

    return {
      categories: {
        interestBased: {
          title: 'Shared Interests',
          description: 'Users who share the most interests with you',
          matches: interestMatches,
          count: interestMatches.length
        },
        lookingForBased: {
          title: 'Same Goals',
          description: 'Users looking for the same type of relationship',
          matches: lookingForMatches,
          count: lookingForMatches.length
        },
        lifestyleBased: {
          title: 'Lifestyle Match',
          description: 'Users with compatible exercise, drinking, and smoking habits',
          matches: lifestyleMatches,
          count: lifestyleMatches.length
        },
        zodiacBased: {
          title: 'Zodiac Compatibility',
          description: 'Users with the same zodiac sign',
          matches: zodiacMatches,
          count: zodiacMatches.length
        },
        perfectMatch: {
          title: 'Perfect Match',
          description: 'AI-powered perfect matches with 90%+ compatibility and detailed explanations',
          matches: perfectMatches,
          count: perfectMatches.length
        }
      },
      summary: {
        totalCategories: 5,
        totalMatches: interestMatches.length + lookingForMatches.length + 
                     lifestyleMatches.length + zodiacMatches.length + perfectMatches.length,
        bestCategory: getBestCategory({
          interestBased: interestMatches.length,
          lookingForBased: lookingForMatches.length,
          lifestyleBased: lifestyleMatches.length,
          zodiacBased: zodiacMatches.length,
          perfectMatch: perfectMatches.length
        })
      }
    };
  } catch (error) {
    console.error('Error in getDiscoveryProfilesService:', error);
    throw new Error(`Failed to get discovery profiles: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

function findBestInterestMatches(currentUser: any, candidates: any[]) {
  if (!currentUser.interests?.length) return [];

  const matches = candidates
    .map(candidate => {
      if (!candidate.interests?.length) return null;

      const commonInterests = currentUser.interests.filter((interest: string) =>
        candidate.interests.includes(interest)
      );

      const matchPercentage = (commonInterests.length / currentUser.interests.length) * 100;

      if (matchPercentage >= 50) { // At least 50% interest match
        return {
          ...candidate,
          matchPercentage: Math.round(matchPercentage),
          commonInterests,
          matchReason: `${commonInterests.length} shared interests: ${commonInterests.slice(0, 3).join(', ')}${commonInterests.length > 3 ? '...' : ''}`
        };
      }
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => b.matchPercentage - a.matchPercentage)
    .slice(0, 10); // Top 10 matches

  return matches;
}

function findBestLookingForMatches(currentUser: any, candidates: any[]) {
  if (!currentUser.lookingFor) return [];

  const matches = candidates
    .filter(candidate => candidate.lookingFor === currentUser.lookingFor)
    .map(candidate => ({
      ...candidate,
      matchPercentage: 100,
      matchReason: `Both looking for: ${currentUser.lookingFor}`
    }))
    .slice(0, 10);

  return matches;
}

function findBestLifestyleMatches(currentUser: any, candidates: any[]) {
  const lifestyleFields = ['exercise', 'drinking', 'smoking'];
  
  const matches = candidates
    .map(candidate => {
      let matchingFields = 0;
      let totalFields = 0;
      const matchedLifestyle: string[] = [];

      lifestyleFields.forEach(field => {
        if (currentUser[field] && candidate[field]) {
          totalFields++;
          if (currentUser[field] === candidate[field]) {
            matchingFields++;
            matchedLifestyle.push(`${field}: ${currentUser[field]}`);
          }
        }
      });

      if (totalFields === 0) return null;

      const matchPercentage = (matchingFields / totalFields) * 100;

      if (matchPercentage >= 66) { // At least 2/3 lifestyle match
        return {
          ...candidate,
          matchPercentage: Math.round(matchPercentage),
          matchReason: `Lifestyle match: ${matchedLifestyle.join(', ')}`
        };
      }
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => b.matchPercentage - a.matchPercentage)
    .slice(0, 10);

  return matches;
}

function findBestZodiacMatches(currentUser: any, candidates: any[]) {
  if (!currentUser.zodiac) return [];

  const matches = candidates
    .filter(candidate => candidate.zodiac === currentUser.zodiac)
    .map(candidate => ({
      ...candidate,
      matchPercentage: 100,
      matchReason: `Same zodiac sign: ${currentUser.zodiac}`
    }))
    .slice(0, 10);

  return matches;
}

async function findPerfectMatches(currentUser: any, candidates: any[]) {
  try {
    // Use enhanced perfect match service for AI-powered matching
    const enhancedPerfectMatchService = new EnhancedPerfectMatchService();
    const enhancedMatches = await enhancedPerfectMatchService.findEnhancedPerfectMatches(
      currentUser, 
      candidates
    );

    // Convert enhanced results to match the expected format
    return enhancedMatches.map(match => ({
      ...candidates.find(c => c._id.toString() === match.userId),
      matchPercentage: match.matchPercentage,
      matchReason: match.matchReason,
      compatibilityBreakdown: match.compatibilityBreakdown,
      explanations: match.explanations,
      aiInsights: match.aiInsights,
      perfectMatchScore: match.perfectMatchScore,
      multiDimensionalAnalysis: match.multiDimensionalAnalysis,
      confidenceLevel: match.confidenceLevel,
      matchType: match.matchType
    }));
  } catch (error) {
    console.error('Error finding enhanced perfect matches, falling back to basic:', error);
    
    // Fallback to original implementation
    const matches = await Promise.all(candidates.map(async candidate => {
      try {
        // Multi-dimensional scoring with AI insights
        const multiDimensionalScore = await calculateMultiDimensionalScore(currentUser, candidate);
        
        if (multiDimensionalScore.overallScore >= 90) { // Raised threshold for perfect matches
          return {
            ...candidate,
            matchPercentage: Math.round(multiDimensionalScore.overallScore),
            matchReason: multiDimensionalScore.primaryReason,
            compatibilityBreakdown: multiDimensionalScore.breakdown,
            explanations: multiDimensionalScore.explanations,
            aiInsights: multiDimensionalScore.aiInsights,
            perfectMatchScore: multiDimensionalScore.overallScore
          };
        }
        return null;
      } catch (error) {
        console.error('Error calculating perfect match score for candidate:', error);
        return null;
      }
    }));

    return matches
      .filter(Boolean)
      .sort((a, b) => b.perfectMatchScore - a.perfectMatchScore)
      .slice(0, 8); // Increased to top 8 perfect matches
  }
}

/**
 * Calculate multi-dimensional matching scores with AI insights
 */
export async function calculateMultiDimensionalScore(currentUser: any, candidate: any) {
  const breakdown = {
    interests: 0,
    lifestyle: 0,
    goals: 0,
    personality: 0,
    physical: 0,
    values: 0,
    communication: 0,
    longTermCompatibility: 0
  };

  const explanations: string[] = [];
  const aiInsights: string[] = [];
  let totalWeightedScore = 0;
  let maxPossibleScore = 0;

  // 1. Enhanced Interest Compatibility (20% weight)
  if (currentUser.interests?.length && candidate.interests?.length) {
    const interestAnalysis = calculateEnhancedInterestCompatibility(currentUser.interests, candidate.interests);
    breakdown.interests = interestAnalysis.score;
    totalWeightedScore += interestAnalysis.score * 0.20;
    maxPossibleScore += 100 * 0.20;
    
    if (interestAnalysis.score >= 70) {
      explanations.push(interestAnalysis.explanation);
      aiInsights.push(`Interest diversity index: ${interestAnalysis.diversityScore}%`);
    }
  }

  // 2. Enhanced Lifestyle Compatibility (18% weight)
  const lifestyleAnalysis = calculateEnhancedLifestyleCompatibility(currentUser, candidate);
  breakdown.lifestyle = lifestyleAnalysis.score;
  totalWeightedScore += lifestyleAnalysis.score * 0.18;
  maxPossibleScore += 100 * 0.18;
  
  if (lifestyleAnalysis.score >= 75) {
    explanations.push(lifestyleAnalysis.explanation);
    aiInsights.push(`Lifestyle harmony score: ${lifestyleAnalysis.harmonyScore}%`);
  }

  // 3. Goal Alignment with Future Planning (15% weight)
  const goalAnalysis = calculateGoalAlignmentScore(currentUser, candidate);
  breakdown.goals = goalAnalysis.score;
  totalWeightedScore += goalAnalysis.score * 0.15;
  maxPossibleScore += 100 * 0.15;
  
  if (goalAnalysis.score >= 80) {
    explanations.push(goalAnalysis.explanation);
    aiInsights.push(`Future compatibility: ${goalAnalysis.futureScore}%`);
  }

  // 4. AI-Powered Personality Compatibility (12% weight)
  const personalityAnalysis = await calculateAIPersonalityCompatibility(currentUser, candidate);
  breakdown.personality = personalityAnalysis.score;
  totalWeightedScore += personalityAnalysis.score * 0.12;
  maxPossibleScore += 100 * 0.12;
  
  if (personalityAnalysis.score >= 75) {
    explanations.push(personalityAnalysis.explanation);
    aiInsights.push(`Personality match type: ${personalityAnalysis.matchType}`);
  }

  // 5. Enhanced Physical Compatibility (10% weight)
  const physicalAnalysis = calculateEnhancedPhysicalCompatibility(currentUser, candidate);
  breakdown.physical = physicalAnalysis.score;
  totalWeightedScore += physicalAnalysis.score * 0.10;
  maxPossibleScore += 100 * 0.10;
  
  if (physicalAnalysis.score >= 70) {
    explanations.push(physicalAnalysis.explanation);
    aiInsights.push(`Physical harmony: ${physicalAnalysis.harmonyType}`);
  }

  // 6. Core Values Alignment (10% weight)
  const valuesAnalysis = calculateCoreValuesAlignment(currentUser, candidate);
  breakdown.values = valuesAnalysis.score;
  totalWeightedScore += valuesAnalysis.score * 0.10;
  maxPossibleScore += 100 * 0.10;
  
  if (valuesAnalysis.score >= 80) {
    explanations.push(valuesAnalysis.explanation);
    aiInsights.push(`Value alignment strength: ${valuesAnalysis.alignmentType}`);
  }

  // 7. Communication Style Compatibility (8% weight)
  const communicationAnalysis = calculateCommunicationCompatibility(currentUser, candidate);
  breakdown.communication = communicationAnalysis.score;
  totalWeightedScore += communicationAnalysis.score * 0.08;
  maxPossibleScore += 100 * 0.08;
  
  if (communicationAnalysis.score >= 75) {
    explanations.push(communicationAnalysis.explanation);
    aiInsights.push(`Communication style: ${communicationAnalysis.styleMatch}`);
  }

  // 8. Long-term Compatibility Prediction (7% weight)
  const longTermAnalysis = await calculateLongTermCompatibility(currentUser, candidate);
  breakdown.longTermCompatibility = longTermAnalysis.score;
  totalWeightedScore += longTermAnalysis.score * 0.07;
  maxPossibleScore += 100 * 0.07;
  
  if (longTermAnalysis.score >= 80) {
    explanations.push(longTermAnalysis.explanation);
    aiInsights.push(`Long-term potential: ${longTermAnalysis.potentialType}`);
  }

  // Calculate overall score
  const overallScore = maxPossibleScore > 0 ? (totalWeightedScore / maxPossibleScore) * 100 : 0;
  
  // Generate primary reason based on highest scoring dimension
  const primaryDimension = Object.entries(breakdown).reduce((max, current) => 
    current[1] > max[1] ? current : max
  );
  
  const primaryReason = generatePrimaryMatchReason(primaryDimension[0], primaryDimension[1], explanations);

  return {
    overallScore,
    breakdown,
    explanations: explanations.slice(0, 5), // Top 5 explanations
    aiInsights: aiInsights.slice(0, 3), // Top 3 AI insights
    primaryReason
  };
}

/**
 * Enhanced interest compatibility with diversity scoring
 */
function calculateEnhancedInterestCompatibility(userInterests: string[], candidateInterests: string[]) {
  const commonInterests = userInterests.filter(interest => candidateInterests.includes(interest));
  const uniqueUserInterests = userInterests.filter(interest => !candidateInterests.includes(interest));
  const uniqueCandidateInterests = candidateInterests.filter(interest => !userInterests.includes(interest));
  
  // Base compatibility score
  const baseScore = (commonInterests.length / Math.max(userInterests.length, candidateInterests.length)) * 100;
  
  // Diversity bonus (having some different interests is good)
  const diversityScore = Math.min((uniqueCandidateInterests.length / candidateInterests.length) * 100, 30);
  
  // Depth bonus (more shared interests = deeper connection)
  const depthBonus = Math.min(commonInterests.length * 5, 20);
  
  const finalScore = Math.min(baseScore + diversityScore * 0.3 + depthBonus, 100);
  
  return {
    score: Math.round(finalScore),
    diversityScore: Math.round(diversityScore),
    explanation: `${commonInterests.length} shared interests with ${uniqueCandidateInterests.length} new ones to explore`,
    commonInterests,
    uniqueInterests: uniqueCandidateInterests.slice(0, 3)
  };
}

/**
 * Enhanced lifestyle compatibility with harmony scoring
 */
function calculateEnhancedLifestyleCompatibility(currentUser: any, candidate: any) {
  const lifestyleFields = ['exercise', 'drinking', 'smoking', 'kids', 'religion', 'pets'];
  const importantFields = ['kids', 'religion']; // These have higher weight
  
  let totalScore = 0;
  let maxScore = 0;
  let harmonyFactors = 0;
  const matchedAspects: string[] = [];
  const complementaryAspects: string[] = [];

  lifestyleFields.forEach(field => {
    if (currentUser[field] && candidate[field]) {
      const weight = importantFields.includes(field) ? 2 : 1;
      maxScore += weight;
      
      if (currentUser[field] === candidate[field]) {
        totalScore += weight;
        matchedAspects.push(field);
        harmonyFactors++;
      } else if (areComplementaryValues(field, currentUser[field], candidate[field])) {
        totalScore += weight * 0.7; // Complementary values get partial credit
        complementaryAspects.push(field);
        harmonyFactors += 0.5;
      }
    }
  });

  const score = maxScore > 0 ? (totalScore / maxScore) * 100 : 50;
  const harmonyScore = Math.min((harmonyFactors / lifestyleFields.length) * 100, 100);
  
  return {
    score: Math.round(score),
    harmonyScore: Math.round(harmonyScore),
    explanation: `${matchedAspects.length} lifestyle matches${complementaryAspects.length > 0 ? ` + ${complementaryAspects.length} complementary traits` : ''}`,
    matchedAspects,
    complementaryAspects
  };
}

/**
 * Goal alignment with future planning analysis
 */
function calculateGoalAlignmentScore(currentUser: any, candidate: any) {
  if (!currentUser.lookingFor || !candidate.lookingFor) {
    return { score: 50, futureScore: 50, explanation: 'Limited goal information available' };
  }

  // Direct goal matching
  const directMatch = currentUser.lookingFor === candidate.lookingFor;
  let baseScore = directMatch ? 100 : 0;
  
  // Compatible goals (not exact but compatible)
  if (!directMatch) {
    baseScore = calculateGoalCompatibility(currentUser.lookingFor, candidate.lookingFor);
  }
  
  // Future planning compatibility (based on age, career stage, etc.)
  const futureScore = calculateFuturePlanningCompatibility(currentUser, candidate);
  
  // Combined score with future planning influence
  const finalScore = (baseScore * 0.7) + (futureScore * 0.3);
  
  return {
    score: Math.round(finalScore),
    futureScore: Math.round(futureScore),
    explanation: directMatch ? 
      `Both seeking: ${currentUser.lookingFor}` : 
      `Compatible relationship goals with aligned future plans`,
    goalType: currentUser.lookingFor,
    compatibility: directMatch ? 'exact' : 'compatible'
  };
}

/**
 * AI-powered personality compatibility analysis
 */
async function calculateAIPersonalityCompatibility(currentUser: any, candidate: any) {
  try {
    // Use bio text analysis for personality insights
    const userPersonality = analyzePersonalityFromBio(currentUser.bio || '');
    const candidatePersonality = analyzePersonalityFromBio(candidate.bio || '');
    
    // Calculate compatibility based on personality traits
    const compatibilityScore = calculatePersonalityCompatibility(userPersonality, candidatePersonality);
    
    // Determine match type
    const matchType = determinePersonalityMatchType(userPersonality, candidatePersonality);
    
    return {
      score: compatibilityScore,
      matchType,
      explanation: `${matchType} personality compatibility`,
      userTraits: userPersonality.dominantTraits,
      candidateTraits: candidatePersonality.dominantTraits
    };
  } catch (error) {
    console.error('Error in AI personality analysis:', error);
    return {
      score: 60,
      matchType: 'balanced',
      explanation: 'Personality analysis unavailable',
      userTraits: [],
      candidateTraits: []
    };
  }
}

/**
 * Enhanced physical compatibility with facial analysis
 */
function calculateEnhancedPhysicalCompatibility(currentUser: any, candidate: any) {
  let score = 50; // Base score
  let harmonyType = 'unknown';
  const factors: string[] = [];

  // Facial compatibility if available
  if (currentUser.avgLandmarkFeatures && candidate.avgLandmarkFeatures) {
    const facialScore = calculateFacialCompatibility(currentUser.avgLandmarkFeatures, candidate.avgLandmarkFeatures);
    score = (score + facialScore) / 2;
    factors.push('facial harmony');
    
    if (facialScore > 70) {
      harmonyType = 'high facial compatibility';
    }
  }

  // Height compatibility
  if (currentUser.height && candidate.height) {
    const heightScore = calculateHeightCompatibility(currentUser.height, candidate.height, currentUser.gender);
    score = (score + heightScore) / 2;
    factors.push('height compatibility');
  }

  // Photo quality and verification bonus
  if (candidate.faceMatching && currentUser.faceMatching) {
    score += 10;
    factors.push('verified photos');
    harmonyType = harmonyType === 'unknown' ? 'verified compatibility' : harmonyType;
  }

  return {
    score: Math.min(Math.round(score), 100),
    harmonyType: harmonyType || 'general compatibility',
    explanation: factors.length > 0 ? 
      `Physical compatibility: ${factors.join(', ')}` : 
      'Basic physical compatibility',
    factors
  };
}

/**
 * Core values alignment analysis
 */
function calculateCoreValuesAlignment(currentUser: any, candidate: any) {
  const valueFields = ['religion', 'politicalViews', 'familyValues', 'careerAmbition'];
  let alignmentScore = 0;
  let totalFields = 0;
  const alignedValues: string[] = [];
  
  valueFields.forEach(field => {
    if (currentUser[field] && candidate[field]) {
      totalFields++;
      if (currentUser[field] === candidate[field]) {
        alignmentScore++;
        alignedValues.push(field);
      }
    }
  });

  const score = totalFields > 0 ? (alignmentScore / totalFields) * 100 : 60;
  const alignmentType = score >= 80 ? 'strong' : score >= 60 ? 'moderate' : 'developing';
  
  return {
    score: Math.round(score),
    alignmentType,
    explanation: alignedValues.length > 0 ? 
      `Aligned on ${alignedValues.length} core values` : 
      'Developing value compatibility',
    alignedValues
  };
}

/**
 * Communication style compatibility
 */
function calculateCommunicationCompatibility(currentUser: any, candidate: any) {
  // Analyze communication style from bio length, emoji usage, etc.
  const userStyle = analyzeCommunicationStyle(currentUser.bio || '');
  const candidateStyle = analyzeCommunicationStyle(candidate.bio || '');
  
  const styleCompatibility = calculateStyleCompatibility(userStyle, candidateStyle);
  const styleMatch = determineStyleMatch(userStyle, candidateStyle);
  
  return {
    score: styleCompatibility,
    styleMatch,
    explanation: `${styleMatch} communication styles`,
    userStyle: userStyle.type,
    candidateStyle: candidateStyle.type
  };
}

/**
 * Long-term compatibility prediction using historical data
 */
async function calculateLongTermCompatibility(currentUser: any, candidate: any) {
  try {
    // Age compatibility for long-term relationships
    const ageCompatibility = calculateAgeCompatibilityForLongTerm(currentUser.dateOfBirth, candidate.dateOfBirth);
    
    // Life stage alignment
    const lifeStageScore = calculateLifeStageAlignment(currentUser, candidate);
    
    // Stability factors
    const stabilityScore = calculateStabilityFactors(currentUser, candidate);
    
    const overallScore = (ageCompatibility + lifeStageScore + stabilityScore) / 3;
    const potentialType = overallScore >= 85 ? 'excellent' : overallScore >= 70 ? 'good' : 'developing';
    
    return {
      score: Math.round(overallScore),
      potentialType,
      explanation: `${potentialType} long-term relationship potential`,
      factors: {
        ageCompatibility: Math.round(ageCompatibility),
        lifeStage: Math.round(lifeStageScore),
        stability: Math.round(stabilityScore)
      }
    };
  } catch (error) {
    console.error('Error calculating long-term compatibility:', error);
    return {
      score: 65,
      potentialType: 'moderate',
      explanation: 'Moderate long-term potential',
      factors: {}
    };
  }
}

/**
 * Generate primary match reason based on highest scoring dimension
 */
function generatePrimaryMatchReason(dimension: string, score: number, explanations: string[]): string {
  const dimensionReasons: { [key: string]: string } = {
    interests: 'Perfect interest alignment',
    lifestyle: 'Ideal lifestyle compatibility',
    goals: 'Shared relationship goals',
    personality: 'Exceptional personality match',
    physical: 'Strong physical compatibility',
    values: 'Deep value alignment',
    communication: 'Perfect communication sync',
    longTermCompatibility: 'Excellent long-term potential'
  };

  const baseReason = dimensionReasons[dimension] || 'High overall compatibility';
  return explanations.length > 0 ? `${baseReason}: ${explanations[0]}` : baseReason;
}

// Helper functions for the enhanced calculations
function areComplementaryValues(field: string, value1: any, value2: any): boolean {
  // Define complementary value pairs
  const complementaryPairs: { [key: string]: string[][] } = {
    exercise: [['Regular', 'Sometimes'], ['Active', 'Moderate']],
    drinking: [['Social', 'Rarely'], ['Occasionally', 'Never']],
    smoking: [['Never', 'Trying to quit']]
  };

  const pairs = complementaryPairs[field];
  if (!pairs) return false;

  return pairs.some(pair => 
    (pair.includes(value1) && pair.includes(value2)) && value1 !== value2
  );
}

function calculateGoalCompatibility(goal1: string, goal2: string): number {
  const compatibilityMatrix: { [key: string]: { [key: string]: number } } = {
    'Life partner': { 'Something serious': 80, 'Marriage': 90, 'Long-term relationship': 85 },
    'Something serious': { 'Life partner': 80, 'Marriage': 75, 'Long-term relationship': 90 },
    'Something casual': { 'Fun': 85, 'Dating': 70, 'Friendship': 60 },
    'Marriage': { 'Life partner': 90, 'Something serious': 75, 'Long-term relationship': 80 }
  };

  return compatibilityMatrix[goal1]?.[goal2] || 30;
}

function calculateFuturePlanningCompatibility(user1: any, user2: any): number {
  let score = 50;
  
  // Age-based future planning
  const age1 = calculateAge(user1.dateOfBirth);
  const age2 = calculateAge(user2.dateOfBirth);
  
  if (Math.abs(age1 - age2) <= 5) score += 20;
  else if (Math.abs(age1 - age2) <= 10) score += 10;
  
  // Career stage alignment
  if (user1.job && user2.job) {
    const careerStage1 = determineCareerStage(user1.job, age1);
    const careerStage2 = determineCareerStage(user2.job, age2);
    if (careerStage1 === careerStage2) score += 15;
  }
  
  return Math.min(score, 100);
}

function calculateAge(dateOfBirth: Date): number {
  if (!dateOfBirth) return 25; // Default age
  return Math.floor((new Date().getTime() - new Date(dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
}

function determineCareerStage(job: string, age: number): string {
  if (age < 25) return 'entry';
  if (age < 35) return 'growth';
  if (age < 50) return 'established';
  return 'senior';
}

function analyzePersonalityFromBio(bio: string): any {
  const traits = {
    extroversion: 0,
    openness: 0,
    conscientiousness: 0,
    agreeableness: 0,
    neuroticism: 0
  };

  // Simple keyword-based personality analysis
  const extroversionWords = ['social', 'outgoing', 'party', 'friends', 'adventure'];
  const opennessWords = ['travel', 'art', 'music', 'creative', 'explore'];
  const conscientiousnessWords = ['work', 'goal', 'organized', 'plan', 'career'];
  const agreeablenessWords = ['kind', 'caring', 'help', 'family', 'love'];

  const lowerBio = bio.toLowerCase();
  
  traits.extroversion = extroversionWords.filter(word => lowerBio.includes(word)).length * 20;
  traits.openness = opennessWords.filter(word => lowerBio.includes(word)).length * 20;
  traits.conscientiousness = conscientiousnessWords.filter(word => lowerBio.includes(word)).length * 20;
  traits.agreeableness = agreeablenessWords.filter(word => lowerBio.includes(word)).length * 20;

  const dominantTraits = Object.entries(traits)
    .filter(([_, score]) => score > 40)
    .map(([trait, _]) => trait);

  return { traits, dominantTraits };
}

function calculatePersonalityCompatibility(personality1: any, personality2: any): number {
  // Calculate compatibility based on complementary and similar traits
  let score = 50;
  
  // Similar agreeableness and openness are good
  if (Math.abs(personality1.traits.agreeableness - personality2.traits.agreeableness) < 20) score += 15;
  if (Math.abs(personality1.traits.openness - personality2.traits.openness) < 20) score += 15;
  
  // Complementary extroversion can work well
  const extroversionDiff = Math.abs(personality1.traits.extroversion - personality2.traits.extroversion);
  if (extroversionDiff < 20 || extroversionDiff > 60) score += 10;
  
  return Math.min(score, 100);
}

function determinePersonalityMatchType(personality1: any, personality2: any): string {
  const trait1 = personality1.dominantTraits[0] || 'balanced';
  const trait2 = personality2.dominantTraits[0] || 'balanced';
  
  if (trait1 === trait2) return 'similar';
  if ((trait1 === 'extroversion' && trait2 === 'agreeableness') || 
      (trait1 === 'agreeableness' && trait2 === 'extroversion')) return 'complementary';
  return 'balanced';
}

function calculateHeightCompatibility(height1: string, height2: string, gender1: string): number {
  const h1 = parseInt(height1) || 170;
  const h2 = parseInt(height2) || 170;
  
  // Traditional height preferences
  if (gender1 === 'male') {
    return h1 >= h2 ? 80 : 60;
  } else {
    return h2 >= h1 ? 80 : 60;
  }
}

function analyzeCommunicationStyle(bio: string): any {
  const length = bio.length;
  const emojiCount = (bio.match(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]/gu) || []).length;
  
  let type = 'balanced';
  if (length > 200 && emojiCount > 3) type = 'expressive';
  else if (length < 100 && emojiCount < 2) type = 'concise';
  else if (emojiCount > 5) type = 'playful';
  
  return { type, length, emojiCount };
}

function calculateStyleCompatibility(style1: any, style2: any): number {
  if (style1.type === style2.type) return 85;
  if ((style1.type === 'expressive' && style2.type === 'playful') ||
      (style1.type === 'playful' && style2.type === 'expressive')) return 75;
  return 65;
}

function determineStyleMatch(style1: any, style2: any): string {
  if (style1.type === style2.type) return 'matching';
  return 'complementary';
}

function calculateAgeCompatibilityForLongTerm(dob1: Date, dob2: Date): number {
  const age1 = calculateAge(dob1);
  const age2 = calculateAge(dob2);
  const ageDiff = Math.abs(age1 - age2);
  
  if (ageDiff <= 3) return 95;
  if (ageDiff <= 5) return 85;
  if (ageDiff <= 8) return 75;
  if (ageDiff <= 12) return 65;
  return 50;
}

function calculateLifeStageAlignment(user1: any, user2: any): number {
  const age1 = calculateAge(user1.dateOfBirth);
  const age2 = calculateAge(user2.dateOfBirth);
  
  const stage1 = getLifeStage(age1);
  const stage2 = getLifeStage(age2);
  
  return stage1 === stage2 ? 90 : 60;
}

function getLifeStage(age: number): string {
  if (age < 25) return 'early-career';
  if (age < 35) return 'career-building';
  if (age < 45) return 'established';
  return 'mature';
}

function calculateStabilityFactors(user1: any, user2: any): number {
  let score = 50;
  
  // Job stability
  if (user1.job && user2.job) score += 20;
  
  // Education level
  if (user1.education && user2.education) score += 15;
  
  // Profile completeness indicates stability
  const completeness1 = calculateProfileCompleteness(user1);
  const completeness2 = calculateProfileCompleteness(user2);
  
  if (completeness1 > 80 && completeness2 > 80) score += 15;
  
  return Math.min(score, 100);
}

function getBestCategory(categoryCounts: Record<string, number>) {
  const entries = Object.entries(categoryCounts);
  const best = entries.reduce((max, current) => 
    current[1] > max[1] ? current : max
  );
  
  const categoryNames: Record<string, string> = {
    interestBased: 'Shared Interests',
    lookingForBased: 'Same Goals',
    lifestyleBased: 'Lifestyle Match',
    zodiacBased: 'Zodiac Compatibility',
    perfectMatch: 'Perfect Match'
  };

  return {
    category: best[0],
    name: categoryNames[best[0]],
    count: best[1]
  };
}

// Enhanced discovery profiles service using the new EnhancedDiscoveryEngine
export async function getEnhancedDiscoveryProfilesService(
  userId: string, 
  mode: string = 'swipeSizzle'
) {
  try {
    const { EnhancedDiscoveryEngine } = await import('../../ai/discovery/enhancedDiscoveryEngine');
    const discoveryEngine = new EnhancedDiscoveryEngine();
    
    // Generate enhanced discovery categories
    const enhancedResult = await discoveryEngine.generateDiscoveryCategories(userId, mode);
    
    // Transform to match existing API format for backward compatibility
    const categories: any = {};
    
    enhancedResult.categories.forEach(category => {
      const categoryKey = category.id.replace(/_/g, '');
      categories[categoryKey] = {
        title: category.name,
        description: category.description,
        matches: category.matches.map(match => ({
          ...match.user,
          matchPercentage: match.matchPercentage,
          matchReason: match.matchReason,
          compatibilityBreakdown: match.compatibilityBreakdown,
          explanations: match.explanations
        })),
        count: category.matchCount,
        relevanceScore: category.relevanceScore,
        isPersonalized: category.isPersonalized,
        categoryType: category.categoryType
      };
    });

    // Find the best category
    const bestCategory = enhancedResult.categories.reduce((best, current) => 
      current.matchCount > best.matchCount ? current : best
    );

    return {
      categories,
      summary: {
        totalCategories: enhancedResult.categories.length,
        totalMatches: enhancedResult.totalMatches,
        bestCategory: {
          category: bestCategory.id,
          name: bestCategory.name,
          count: bestCategory.matchCount
        }
      },
      enhanced: {
        personalizedOrder: enhancedResult.personalizedOrder,
        recommendations: enhancedResult.recommendations,
        userPreferences: enhancedResult.userPreferences
      }
    };
  } catch (error) {
    console.error('Error in getEnhancedDiscoveryProfilesService:', error);
    
    // Fallback to original service if enhanced version fails
    console.log('Falling back to original discovery service...');
    return await getDiscoveryProfilesService(userId);
  }
}