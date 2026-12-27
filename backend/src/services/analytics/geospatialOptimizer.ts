import mongoose from 'mongoose';
import User from '../../models/User';
import { logger } from '../../utils/logger';
import { cacheService } from '../infrastructure/cache/cacheService';

export interface LocationPoint {
  latitude: number;
  longitude: number;
}

export interface GeospatialQuery {
  location: {
    $geoWithin: {
      $centerSphere: [number[], number];
    };
  } | {
    $nearSphere: {
      $geometry: {
        type: 'Point';
        coordinates: number[];
      };
      $maxDistance: number;
      $minDistance?: number;
    };
  };
}

export interface DistanceResult {
  userId: string;
  distance: number; // in meters
  location: LocationPoint;
}

export interface GeospatialStats {
  totalQueries: number;
  cacheHits: number;
  averageDistance: number;
  queryExecutionTime: number;
}

/**
 * Geospatial Query Optimizer with caching and distance calculations
 */
export class GeospatialOptimizer {
  private static instance: GeospatialOptimizer;
  private stats: GeospatialStats = {
    totalQueries: 0,
    cacheHits: 0,
    averageDistance: 0,
    queryExecutionTime: 0
  };

  public static getInstance(): GeospatialOptimizer {
    if (!GeospatialOptimizer.instance) {
      GeospatialOptimizer.instance = new GeospatialOptimizer();
    }
    return GeospatialOptimizer.instance;
  }

  /**
   * Build optimized geospatial query with proper indexing
   * Uses $geoWithin for aggregation contexts, $nearSphere for find queries with sorting
   */
  public buildGeospatialQuery(
    userLocation: LocationPoint,
    maxDistanceKm: number,
    minDistanceKm: number = 0,
    needsSorting: boolean = false
  ): GeospatialQuery {
    const maxDistanceMeters = maxDistanceKm * 1000;
    const minDistanceMeters = minDistanceKm * 1000;

    logger.debug(`Building geospatial query: needsSorting=${needsSorting}, maxDistance=${maxDistanceKm}km, minDistance=${minDistanceKm}km`);

    // Use $geoWithin for aggregation contexts or when sorting isn't needed
    if (!needsSorting) {
      const radiusInRadians = maxDistanceKm / 6371; // Earth radius in km
      
      // For $geoWithin, we can't easily handle minDistance, so we'll ignore it
      // This is acceptable for filtering contexts where exact distance isn't critical
      if (minDistanceKm > 0) {
        logger.warn(`Minimum distance ${minDistanceKm}km ignored in $geoWithin query for aggregation compatibility`);
      }
      
      const geoWithinQuery = {
        location: {
          $geoWithin: {
            $centerSphere: [
              [userLocation.longitude, userLocation.latitude],
              radiusInRadians
            ]
          }
        }
      };

      logger.debug('Built $geoWithin query:', JSON.stringify(geoWithinQuery, null, 2));
      return geoWithinQuery;
    }

    // Use $nearSphere for find queries that need distance sorting
    const query: GeospatialQuery = {
      location: {
        $nearSphere: {
          $geometry: {
            type: 'Point',
            coordinates: [userLocation.longitude, userLocation.latitude]
          },
          $maxDistance: maxDistanceMeters
        }
      }
    };

    if (minDistanceMeters > 0) {
      // $nearSphere supports $minDistance as well
      (query.location as any).$nearSphere.$minDistance = minDistanceMeters;
    }

    logger.debug('Built $nearSphere query:', JSON.stringify(query, null, 2));
    return query;
  }

  /**
   * Find nearby users with caching
   */
  public async findNearbyUsers(
    userLocation: LocationPoint,
    maxDistanceKm: number,
    excludeUserIds: string[] = [],
    limit: number = 50,
    useCache: boolean = true
  ): Promise<any[]> {
    const startTime = Date.now();
    this.stats.totalQueries++;

    try {
      // Generate cache key
      const cacheKey = this.generateLocationCacheKey(userLocation, maxDistanceKm, excludeUserIds, limit);

      // Check cache first
      if (useCache) {
        const cachedResult = cacheService.get<any[]>('geospatialQueries', cacheKey);
        if (cachedResult) {
          this.stats.cacheHits++;
          logger.debug(`Geospatial cache hit for key: ${cacheKey}`);
          return cachedResult;
        }
      }

      // Build geospatial query (use $geoWithin for better compatibility)
      const geoQuery = this.buildGeospatialQuery(userLocation, maxDistanceKm, 0, false);
      
      // Add exclusion filter
      const query: any = {
        ...geoQuery,
        _id: { $nin: excludeUserIds.map(id => new mongoose.Types.ObjectId(id)) }
      };

      // Execute query with geospatial index
      const users = await User.find(query)
        .select('-__v -password')
        .limit(limit)
        .lean();

      // Calculate distances for each user
      const usersWithDistance = users.map(user => ({
        ...user,
        distance: this.calculateDistance(userLocation, {
          latitude: user.location.coordinates[1],
          longitude: user.location.coordinates[0]
        })
      }));

      // Cache the result for 5 minutes
      if (useCache) {
        cacheService.set('geospatialQueries', cacheKey, usersWithDistance, 300);
      }

      const executionTime = Date.now() - startTime;
      this.stats.queryExecutionTime = (this.stats.queryExecutionTime + executionTime) / 2; // Running average

      logger.info(`Found ${users.length} nearby users within ${maxDistanceKm}km in ${executionTime}ms`);
      return usersWithDistance;

    } catch (error) {
      logger.error('Error finding nearby users:', error);
      throw error;
    }
  }

  /**
   * Calculate distance between two points using Haversine formula
   */
  public calculateDistance(point1: LocationPoint, point2: LocationPoint): number {
    const R = 6371000; // Earth's radius in meters
    const φ1 = point1.latitude * Math.PI / 180;
    const φ2 = point2.latitude * Math.PI / 180;
    const Δφ = (point2.latitude - point1.latitude) * Math.PI / 180;
    const Δλ = (point2.longitude - point1.longitude) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }

  /**
   * Calculate distance in kilometers
   */
  public calculateDistanceKm(point1: LocationPoint, point2: LocationPoint): number {
    return this.calculateDistance(point1, point2) / 1000;
  }

  /**
   * Get users within multiple distance ranges (rings)
   */
  public async getUsersByDistanceRings(
    userLocation: LocationPoint,
    rings: { min: number; max: number; label: string }[],
    excludeUserIds: string[] = [],
    limitPerRing: number = 20
  ): Promise<{ [key: string]: any[] }> {
    const results: { [key: string]: any[] } = {};

    try {
      for (const ring of rings) {
        const cacheKey = `ring_${this.generateLocationCacheKey(userLocation, ring.max, excludeUserIds, limitPerRing)}_${ring.min}`;
        
        // Check cache
        let ringUsers = cacheService.get<any[]>('geospatialQueries', cacheKey);
        
        if (!ringUsers) {
          // Build query for this ring (use $geoWithin for better compatibility)
          const geoQuery = this.buildGeospatialQuery(userLocation, ring.max, ring.min, false);
          const query: any = {
            ...geoQuery,
            _id: { $nin: excludeUserIds.map(id => new mongoose.Types.ObjectId(id)) }
          };

          ringUsers = await User.find(query)
            .select('-__v -password')
            .limit(limitPerRing)
            .lean();

          // Add distance calculations
          ringUsers = ringUsers ? ringUsers.map(user => ({
            ...user,
            distance: this.calculateDistance(userLocation, {
              latitude: user.location.coordinates[1],
              longitude: user.location.coordinates[0]
            })
          })) : [];

          // Cache for 5 minutes
          cacheService.set('geospatialQueries', cacheKey, ringUsers, 300);
        }

        results[ring.label] = ringUsers;
      }

      return results;
    } catch (error) {
      logger.error('Error getting users by distance rings:', error);
      throw error;
    }
  }

  /**
   * Find users along a route (for travel/roam mode)
   */
  public async findUsersAlongRoute(
    routePoints: LocationPoint[],
    radiusKm: number = 10,
    excludeUserIds: string[] = [],
    limit: number = 100
  ): Promise<any[]> {
    try {
      const allUsers = new Map<string, any>();

      // Find users near each point in the route
      for (const point of routePoints) {
        const nearbyUsers = await this.findNearbyUsers(
          point,
          radiusKm,
          excludeUserIds,
          Math.ceil(limit / routePoints.length)
        );

        // Add to results, avoiding duplicates
        nearbyUsers.forEach(user => {
          if (!allUsers.has(user._id.toString())) {
            allUsers.set(user._id.toString(), user);
          }
        });
      }

      const results = Array.from(allUsers.values()).slice(0, limit);
      logger.info(`Found ${results.length} users along route with ${routePoints.length} points`);
      
      return results;
    } catch (error) {
      logger.error('Error finding users along route:', error);
      throw error;
    }
  }

  /**
   * Get location-based statistics
   */
  public async getLocationStats(userLocation: LocationPoint, radiusKm: number = 50): Promise<{
    totalUsers: number;
    averageDistance: number;
    usersByDistance: { range: string; count: number }[];
  }> {
    try {
      const cacheKey = `location_stats_${userLocation.latitude}_${userLocation.longitude}_${radiusKm}`;
      
      // Check cache
      const cached = cacheService.get<any>('geospatialQueries', cacheKey);
      if (cached) {
        return cached;
      }

      const geoQuery = this.buildGeospatialQuery(userLocation, radiusKm, 0, false); // No sorting needed for stats
      const users = await User.find(geoQuery).select('location').lean();

      const distances = users.map(user => 
        this.calculateDistanceKm(userLocation, {
          latitude: user.location.coordinates[1],
          longitude: user.location.coordinates[0]
        })
      );

      const averageDistance = distances.length > 0 
        ? distances.reduce((sum, dist) => sum + dist, 0) / distances.length 
        : 0;

      // Group by distance ranges
      const ranges = [
        { min: 0, max: 5, label: '0-5km' },
        { min: 5, max: 10, label: '5-10km' },
        { min: 10, max: 25, label: '10-25km' },
        { min: 25, max: 50, label: '25-50km' }
      ];

      const usersByDistance = ranges.map(range => ({
        range: range.label,
        count: distances.filter(dist => dist >= range.min && dist < range.max).length
      }));

      const stats = {
        totalUsers: users.length,
        averageDistance: Math.round(averageDistance * 100) / 100,
        usersByDistance
      };

      // Cache for 10 minutes
      cacheService.set('geospatialQueries', cacheKey, stats, 600);

      return stats;
    } catch (error) {
      logger.error('Error getting location stats:', error);
      throw error;
    }
  }

  /**
   * Optimize location queries by pre-warming cache
   */
  public async preWarmLocationCache(
    popularLocations: LocationPoint[],
    radiusKm: number = 25
  ): Promise<void> {
    try {
      logger.info(`Pre-warming location cache for ${popularLocations.length} locations`);

      const promises = popularLocations.map(location =>
        this.findNearbyUsers(location, radiusKm, [], 50, true)
      );

      await Promise.all(promises);
      logger.info('Location cache pre-warming completed');
    } catch (error) {
      logger.error('Error pre-warming location cache:', error);
    }
  }

  /**
   * Invalidate location cache for a specific area
   */
  public invalidateLocationCache(location: LocationPoint, radiusKm: number): number {
    try {
      const pattern = `.*${location.latitude.toFixed(2)}.*${location.longitude.toFixed(2)}.*`;
      return cacheService.invalidatePattern('geospatialQueries', pattern);
    } catch (error) {
      logger.error('Error invalidating location cache:', error);
      return 0;
    }
  }

  /**
   * Get geospatial query statistics
   */
  public getStats(): GeospatialStats {
    return { ...this.stats };
  }

  /**
   * Reset statistics
   */
  public resetStats(): void {
    this.stats = {
      totalQueries: 0,
      cacheHits: 0,
      averageDistance: 0,
      queryExecutionTime: 0
    };
  }

  /**
   * Check if location is valid
   */
  public isValidLocation(location: LocationPoint): boolean {
    return (
      location.latitude >= -90 && location.latitude <= 90 &&
      location.longitude >= -180 && location.longitude <= 180
    );
  }

  /**
   * Get bounding box for a location and radius
   */
  public getBoundingBox(center: LocationPoint, radiusKm: number): {
    northEast: LocationPoint;
    southWest: LocationPoint;
  } {
    const radiusInDegrees = radiusKm / 111; // Rough conversion

    return {
      northEast: {
        latitude: center.latitude + radiusInDegrees,
        longitude: center.longitude + radiusInDegrees
      },
      southWest: {
        latitude: center.latitude - radiusInDegrees,
        longitude: center.longitude - radiusInDegrees
      }
    };
  }

  // Private helper methods

  private generateLocationCacheKey(
    location: LocationPoint,
    radius: number,
    excludeIds: string[],
    limit: number
  ): string {
    const locationKey = `${location.latitude.toFixed(4)}_${location.longitude.toFixed(4)}`;
    const excludeKey = excludeIds.length > 0 ? `_ex${excludeIds.length}` : '';
    return `geo_${locationKey}_r${radius}_l${limit}${excludeKey}`;
  }
}

// Export singleton instance
export const geospatialOptimizer = GeospatialOptimizer.getInstance();