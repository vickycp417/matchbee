import Filter from '../../../models/Filter';
import User from '../../../models/User';
import {UserModes} from '../../../models/UserModes';
import {BackdoorProfile} from '../../../models/BackdoorProfile';
import {NinjaProfile} from '../../../models/NinjaProfile';
import {RoamProfile} from '../../../models/RoamProfile';
import mongoose from 'mongoose';

// Helper function to get users who have a specific mode enabled and setup completed
async function getModeEnabledUsers(mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam', logPrefix?: string): Promise<mongoose.Types.ObjectId[]> {
  try {
    const prefix = logPrefix ? `[${logPrefix}]` : '[getModeEnabledUsers]';
    console.log(`${prefix} Getting users with ${mode} mode enabled`);

    let enabledUserIds: mongoose.Types.ObjectId[] = [];

    if (mode === 'swipeSizzle') {
      // For swipeSizzle (default mode), include all users
      console.log(`${prefix} SwipeSizzle mode: Getting all users`);
      const allUsers = await User.find({}).select('_id').lean();
      enabledUserIds = allUsers.map(u => u._id);
    } else {
      // For other modes, check UserModes collection
      const userModes = await UserModes.find({ [`modes.${mode}`]: true })
        .select('userId')
        .lean();
      enabledUserIds = userModes.map(um => um.userId);
    }

    console.log(`${prefix} Found ${enabledUserIds.length} users with ${mode} mode enabled`);

    if (enabledUserIds.length === 0) {
      return [];
    }

    let activeUserIds: mongoose.Types.ObjectId[] = [];

    // Check for active profiles based on mode
    switch (mode) {
      case 'backdoor':
        const backdoorProfiles = await BackdoorProfile.find({
          userId: { $in: enabledUserIds },
          isActive: true
        }).select('userId').lean();
        activeUserIds = backdoorProfiles.map(p => p.userId);
        break;
        
      case 'ninja':
        const ninjaProfiles = await NinjaProfile.find({
          userId: { $in: enabledUserIds },
          isActive: true
        }).select('userId').lean();
        activeUserIds = ninjaProfiles.map(p => p.userId);
        break;
        
      case 'roam':
        const roamProfiles = await RoamProfile.find({
          userId: { $in: enabledUserIds },
          isActive: true
        }).select('userId').lean();
        activeUserIds = roamProfiles.map(p => p.userId);
        break;
        
      default: // swipeSizzle
        // For SwipeSizzle, users are already filtered above, just return them
        activeUserIds = enabledUserIds;
        break;
    }

    console.log(`${prefix} ${mode} mode: ${activeUserIds.length} users with mode enabled and active profiles`);
    return activeUserIds;
    
  } catch (error) {
    console.error(`Error in getModeEnabledUsers for ${mode}:`, error);
    return [];
  }
}

// Helper function to check if a specific user has a mode enabled
async function isUserModeEnabled(userId: string, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'): Promise<boolean> {
  try {
    console.log(`[isUserModeEnabled] Checking if user ${userId} has ${mode} mode enabled`);
    
    // For swipeSizzle mode, just check if user exists (it's the default mode for all users)
    if (mode === 'swipeSizzle') {
      const user = await User.findById(userId).lean();
      const isEnabled = !!user;
      console.log(`[isUserModeEnabled] User ${userId} swipeSizzle mode enabled: ${isEnabled}`);
      return isEnabled;
    }
    
    // For other modes, use the full mode validation
    const modeEnabledUsers = await getModeEnabledUsers(mode, `isUserModeEnabled-${mode}`);
    const isEnabled = modeEnabledUsers.some(id => id.toString() === userId);
    
    console.log(`[isUserModeEnabled] User ${userId} ${mode} mode enabled: ${isEnabled}`);
    return isEnabled;
  } catch (error) {
    console.error(`Error checking if user ${userId} has ${mode} mode enabled:`, error);
    return false;
  }
}

export async function createOrUpdateFilterService(
    userId: string, 
    filterData: any, 
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'
) {
    console.log(`[createOrUpdateFilterService] Creating/updating filter for user ${userId} in ${mode} mode`);
    
    // Only verify mode enablement for special modes (not swipeSizzle which is default)
    if (mode !== 'swipeSizzle') {
        const isModeEnabled = await isUserModeEnabled(userId, mode);
        if (!isModeEnabled) {
            throw new Error(`User does not have ${mode} mode enabled or active profile`);
        }
    } else {
        console.log(`[createOrUpdateFilterService] SwipeSizzle mode - no special validation required`);
    }
    // Parse interests if it's a string
    if (filterData.interests && typeof filterData.interests === 'string') {
        try {
            filterData.interests = JSON.parse(filterData.interests);
        } catch {
            filterData.interests = [];
        }
    }

    // Helper function to remove null/undefined values
    const removeNullValues = (obj: any) => {
        const cleaned: any = {};
        for (const [key, value] of Object.entries(obj)) {
            if (value !== null && value !== undefined && value !== '') {
                cleaned[key] = value;
            }
        }
        return cleaned;
    };

    // Build landmark features object, excluding null values
    const landmarkFeatures = removeNullValues({
        faceShape: filterData.faceShape,
        noseLengthType: filterData.noseLengthType,
        eyeColor: filterData.eyeColor,
        mouthWidthType: filterData.mouthWidthType,
        eyebrowDistance: filterData.eyebrowDistance,
        lipFullness: filterData.lipFullness,
        eyeOpenness: filterData.eyeOpenness,
        foreheadHeight: filterData.foreheadHeight
    });

    // Ensure ranges are properly structured
    const processedData: any = {
        mode, // Add mode to filter data
        ageRange: {
            min: filterData.ageRange?.min || filterData.ageMin || 18,
            max: filterData.ageRange?.max || filterData.ageMax || 40
        },
        distanceRange: {
            min: filterData.distanceRange?.min || filterData.distanceMin || 1,
            max: filterData.distanceRange?.max || filterData.distanceMax || 50
        },
        heightRange: {
            min: filterData.heightRange?.min || filterData.heightMin || 140,
            max: filterData.heightRange?.max || filterData.heightMax || 200
        },
        weightRange: {
            min: filterData.weightRange?.min || filterData.weightMin || 40,
            max: filterData.weightRange?.max || filterData.weightMax || 120
        },
        interests: filterData.interests || [],
        nearbyOnly: filterData.nearbyOnly || false,
        landmarkFeatures
    };

    // Add optional fields only if they're not null/undefined/empty
    const optionalFields = ['gender', 'hometown', 'job', 'education', 'exercise', 'drinking', 'smoking', 'lookingFor', 'kids', 'zodiac', 'religion'];
    
    for (const field of optionalFields) {
        if (filterData[field] !== null && filterData[field] !== undefined && filterData[field] !== '') {
            processedData[field] = filterData[field];
        }
    }

    const filter = await Filter.findOneAndUpdate(
        { 
            userId: new mongoose.Types.ObjectId(userId),
            mode: mode // Include mode in query
        },
        processedData,
        { new: true, upsert: true, runValidators: true }
    );

    console.log(`[createOrUpdateFilterService] Filter ${filter ? 'updated' : 'created'} for user ${userId} in ${mode} mode`);
    return filter.toObject(); // Convert Mongoose document to plain object
}

export async function getUserFilterService(
    userId: string, 
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'
) {
    console.log(`[getUserFilterService] Getting filter for user ${userId} in ${mode} mode`);
    
    const filter = await Filter.findOne({ 
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
    });

    if (!filter) {
        console.log(`[getUserFilterService] No filter found for user ${userId} in ${mode} mode, returning default`);
        // Return default filter if none exists
        return {
            userId,
            mode,
            ageRange: { min: 18, max: 40 },
            distanceRange: { min: 1, max: 50 },
            heightRange: { min: 140, max: 200 },
            weightRange: { min: 40, max: 120 },
            interests: [],
            nearbyOnly: false,
            landmarkFeatures: {}
        };
    }

    console.log(`[getUserFilterService] Found filter for user ${userId} in ${mode} mode`);
    return filter.toObject(); // Convert Mongoose document to plain object
}

export async function deleteUserFilterService(
    userId: string, 
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'
) {
    console.log(`[deleteUserFilterService] Deleting filter for user ${userId} in ${mode} mode`);
    
    const deletedFilter = await Filter.findOneAndDelete({ 
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
    });

    if (!deletedFilter) {
        throw new Error(`Filter not found for user ${userId} in ${mode} mode`);
    }

    console.log(`[deleteUserFilterService] Filter deleted for user ${userId} in ${mode} mode`);
    return JSON.parse(JSON.stringify(deletedFilter)); // Convert to plain object
}

export async function getFilteredUsersService(
    userId: string, 
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam',
    currentUserLocation?: { latitude: number, longitude: number }
) {
    console.log(`[getFilteredUsersService] Getting filtered users for user ${userId} in ${mode} mode`);
    
    // Get users who have the specific mode enabled and setup completed
    const modeEnabledUserIds = await getModeEnabledUsers(mode, 'getFilteredUsersService');
    
    if (modeEnabledUserIds.length === 0) {
        console.log(`[getFilteredUsersService] No users found with ${mode} mode enabled`);
        return [];
    }
    
    const userFilter = await Filter.findOne({ 
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
    });

    if (!userFilter) {
        console.log(`[getFilteredUsersService] No filter found for user ${userId} in ${mode} mode, returning mode-enabled users`);
        // If no filter exists, return mode-enabled users except the current user
        return await User.find({
            _id: { 
                $ne: new mongoose.Types.ObjectId(userId),
                $in: modeEnabledUserIds
            }
        }).select('-__v');
    }

    // Build the query based on filter criteria
    const query: any = {
        _id: { 
            $ne: new mongoose.Types.ObjectId(userId), // Exclude current user
            $in: modeEnabledUserIds // Only include users with mode enabled
        }
    };
    
    console.log(`[getFilteredUsersService] Filtering from ${modeEnabledUserIds.length} mode-enabled users in ${mode} mode`);

    // Gender filter
    if (userFilter.gender) {
        query.gender = userFilter.gender;
    }

    // Lifestyle filters
    if (userFilter.exercise) query.exercise = userFilter.exercise;
    if (userFilter.drinking) query.drinking = userFilter.drinking;
    if (userFilter.smoking) query.smoking = userFilter.smoking;
    if (userFilter.lookingFor) query.lookingFor = userFilter.lookingFor;
    if (userFilter.kids) query.kids = userFilter.kids;
    if (userFilter.zodiac) query.zodiac = userFilter.zodiac;
    if (userFilter.religion) query.religion = userFilter.religion;

    // Text-based filters
    if (userFilter.hometown) {
        query.hometown = { $regex: userFilter.hometown, $options: 'i' };
    }
    if (userFilter.job) {
        query.job = { $regex: userFilter.job, $options: 'i' };
    }
    if (userFilter.education) {
        query.education = { $regex: userFilter.education, $options: 'i' };
    }

    // Height and weight ranges
    if (userFilter.heightRange) {
        query.height = {
            $gte: userFilter.heightRange.min,
            $lte: userFilter.heightRange.max
        };
    }
    if (userFilter.weightRange) {
        query.weight = {
            $gte: userFilter.weightRange.min,
            $lte: userFilter.weightRange.max
        };
    }

    // Interests filter (at least one matching interest)
    if (userFilter.interests && userFilter.interests.length > 0) {
        query.interests = { $in: userFilter.interests };
    }

    // Landmark features filter
    if (userFilter.landmarkFeatures) {
        const landmarkQuery: any = {};

        if (userFilter.landmarkFeatures.faceShape) {
            landmarkQuery['avgLandmarkFeatures.faceShape'] = userFilter.landmarkFeatures.faceShape;
        }
        if (userFilter.landmarkFeatures.noseLengthType) {
            landmarkQuery['avgLandmarkFeatures.noseLengthType'] = userFilter.landmarkFeatures.noseLengthType;
        }
        if (userFilter.landmarkFeatures.eyeColor) {
            landmarkQuery['avgLandmarkFeatures.eyeColor'] = userFilter.landmarkFeatures.eyeColor;
        }
        if (userFilter.landmarkFeatures.mouthWidthType) {
            landmarkQuery['avgLandmarkFeatures.mouthWidthType'] = userFilter.landmarkFeatures.mouthWidthType;
        }
        if (userFilter.landmarkFeatures.eyebrowDistance) {
            landmarkQuery['avgLandmarkFeatures.eyebrowDistance'] = userFilter.landmarkFeatures.eyebrowDistance;
        }
        if (userFilter.landmarkFeatures.lipFullness) {
            landmarkQuery['avgLandmarkFeatures.lipFullness'] = userFilter.landmarkFeatures.lipFullness;
        }
        if (userFilter.landmarkFeatures.eyeOpenness) {
            landmarkQuery['avgLandmarkFeatures.eyeOpenness'] = userFilter.landmarkFeatures.eyeOpenness;
        }
        if (userFilter.landmarkFeatures.foreheadHeight) {
            landmarkQuery['avgLandmarkFeatures.foreheadHeight'] = userFilter.landmarkFeatures.foreheadHeight;
        }

        Object.assign(query, landmarkQuery);
    }

    let users;

    // Location-based filtering
    if (currentUserLocation && (userFilter.nearbyOnly || userFilter.distanceRange)) {
    // Location-based filtering
    if (currentUserLocation && (userFilter.nearbyOnly || userFilter.distanceRange)) {
        const maxDistance = userFilter.distanceRange ? userFilter.distanceRange.max * 1000 : 50000; // Convert km to meters

        // Use $geoWithin for better aggregation compatibility (no sorting needed here)
        const radiusInRadians = (maxDistance / 1000) / 6371; // Convert to radians
        query.location = {
            $geoWithin: {
                $centerSphere: [
                    [currentUserLocation.longitude, currentUserLocation.latitude],
                    radiusInRadians
                ]
            }
        };
    }
    }

    users = await User.find(query).select('-__v');

    console.log(`[getFilteredUsersService] Found ${users.length} filtered users for user ${userId} in ${mode} mode`);
    return users;
}

// NEW: Get user filters for all modes
export async function getAllUserFiltersService(userId: string) {
    try {
        console.log(`[getAllUserFiltersService] Getting filters for user ${userId} across all modes`);
        
        const allModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
        const filtersByMode: any = {};

        for (const mode of allModes) {
            try {
                filtersByMode[mode] = await getUserFilterService(userId, mode as any);
            } catch (error) {
                console.log(`[getAllUserFiltersService] No filter found for ${mode} mode`);
                filtersByMode[mode] = null;
            }
        }

        return {
            filtersByMode,
            totalFilters: Object.values(filtersByMode).filter(f => f !== null).length
        };
    } catch (error) {
        console.error('Error getting all user filters:', error);
        throw error;
    }
}

// NEW: Create default filters for all enabled modes
export async function createDefaultFiltersForAllModesService(userId: string) {
    try {
        console.log(`[createDefaultFiltersForAllModesService] Creating default filters for user ${userId}`);
        
        // Get user's enabled modes - use the imported UserModes instead of require
        let userModes = await UserModes.findOne({ userId: new mongoose.Types.ObjectId(userId) });
        
        if (!userModes) {
            console.log(`[createDefaultFiltersForAllModesService] No modes found for user ${userId}, creating default modes`);
            // Create default UserModes record
            userModes = new UserModes({
                userId: new mongoose.Types.ObjectId(userId),
                modes: {
                    swipeSizzle: true,  // Default mode is always enabled
                    ninja: false,
                    backdoor: false,
                    roam: false
                },
                currentActiveMode: 'swipeSizzle',
                setupCompleted: {
                    swipeSizzle: true,
                    ninja: false,
                    backdoor: false,
                    roam: false
                }
            });
            await userModes.save();
            console.log(`[createDefaultFiltersForAllModesService] Created default modes for user ${userId}`);
        }

        const defaultFilterData = {
            distanceRange: { min: 1, max: 100 },
            interests: [],
            nearbyOnly: false,
            landmarkFeatures: {}
        };

        const created = [];
        const skipped = [];

        // Create filters for enabled modes
        const modes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
        for (const mode of modes) {
            if (userModes.modes[mode]) {
                try {
                    // Check if filter already exists
                    const existingFilter = await Filter.findOne({
                        userId: new mongoose.Types.ObjectId(userId),
                        mode: mode
                    });

                    if (!existingFilter) {
                        await createOrUpdateFilterService(userId, defaultFilterData, mode as any);
                        created.push(mode);
                        console.log(`[createDefaultFiltersForAllModesService] Created default filter for ${mode} mode`);
                    } else {
                        skipped.push(mode);
                        console.log(`[createDefaultFiltersForAllModesService] Filter already exists for ${mode} mode`);
                    }
                } catch (error) {
                    console.error(`[createDefaultFiltersForAllModesService] Error creating filter for ${mode}:`, error);
                    skipped.push(mode);
                }
            }
        }

        return { created, skipped };
    } catch (error) {
        console.error('Error creating default filters for all modes:', error);
        throw error;
    }
}