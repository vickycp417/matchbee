import { logger } from './logger';

export interface LocationPoint {
  latitude: number;
  longitude: number;
}

/**
 * Utility functions for geospatial queries
 */
export class GeospatialUtils {
  
  /**
   * Convert distance in kilometers to radians for MongoDB $centerSphere
   */
  static kmToRadians(distanceKm: number): number {
    const earthRadiusKm = 6371;
    return distanceKm / earthRadiusKm;
  }

  /**
   * Convert distance in meters to radians for MongoDB $centerSphere
   */
  static metersToRadians(distanceMeters: number): number {
    return this.kmToRadians(distanceMeters / 1000);
  }

  /**
   * Build $geoWithin query for aggregation contexts
   */
  static buildGeoWithinQuery(
    location: LocationPoint,
    maxDistanceKm: number,
    fieldName: string = 'location'
  ): any {
    const radiusInRadians = this.kmToRadians(maxDistanceKm);
    
    const query = {
      [fieldName]: {
        $geoWithin: {
          $centerSphere: [
            [location.longitude, location.latitude],
            radiusInRadians
          ]
        }
      }
    };

    logger.debug(`Built $geoWithin query for ${maxDistanceKm}km radius:`, query);
    return query;
  }

  /**
   * Build $nearSphere query for find contexts with sorting
   */
  static buildNearSphereQuery(
    location: LocationPoint,
    maxDistanceKm: number,
    minDistanceKm: number = 0,
    fieldName: string = 'location'
  ): any {
    const maxDistanceMeters = maxDistanceKm * 1000;
    const minDistanceMeters = minDistanceKm * 1000;

    const nearSphere: any = {
      $geometry: {
        type: 'Point',
        coordinates: [location.longitude, location.latitude]
      },
      $maxDistance: maxDistanceMeters
    };

    if (minDistanceMeters > 0) {
      nearSphere.$minDistance = minDistanceMeters;
    }

    const query = {
      [fieldName]: {
        $nearSphere: nearSphere
      }
    };

    logger.debug(`Built $nearSphere query for ${minDistanceKm}-${maxDistanceKm}km range:`, query);
    return query;
  }

  /**
   * Validate location coordinates
   */
  static isValidLocation(location: LocationPoint): boolean {
    return (
      location &&
      typeof location.latitude === 'number' &&
      typeof location.longitude === 'number' &&
      location.latitude >= -90 && location.latitude <= 90 &&
      location.longitude >= -180 && location.longitude <= 180
    );
  }

  /**
   * Calculate distance between two points using Haversine formula
   */
  static calculateDistance(point1: LocationPoint, point2: LocationPoint): number {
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
  static calculateDistanceKm(point1: LocationPoint, point2: LocationPoint): number {
    return this.calculateDistance(point1, point2) / 1000;
  }
}