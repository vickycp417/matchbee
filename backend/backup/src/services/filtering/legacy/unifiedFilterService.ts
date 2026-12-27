/**
 * Unified Filter Service - Mode-Aware Filtering System
 * 
 * Handles filtering for all dating modes:
 * - SwipeSizzle: Traditional dating filters
 * - Ninja: Anonymous preference filters
 * - Backdoor: Adult dating filters with discretion
 * - Roam: Activity-based companion filters
 */

import Filter from '../../../models/Filter';
import User from '../../../models/User';
import mongoose from 'mongoose';

export class UnifiedFilterService {
  
  // Get user's filters for a specific mode
  static async getUserFilters(userId: string, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam') {
    try {
      const filter = await Filter.findOne({ 
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
      });

      // Return default filters if none exist
      if (!filter) {
        return this.getDefaultFilters(mode);
      }

      return filter;
    } catch (error) {
      console.error('Error getting user filters:', error);
      throw error;
    }
  }

  // Update user's filters for a specific mode
  static async updateUserFilters(
    userId: string, 
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam',
    filterData: any
  ) {
    try {
      const filter = await Filter.findOneAndUpdate(
        { 
          userId: new mongoose.Types.ObjectId(userId),
          mode: mode
        },
        {
          ...filterData,
          mode: mode
        },
        { 
          new: true, 
          upsert: true 
        }
      );

      return filter;
    } catch (error) {
      console.error('Error updating user filters:', error);
      throw error;
    }
  }

  // Apply mode-aware filters to user query
  static async applyFiltersToQuery(
    userId: string,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam',
    baseQuery: any = {}
  ) {
    try {
      const userFilters = await this.getUserFilters(userId, mode);
      let query = { ...baseQuery };

      // Apply common filters (all modes)
      if ((userFilters as any).gender) {
        query.gender = (userFilters as any).gender;
      }

      if ((userFilters as any).ageRange) {
        const currentYear = new Date().getFullYear();
        const minBirthYear = currentYear - (userFilters as any).ageRange.max;
        const maxBirthYear = currentYear - (userFilters as any).ageRange.min;
        
        query.dateOfBirth = {
          $gte: new Date(minBirthYear, 0, 1),
          $lte: new Date(maxBirthYear, 11, 31)
        };
      }

      if ((userFilters as any).heightRange) {
        query.height = {
          $gte: (userFilters as any).heightRange.min,
          $lte: (userFilters as any).heightRange.max
        };
      }

      if ((userFilters as any).interests?.length > 0) {
        query.interests = { $in: (userFilters as any).interests };
      }

      // Apply mode-specific filters
      switch (mode) {
        case 'backdoor':
          query = this.applyBackdoorFilters(query, userFilters);
          break;
          
        case 'ninja':
          query = this.applyNinjaFilters(query, userFilters);
          break;
          
        case 'roam':
          query = this.applyRoamFilters(query, userFilters);
          break;
          
        default: // swipeSizzle
          query = this.applySwipeSizzleFilters(query, userFilters);
          break;
      }

      return query;
    } catch (error) {
      console.error('Error applying filters to query:', error);
      throw error;
    }
  }

  // Mode-specific filter applications
  private static applySwipeSizzleFilters(query: any, filters: any) {
    // Traditional dating filters
    if (filters.lookingFor) {
      query.lookingFor = filters.lookingFor;
    }

    if (filters.education) {
      query.education = filters.education;
    }

    if (filters.job) {
      query.job = new RegExp(filters.job, 'i');
    }

    return query;
  }

  private static applyBackdoorFilters(query: any, filters: any) {
    // Adult dating specific filters
    if (filters.discretionLevel) {
      // Find users with matching or compatible discretion levels
      const compatibleLevels = this.getCompatibleDiscretionLevels(filters.discretionLevel);
      query['backdoorProfile.discretionLevel'] = { $in: compatibleLevels };
    }

    if (filters.relationshipIntent) {
      query['backdoorProfile.relationshipIntent'] = filters.relationshipIntent;
    }

    if (filters.sexualPreferences?.interests?.length > 0) {
      query['backdoorProfile.sexualInterests'] = { 
        $in: filters.sexualPreferences.interests 
      };
    }

    return query;
  }

  private static applyNinjaFilters(query: any, filters: any) {
    // Anonymous dating filters
    if (filters.anonymityLevel) {
      query['ninjaProfile.anonymityLevel'] = filters.anonymityLevel;
    }

    if (filters.revealTriggers?.length > 0) {
      query['ninjaProfile.revealTriggers'] = { 
        $in: filters.revealTriggers 
      };
    }

    return query;
  }

  private static applyRoamFilters(query: any, filters: any) {
    // Activity-based companion filters
    if (filters.activityTypes?.length > 0) {
      query['roamProfile.preferredActivities'] = { 
        $in: filters.activityTypes 
      };
    }

    if (filters.companionshipType) {
      query['roamProfile.companionshipType'] = filters.companionshipType;
    }

    if (filters.availabilitySchedule?.length > 0) {
      query['roamProfile.availability'] = { 
        $in: filters.availabilitySchedule 
      };
    }

    return query;
  }

  // Get all filters for a user across all modes
  static async getAllUserFilters(userId: string) {
    try {
      const allModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
      const filtersByMode: any = {};

      for (const mode of allModes) {
        filtersByMode[mode] = await this.getUserFilters(userId, mode as any);
      }

      return filtersByMode;
    } catch (error) {
      console.error('Error getting all user filters:', error);
      throw error;
    }
  }

  // Helper functions
  private static getCompatibleDiscretionLevels(level: string): string[] {
    const levels = {
      'low': ['low', 'medium'],
      'medium': ['low', 'medium', 'high'],
      'high': ['medium', 'high', 'ultra'],
      'ultra': ['high', 'ultra']
    };
    return levels[level as keyof typeof levels] || ['medium'];
  }

  private static getDefaultFilters(mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam') {
    const commonDefaults = {
      ageRange: { min: 18, max: 35 },
      distanceRange: { min: 0, max: 50 },
      heightRange: { min: 150, max: 200 },
      interests: [],
      nearbyOnly: false,
      landmarkFeatures: {}
    };

    const modeDefaults = {
      swipeSizzle: {
        ...commonDefaults,
        lookingFor: 'Long-term relationship'
      },
      
      backdoor: {
        ...commonDefaults,
        discretionLevel: 'medium',
        relationshipIntent: 'casual',
        sexualPreferences: {
          experience: '',
          interests: [],
          boundaries: []
        }
      },
      
      ninja: {
        ...commonDefaults,
        anonymityLevel: 'partial',
        revealTriggers: []
      },
      
      roam: {
        ...commonDefaults,
        activityTypes: [],
        companionshipType: 'both',
        availabilitySchedule: []
      }
    };

    return modeDefaults[mode];
  }

  // Advanced filtering with compatibility scoring
  static async getCompatibleProfiles(
    userId: string,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam',
    limit = 20
  ) {
    try {
      const currentUser = await User.findById(userId);
      if (!currentUser) {
        throw new Error('User not found');
      }

      // Get filtered base query
      const baseQuery = await this.applyFiltersToQuery(userId, mode, {
        _id: { $ne: new mongoose.Types.ObjectId(userId) }
      });

      // Execute query with population based on mode
      const populateFields = this.getPopulateFieldsByMode(mode);
      const users = await User.find(baseQuery)
        .populate(populateFields)
        .limit(limit);

      // Calculate compatibility scores
      const compatibleUsers = users.map(user => ({
        user,
        compatibilityScore: this.calculateCompatibilityScore(currentUser, user, mode),
        mode
      }));

      // Sort by compatibility score
      return compatibleUsers.sort((a, b) => b.compatibilityScore - a.compatibilityScore);

    } catch (error) {
      console.error('Error getting compatible profiles:', error);
      throw error;
    }
  }

  private static getPopulateFieldsByMode(mode: string): string {
    const populateMap = {
      'swipeSizzle': '',
      'backdoor': 'backdoorProfile',
      'ninja': 'ninjaProfile',
      'roam': 'roamProfile'
    };
    
    return populateMap[mode as keyof typeof populateMap] || '';
  }

  private static calculateCompatibilityScore(user1: any, user2: any, mode: string): number {
    let score = 0;

    // Base compatibility (interests, age, location)
    if (user1.interests?.length && user2.interests?.length) {
      const commonInterests = user1.interests.filter((interest: string) => 
        user2.interests.includes(interest)
      );
      score += (commonInterests.length / user1.interests.length) * 30;
    }

    // Age compatibility
    const ageDiff = Math.abs(user1.age - user2.age);
    score += Math.max(0, 20 - ageDiff);

    // Mode-specific compatibility
    switch (mode) {
      case 'backdoor':
        if (user1.backdoorProfile && user2.backdoorProfile) {
          score += this.calculateBackdoorCompatibility(user1.backdoorProfile, user2.backdoorProfile);
        }
        break;
        
      case 'ninja':
        if (user1.ninjaProfile && user2.ninjaProfile) {
          score += this.calculateNinjaCompatibility(user1.ninjaProfile, user2.ninjaProfile);
        }
        break;
        
      case 'roam':
        if (user1.roamProfile && user2.roamProfile) {
          score += this.calculateRoamCompatibility(user1.roamProfile, user2.roamProfile);
        }
        break;
    }

    return Math.min(100, Math.max(0, score));
  }

  private static calculateBackdoorCompatibility(profile1: any, profile2: any): number {
    let score = 0;
    
    // Sexual compatibility
    if (profile1.sexualInterests?.length && profile2.sexualInterests?.length) {
      const commonInterests = profile1.sexualInterests.filter((interest: string) => 
        profile2.sexualInterests.includes(interest)
      );
      score += (commonInterests.length / profile1.sexualInterests.length) * 25;
    }

    // Discretion level compatibility
    const discretionCompatibility = this.getDiscretionCompatibility(
      profile1.discretionLevel, 
      profile2.discretionLevel
    );
    score += discretionCompatibility * 25;

    return score;
  }

  private static calculateNinjaCompatibility(profile1: any, profile2: any): number {
    let score = 0;
    
    // Anonymity level compatibility
    if (profile1.anonymityLevel === profile2.anonymityLevel) {
      score += 25;
    }

    // Reveal trigger compatibility
    if (profile1.revealTriggers?.length && profile2.revealTriggers?.length) {
      const commonTriggers = profile1.revealTriggers.filter((trigger: string) => 
        profile2.revealTriggers.includes(trigger)
      );
      score += (commonTriggers.length / profile1.revealTriggers.length) * 25;
    }

    return score;
  }

  private static calculateRoamCompatibility(profile1: any, profile2: any): number {
    let score = 0;
    
    // Activity compatibility
    if (profile1.preferredActivities?.length && profile2.preferredActivities?.length) {
      const commonActivities = profile1.preferredActivities.filter((activity: string) => 
        profile2.preferredActivities.includes(activity)
      );
      score += (commonActivities.length / profile1.preferredActivities.length) * 30;
    }

    // Companionship type compatibility
    if (profile1.companionshipType === profile2.companionshipType || 
        profile1.companionshipType === 'both' || 
        profile2.companionshipType === 'both') {
      score += 20;
    }

    return score;
  }

  private static getDiscretionCompatibility(level1: string, level2: string): number {
    const levelValues = { 'low': 1, 'medium': 2, 'high': 3, 'ultra': 4 };
    const val1 = levelValues[level1 as keyof typeof levelValues] || 2;
    const val2 = levelValues[level2 as keyof typeof levelValues] || 2;
    
    const diff = Math.abs(val1 - val2);
    return Math.max(0, 1 - (diff / 3)); // Closer levels = higher compatibility
  }
}

export default UnifiedFilterService;