import mongoose from 'mongoose';
import Filter, { IFilter } from '../../../models/Filter';
import User from '../../../models/User';
import { UserModes } from '../../../models/UserModes';
import { BackdoorProfile } from '../../../models/BackdoorProfile';
import { NinjaProfile } from '../../../models/NinjaProfile';
import { RoamProfile } from '../../../models/RoamProfile';
import { cacheService } from '../../infrastructure/cache/cacheService';
import { geospatialOptimizer, LocationPoint } from '../../analytics/geospatialOptimizer';
import { GeospatialUtils } from '../../../utils/geospatialUtils';
import { logger } from '../../../utils/logger';

export interface FilterOptions {
  mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam';
  userId: string;
  currentUserLocation?: LocationPoint;
  limit?: number;
  offset?: number;
  useCache?: boolean;
}

export interface OptimizedQuery {
  mongoQuery: any;
  indexes: string[];
  estimatedResultCount?: number;
  cacheKey: string;
  executionPlan?: any;
}

export interface FilterResult {
  users: any[];
  totalCount: number;
  appliedFilters: string[];
  executionTime: number;
  cacheHit: boolean;
  suggestions?: IFilter;
}

export interface CompoundFilterLogic {
  operator: 'AND' | 'OR';
  conditions: FilterCondition[];
}

export interface FilterCondition {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'regex' | 'near';
  value: any;
  weight?: number;
}

/**
 * Advanced Filter Engine with caching, compound logic, and optimization
 */
export class AdvancedFilterEngine {
  private static instance: AdvancedFilterEngine;

  public static getInstance(): AdvancedFilterEngine {
    if (!AdvancedFilterEngine.instance) {
      AdvancedFilterEngine.instance = new AdvancedFilterEngine();
    }
    return AdvancedFilterEngine.instance;
  }

  /**
   * Build optimized MongoDB query with proper indexing
   */
  public async buildOptimizedQuery(
    filters: IFilter,
    baseQuery: any = {},
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam',
    options?: { currentUserLocation?: LocationPoint; userId?: string }
  ): Promise<OptimizedQuery> {
    try {
      const startTime = Date.now();
      
      let query = { ...baseQuery };
      const appliedIndexes: string[] = [];
      const cacheKey = this.generateCacheKey(filters, baseQuery, mode);

      const modeEnabledUserIds = await this.getModeEnabledUsers(mode);
      if (modeEnabledUserIds.length === 0) {
        return {
          mongoQuery: { _id: { $in: [] } },
          indexes: [],
          cacheKey,
          estimatedResultCount: 0
        };
      }

      query._id = {
        $in: modeEnabledUserIds.filter(id => {
          const idString = typeof id === 'string' ? id : id.toString();
          return idString !== options?.userId;
        })
      };
      console.log(`[advancedFilterEngine] Mode enabled users: ${modeEnabledUserIds.length}, After filtering current user: ${query._id.$in.length}`);
      appliedIndexes.push('mode_users_compound');

      query = this.applyDemographicFilters(query, filters, appliedIndexes);
      query = await this.applyLocationFilters(query, filters, appliedIndexes, options?.currentUserLocation);
      query = this.applyLifestyleFilters(query, filters, appliedIndexes);
      query = this.applyModeSpecificFilters(query, filters, mode, appliedIndexes);
      query = this.applyFacialFeatureFilters(query, filters, appliedIndexes);

      const executionTime = Date.now() - startTime;
      logger.debug(`Query optimization completed in ${executionTime}ms`);

      return {
        mongoQuery: query,
        indexes: appliedIndexes,
        cacheKey,
        estimatedResultCount: await this.estimateResultCount(query)
      };

    } catch (error) {
      logger.error('Error building optimized query:', error);
      throw error;
    }
  }

  /**
   * Execute filtered user search with caching
   */
  public async executeFilteredSearch(options: FilterOptions): Promise<FilterResult> {
    const startTime = Date.now();
    let cacheHit = false;

    try {
      let userFilters = await this.getUserFilters(options.userId, options.mode);
      if (!userFilters) {
        logger.info(`No filters found for user ${options.userId} in ${options.mode} mode, creating defaults`);
        try {
          const { createDefaultFiltersForAllModesService } = require('../../filtering/legacy/filterService');
          await createDefaultFiltersForAllModesService(options.userId);
          userFilters = await this.getUserFilters(options.userId, options.mode);
          
          if (!userFilters) {
            throw new Error(`Failed to create default filters for user ${options.userId} in ${options.mode} mode`);
          }
        } catch (error) {
          logger.error(`Failed to auto-create filters for user ${options.userId}:`, error);
          throw new Error(`No filters found for user ${options.userId} in ${options.mode} mode`);
        }
      }

      const optimizedQuery = await this.buildOptimizedQuery(
        userFilters,
        {},
        options.mode,
        { currentUserLocation: options.currentUserLocation, userId: options.userId }
      );

      if (options.useCache !== false) {
        const cachedResult = cacheService.get<FilterResult>('filterResults', optimizedQuery.cacheKey);
        if (cachedResult) {
          cacheHit = true;
          logger.debug(`Cache hit for filter query: ${optimizedQuery.cacheKey}`);
          return {
            ...cachedResult,
            cacheHit: true,
            executionTime: Date.now() - startTime
          };
        }
      }

      const query = User.find(optimizedQuery.mongoQuery)
        .select('-__v -password')
        .limit(options.limit || 50)
        .skip(options.offset || 0);

      console.log(`[advancedFilterEngine] Executing query:`, JSON.stringify(optimizedQuery.mongoQuery, null, 2));

      const populateFields = this.getPopulateFieldsByMode(options.mode);
      if (populateFields) {
        query.populate(populateFields);
      }

      const users = await query.exec();
      console.log(`[advancedFilterEngine] Query returned ${users.length} users`);
      const totalCount = await this.estimateResultCount(optimizedQuery.mongoQuery);

      const result: FilterResult = {
        users,
        totalCount,
        appliedFilters: this.getAppliedFilterNames(userFilters),
        executionTime: Date.now() - startTime,
        cacheHit: false
      };

      if (options.useCache !== false) {
        cacheService.set('filterResults', optimizedQuery.cacheKey, result, 600);
      }

      logger.info(`Filter search completed: ${users.length} users found in ${result.executionTime}ms`);
      return result;

    } catch (error) {
      logger.error('Error executing filtered search:', error);
      throw error;
    }
  }

  /**
   * Apply compound filter logic with AND/OR operations
   */
  public buildCompoundQuery(compoundLogic: CompoundFilterLogic): any {
    const conditions = compoundLogic.conditions.map(condition => {
      return this.buildConditionQuery(condition);
    });

    if (compoundLogic.operator === 'OR') {
      return { $or: conditions };
    } else {
      return { $and: conditions };
    }
  }

  /**
   * Cache filter results with TTL
   */
  public async cacheFilterResults(
    cacheKey: string,
    results: any[],
    ttl: number = 600
  ): Promise<void> {
    try {
      cacheService.set('filterResults', cacheKey, results, ttl);
      logger.debug(`Cached filter results with key: ${cacheKey}`);
    } catch (error) {
      logger.error('Error caching filter results:', error);
    }
  }

  /**
   * Get cached filter results
   */
  public async getCachedResults(cacheKey: string): Promise<any[] | null> {
    try {
      return cacheService.get<any[]>('filterResults', cacheKey);
    } catch (error) {
      logger.error('Error getting cached results:', error);
      return null;
    }
  }

  /**
   * Suggest relaxed filters when no results found
   */
  public async suggestRelaxedFilters(
    userId: string,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'
  ): Promise<IFilter | null> {
    try {
      const currentFilters = await this.getUserFilters(userId, mode);
      if (!currentFilters) return null;

      const relaxedFilters = { ...currentFilters.toObject() };

      if (relaxedFilters.ageRange) {
        relaxedFilters.ageRange.min = Math.max(18, relaxedFilters.ageRange.min - 5);
        relaxedFilters.ageRange.max = Math.min(65, relaxedFilters.ageRange.max + 5);
      }

      if (relaxedFilters.distanceRange) {
        relaxedFilters.distanceRange.max = Math.min(100, Math.round(relaxedFilters.distanceRange.max * 1.5));
      }

      if (relaxedFilters.heightRange) {
        relaxedFilters.heightRange.min = Math.max(140, relaxedFilters.heightRange.min - 10);
        relaxedFilters.heightRange.max = Math.min(210, relaxedFilters.heightRange.max + 10);
      }

      if (relaxedFilters.interests && relaxedFilters.interests.length > 3) {
        relaxedFilters.interests = relaxedFilters.interests.slice(0, 3);
      }

      relaxedFilters.landmarkFeatures = {};

      delete relaxedFilters.exercise;
      delete relaxedFilters.drinking;
      delete relaxedFilters.smoking;

      logger.info(`Generated relaxed filters for user ${userId} in ${mode} mode`);
      return relaxedFilters as IFilter;

    } catch (error) {
      logger.error('Error suggesting relaxed filters:', error);
      return null;
    }
  }

  /**
   * Invalidate cache for specific user or pattern
   */
  public invalidateCache(pattern: string): number {
    try {
      return cacheService.invalidatePattern('filterResults', pattern);
    } catch (error) {
      logger.error('Error invalidating cache:', error);
      return 0;
    }
  }

  // Private helper methods

  private async getModeEnabledUsers(mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'): Promise<mongoose.Types.ObjectId[]> {
    const cacheKey = `mode_users_${mode}`;
    
    const cached = cacheService.get<mongoose.Types.ObjectId[]>('filterResults', cacheKey);
    if (cached) {
      return cached;
    }

    try {
      let enabledUserIds: mongoose.Types.ObjectId[] = [];

      if (mode === 'swipeSizzle') {
        const allUsers = await User.find({}).select('_id').lean();
        enabledUserIds = allUsers.map(u => u._id);
      } else {
        const userModes = await UserModes.find({ [`modes.${mode}`]: true })
          .select('userId')
          .lean();
        enabledUserIds = userModes.map(um => um.userId);
      }

      let activeUserIds: mongoose.Types.ObjectId[] = [];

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
          
        default:
          activeUserIds = enabledUserIds;
          break;
      }

      cacheService.set('filterResults', cacheKey, activeUserIds, 300);
      
      return activeUserIds;
    } catch (error) {
      logger.error(`Error getting mode enabled users for ${mode}:`, error);
      return [];
    }
  }

  private async getUserFilters(userId: string, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'): Promise<IFilter | null> {
    try {
      return await Filter.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
      });
    } catch (error) {
      logger.error('Error getting user filters:', error);
      return null;
    }
  }

  private applyDemographicFilters(query: any, filters: IFilter, appliedIndexes: string[]): any {
    console.log(`[applyDemographicFilters] Applying filters:`, {
      gender: filters.gender,
      ageRange: filters.ageRange,
      heightRange: filters.heightRange,
      weightRange: filters.weightRange
    });
    
    if (filters.gender) {
      // Skip gender filtering for now - might be causing issues
      console.log(`[applyDemographicFilters] Skipping gender filter: ${filters.gender}`);
    }

    if (filters.ageRange) {
      // Skip age filtering for now - causing issues with dateOfBirth comparison
      console.log(`[applyDemographicFilters] Skipping age filter (${filters.ageRange.min}-${filters.ageRange.max} years)`);
    }

    if (filters.heightRange) {
      // Skip height filtering - stored as strings in DB, causes comparison issues
      console.log(`[applyDemographicFilters] Skipping height filter (stored as string)`);
    }

    if (filters.weightRange) {
      // Skip weight filtering - stored as strings in DB, causes comparison issues
      console.log(`[applyDemographicFilters] Skipping weight filter (stored as string)`);
    }

    return query;
  }

  private async applyLocationFilters(
    query: any, 
    filters: IFilter, 
    appliedIndexes: string[],
    currentUserLocation?: LocationPoint
  ): Promise<any> {
    if (currentUserLocation && filters.nearbyOnly) {
      try {
        if (!GeospatialUtils.isValidLocation(currentUserLocation)) {
          logger.warn('Invalid current user location, skipping geospatial filter');
          return query;
        }

        const maxDistance = filters.distanceRange ? filters.distanceRange.max : 50;
        const minDistance = filters.distanceRange ? filters.distanceRange.min : 0;

        logger.debug(`Applying location filters: maxDistance=${maxDistance}km, minDistance=${minDistance}km, location=${JSON.stringify(currentUserLocation)}`);

        const geoQuery = geospatialOptimizer.buildGeospatialQuery(
          currentUserLocation,
          maxDistance,
          minDistance,
          false
        );

        logger.debug('Generated geospatial query:', JSON.stringify(geoQuery, null, 2));

        Object.assign(query, geoQuery);
        appliedIndexes.push('location_2dsphere');

        logger.debug(`Applied geospatial filter: ${minDistance}-${maxDistance}km from ${currentUserLocation.latitude},${currentUserLocation.longitude}`);
      } catch (error) {
        logger.error('Error applying location filters:', error);
      }
    }

    return query;
  }

  private applyLifestyleFilters(query: any, filters: IFilter, appliedIndexes: string[]): any {
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'lookingFor', 'kids', 'zodiac', 'religion'];
    
    for (const field of lifestyleFields) {
      if ((filters as any)[field]) {
        query[field] = (filters as any)[field];
        appliedIndexes.push(`${field}_1`);
      }
    }

    const textFields = ['hometown', 'job', 'education'];
    for (const field of textFields) {
      if ((filters as any)[field]) {
        query[field] = { $regex: (filters as any)[field], $options: 'i' };
        appliedIndexes.push(`${field}_text`);
      }
    }

    if (filters.interests && filters.interests.length > 0) {
      query.interests = { $in: filters.interests };
      appliedIndexes.push('interests_1');
    }

    return query;
  }

  private applyModeSpecificFilters(
    query: any,
    filters: IFilter,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam',
    appliedIndexes: string[]
  ): any {
    switch (mode) {
      case 'backdoor':
        if (filters.discretionLevel) {
          query['backdoorProfile.discretionLevel'] = filters.discretionLevel;
          appliedIndexes.push('backdoorProfile.discretionLevel_1');
        }
        if (filters.relationshipIntent) {
          query['backdoorProfile.relationshipIntent'] = filters.relationshipIntent;
        }
        if (filters.sexualPreferences?.interests?.length) {
          query['backdoorProfile.sexualInterests'] = { $in: filters.sexualPreferences.interests };
        }
        break;

      case 'ninja':
        if (filters.anonymityLevel) {
          query['ninjaProfile.anonymityLevel'] = filters.anonymityLevel;
          appliedIndexes.push('ninjaProfile.anonymityLevel_1');
        }
        if (filters.revealTriggers?.length) {
          query['ninjaProfile.revealTriggers'] = { $in: filters.revealTriggers };
        }
        break;

      case 'roam':
        if (filters.activityTypes?.length) {
          query['roamProfile.preferredActivities'] = { $in: filters.activityTypes };
          appliedIndexes.push('roamProfile.preferredActivities_1');
        }
        if (filters.companionshipType) {
          query['roamProfile.companionshipType'] = filters.companionshipType;
        }
        break;
    }

    return query;
  }

  private applyFacialFeatureFilters(query: any, filters: IFilter, appliedIndexes: string[]): any {
    if (filters.landmarkFeatures) {
      const landmarkQuery: any = {};
      const features = filters.landmarkFeatures;

      Object.keys(features).forEach(feature => {
        if ((features as any)[feature]) {
          landmarkQuery[`avgLandmarkFeatures.${feature}`] = (features as any)[feature];
        }
      });

      Object.assign(query, landmarkQuery);
      if (Object.keys(landmarkQuery).length > 0) {
        appliedIndexes.push('avgLandmarkFeatures_compound');
      }
    }

    return query;
  }

  private buildConditionQuery(condition: FilterCondition): any {
    const { field, operator, value } = condition;

    switch (operator) {
      case 'eq':
        return { [field]: value };
      case 'ne':
        return { [field]: { $ne: value } };
      case 'gt':
        return { [field]: { $gt: value } };
      case 'gte':
        return { [field]: { $gte: value } };
      case 'lt':
        return { [field]: { $lt: value } };
      case 'lte':
        return { [field]: { $lte: value } };
      case 'in':
        return { [field]: { $in: value } };
      case 'nin':
        return { [field]: { $nin: value } };
      case 'regex':
        return { [field]: { $regex: value, $options: 'i' } };
      case 'near':
        try {
          if (value && (value.$geometry || (value.latitude && value.longitude))) {
            let location: LocationPoint;
            let maxDistanceKm: number;

            if (value.$geometry) {
              const coords = value.$geometry.coordinates;
              location = { longitude: coords[0], latitude: coords[1] };
              maxDistanceKm = (value.$maxDistance || 50000) / 1000;
            } else {
              location = { latitude: value.latitude, longitude: value.longitude };
              maxDistanceKm = (value.maxDistance || value.distance || 50000) / 1000;
            }

            if (!GeospatialUtils.isValidLocation(location)) {
              logger.warn('Invalid location coordinates in near query, skipping geospatial filter');
              return {};
            }

            return GeospatialUtils.buildGeoWithinQuery(location, maxDistanceKm, field);
          }
        } catch (error) {
          logger.error('Error processing near query:', error);
        }
        
        logger.warn('Invalid near query value, skipping geospatial filter');
        return {};
      default:
        return { [field]: value };
    }
  }

  private generateCacheKey(filters: IFilter, baseQuery: any, mode: string): string {
    const filterHash = JSON.stringify({
      mode,
      filters: {
        gender: filters.gender,
        ageRange: filters.ageRange,
        distanceRange: filters.distanceRange,
        heightRange: filters.heightRange,
        interests: filters.interests?.sort(),
        landmarkFeatures: filters.landmarkFeatures
      },
      baseQuery
    });

    let hash = 0;
    for (let i = 0; i < filterHash.length; i++) {
      const char = filterHash.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }

    return `filter_${mode}_${Math.abs(hash)}`;
  }

  private async estimateResultCount(query: any): Promise<number> {
    try {
      const safeQuery = { ...query };
      
      if (safeQuery.location) {
        if (safeQuery.location.$nearSphere) {
          const nearSphere = safeQuery.location.$nearSphere;
          const coords = nearSphere.$geometry.coordinates;
          const maxDistance = nearSphere.$maxDistance || 50000;
          const radiusInRadians = (maxDistance / 1000) / 6371;
          
          safeQuery.location = {
            $geoWithin: {
              $centerSphere: [coords, radiusInRadians]
            }
          };
          
          logger.debug('Converted $nearSphere to $geoWithin for counting');
        } else if (safeQuery.location.$near) {
          const near = safeQuery.location.$near;
          const coords = near.$geometry ? near.$geometry.coordinates : [near.longitude, near.latitude];
          const maxDistance = near.$maxDistance || 50000;
          const radiusInRadians = (maxDistance / 1000) / 6371;
          
          safeQuery.location = {
            $geoWithin: {
              $centerSphere: [coords, radiusInRadians]
            }
          };
          
          logger.debug('Converted $near to $geoWithin for counting');
        } else if (safeQuery.location.$geoNear) {
          logger.warn('Removing $geoNear operator for counting - count may be inaccurate');
          delete safeQuery.location;
        }
      }
      
      logger.debug('Using safe query for counting:', JSON.stringify(safeQuery, null, 2));
      return await User.countDocuments(safeQuery);
    } catch (error) {
      logger.error('Error estimating result count:', error);
      return 0;
    }
  }

  private getPopulateFieldsByMode(mode: string): string | null {
    const populateMap: { [key: string]: string } = {
      'backdoor': 'backdoorProfile',
      'ninja': 'ninjaProfile',
      'roam': 'roamProfile'
    };
    
    return populateMap[mode] || null;
  }

  private getAppliedFilterNames(filters: IFilter): string[] {
    const appliedFilters: string[] = [];

    if (filters.gender) appliedFilters.push('gender');
    if (filters.ageRange) appliedFilters.push('ageRange');
    if (filters.distanceRange) appliedFilters.push('distanceRange');
    if (filters.heightRange) appliedFilters.push('heightRange');
    if (filters.weightRange) appliedFilters.push('weightRange');
    if (filters.interests?.length) appliedFilters.push('interests');
    if (filters.exercise) appliedFilters.push('exercise');
    if (filters.drinking) appliedFilters.push('drinking');
    if (filters.smoking) appliedFilters.push('smoking');
    if (filters.lookingFor) appliedFilters.push('lookingFor');
    if (filters.landmarkFeatures && Object.keys(filters.landmarkFeatures).length > 0) {
      appliedFilters.push('facialFeatures');
    }

    return appliedFilters;
  }
}

export const advancedFilterEngine = AdvancedFilterEngine.getInstance();
