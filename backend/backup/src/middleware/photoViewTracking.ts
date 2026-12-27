import { Request, Response, NextFunction } from 'express';
import photoAnalyticsService from '../services/photoAnalyticsService';

/**
 * Middleware to automatically track photo views in profile responses
 */
export const trackProfilePhotoViews = (mode: 'ninja' | 'roam' | 'backdoor', source: 'profile' | 'recommendation' | 'match' | 'chat' = 'profile') => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const originalSend = res.send;
    const userId = (req as any).user?.id;

    res.send = function(data: any) {
      // Only track if user is authenticated
      if (userId && data) {
        try {
          let responseData;
          
          // Parse response data if it's a string
          if (typeof data === 'string') {
            try {
              responseData = JSON.parse(data);
            } catch {
              responseData = data;
            }
          } else {
            responseData = data;
          }

          // Track photo views for different response structures
          if (responseData && typeof responseData === 'object') {
            // Handle single user profile
            if (responseData.user && responseData.user.profilePictures) {
              trackUserPhotos(responseData.user, userId, mode, source);
            }
            
            // Handle array of users (recommendations)
            if (Array.isArray(responseData.users)) {
              responseData.users.forEach((user: any) => {
                if (user.profilePictures) {
                  trackUserPhotos(user, userId, mode, source);
                }
              });
            }
            
            // Handle recommendations array
            if (Array.isArray(responseData.recommendations)) {
              responseData.recommendations.forEach((user: any) => {
                if (user.profilePictures) {
                  trackUserPhotos(user, userId, mode, 'recommendation');
                }
              });
            }

            // Handle matches array
            if (Array.isArray(responseData.matches)) {
              responseData.matches.forEach((match: any) => {
                if (match.user && match.user.profilePictures) {
                  trackUserPhotos(match.user, userId, mode, 'match');
                }
              });
            }
          }
        } catch (error) {
          console.error('Error in photo view tracking middleware:', error);
        }
      }

      return originalSend.call(this, data);
    };

    next();
  };
};

/**
 * Helper function to track photos for a user
 */
async function trackUserPhotos(user: any, viewerId: string, mode: 'ninja' | 'roam' | 'backdoor', source: string) {
  if (!user._id || !user.profilePictures || user._id.toString() === viewerId) {
    return; // Don't track self-views
  }

  try {
    // Track view for the main photo (first in array)
    if (user.profilePictures.length > 0) {
      await photoAnalyticsService.trackPhotoView({
        photoOwnerId: user._id.toString(),
        photoUrl: user.profilePictures[0],
        viewerId,
        mode,
        source: source as any
      });
    }
  } catch (error) {
    console.error('Error tracking user photos:', error);
  }
}

/**
 * Middleware to track photo views with explicit duration
 */
export const trackPhotoViewWithDuration = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.id;
    const { photoOwnerId, photoUrl, viewDuration, mode } = req.body;

    if (userId && photoOwnerId && photoUrl && mode && viewDuration) {
      await photoAnalyticsService.trackPhotoView({
        photoOwnerId,
        photoUrl,
        viewerId: userId,
        viewDuration,
        mode,
        source: 'profile'
      });
    }

    next();
  } catch (error) {
    console.error('Error in trackPhotoViewWithDuration middleware:', error);
    next();
  }
};