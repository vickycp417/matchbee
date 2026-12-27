import { Request, Response } from 'express';
import photoAnalyticsService from '../services/photoAnalyticsService';
import { PhotoCompliment } from '../models/PhotoAnalytics';

/**
 * Track photo view
 */
export const trackPhotoView = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { photoOwnerId, photoUrl, viewDuration, mode, source } = req.body;

    if (!photoOwnerId || !photoUrl || !mode) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    await photoAnalyticsService.trackPhotoView({
      photoOwnerId,
      photoUrl,
      viewerId: userId,
      viewDuration,
      mode,
      source: source || 'profile'
    });

    res.json({ success: true, message: 'Photo view tracked' });

  } catch (error) {
    console.error('Error in trackPhotoView:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Send compliment on photo
 */
export const sendPhotoCompliment = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { photoOwnerId, photoUrl, complimentText, complimentType, mode } = req.body;

    if (!photoOwnerId || !photoUrl || !complimentText || !mode) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const result = await photoAnalyticsService.sendPhotoCompliment({
      photoOwnerId,
      photoUrl,
      senderId: userId,
      complimentText,
      complimentType: complimentType || 'amazing',
      mode
    });

    if (result.success) {
      res.json({ 
        success: true, 
        message: result.message,
        complimentId: result.complimentId 
      });
    } else {
      res.status(400).json({ error: result.message });
    }

  } catch (error) {
    console.error('Error in sendPhotoCompliment:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Respond to photo compliment
 */
export const respondToCompliment = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { complimentId } = req.params;
    const { response } = req.body;

    if (!response || !['accepted', 'declined'].includes(response)) {
      return res.status(400).json({ error: 'Invalid response. Must be "accepted" or "declined"' });
    }

    const result = await photoAnalyticsService.respondToCompliment(
      complimentId,
      userId,
      response
    );

    if (result.success) {
      res.json({ 
        success: true, 
        message: result.message,
        matchCreated: result.matchCreated 
      });
    } else {
      res.status(400).json({ error: result.message });
    }

  } catch (error) {
    console.error('Error in respondToCompliment:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Get user's photo analytics
 */
export const getUserPhotoAnalytics = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const analytics = await photoAnalyticsService.getUserPhotoAnalytics(userId);

    res.json({
      success: true,
      analytics
    });

  } catch (error) {
    console.error('Error in getUserPhotoAnalytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Get main photo recommendation
 */
export const getMainPhotoRecommendation = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const recommendation = await photoAnalyticsService.getMainPhotoRecommendation(userId);

    if (recommendation) {
      res.json({
        success: true,
        hasRecommendation: true,
        recommendation
      });
    } else {
      res.json({
        success: true,
        hasRecommendation: false,
        message: 'No recommendation available. Your current main photo is performing well!'
      });
    }

  } catch (error) {
    console.error('Error in getMainPhotoRecommendation:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Set main photo
 */
export const setMainPhoto = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { photoUrl } = req.body;

    if (!photoUrl) {
      return res.status(400).json({ error: 'Photo URL is required' });
    }

    const result = await photoAnalyticsService.setMainPhoto(userId, photoUrl);

    if (result.success) {
      res.json({ 
        success: true, 
        message: result.message 
      });
    } else {
      res.status(400).json({ error: result.message });
    }

  } catch (error) {
    console.error('Error in setMainPhoto:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Get received compliments
 */
export const getReceivedCompliments = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { status, limit = 20, page = 1 } = req.query;

    const query: any = { photoOwnerId: userId };
    if (status && ['sent', 'seen', 'accepted', 'declined'].includes(status as string)) {
      query.status = status;
    }

    const compliments = await PhotoCompliment.find(query)
      .populate('senderId', 'name profilePictures')
      .sort({ sentAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit));

    const total = await PhotoCompliment.countDocuments(query);

    res.json({
      success: true,
      compliments,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit))
      }
    });

  } catch (error) {
    console.error('Error in getReceivedCompliments:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Get sent compliments
 */
export const getSentCompliments = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { status, limit = 20, page = 1 } = req.query;

    const query: any = { senderId: userId };
    if (status && ['sent', 'seen', 'accepted', 'declined'].includes(status as string)) {
      query.status = status;
    }

    const compliments = await PhotoCompliment.find(query)
      .populate('photoOwnerId', 'name profilePictures')
      .sort({ sentAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit));

    const total = await PhotoCompliment.countDocuments(query);

    res.json({
      success: true,
      compliments,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit))
      }
    });

  } catch (error) {
    console.error('Error in getSentCompliments:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Mark compliments as seen
 */
export const markComplimentsAsSeen = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { complimentIds } = req.body;

    if (!Array.isArray(complimentIds)) {
      return res.status(400).json({ error: 'complimentIds must be an array' });
    }

    await PhotoCompliment.updateMany(
      {
        _id: { $in: complimentIds },
        photoOwnerId: userId,
        status: 'sent'
      },
      {
        status: 'seen'
      }
    );

    res.json({ success: true, message: 'Compliments marked as seen' });

  } catch (error) {
    console.error('Error in markComplimentsAsSeen:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};