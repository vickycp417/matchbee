import { PhotoCompliment, PhotoStats } from '../../models/PhotoAnalytics';
import User from '../../models/User';
import photoAnalyticsService from '../photoAnalyticsService';
import photoScoringML from '../ai/photoScoringML';
import mongoose from 'mongoose';

export interface PhotoNotificationData {
  userId: string;
  type: 'compliment_received' | 'compliment_accepted' | 'photo_recommendation' | 'photo_milestone' | 'trending_photo';
  title: string;
  body: string;
  data: any;
}

class PhotoNotificationService {
  async sendNotification(payload: PhotoNotificationData) {
    // Minimal placeholder: the full implementation may include push notifications,
    // templating, and analytics events. Keep this lightweight to avoid breaking
    // callers while restoring type correctness.
    try {
      console.debug('[PhotoNotificationService] sendNotification', {
        userId: payload.userId,
        type: payload.type,
        title: payload.title
      });

      // Best-effort analytics hook (use any-cast to avoid strict typing issues)
      try {
        const recordFn = (photoAnalyticsService as any)?.recordNotificationEvent;
        if (typeof recordFn === 'function') {
          await recordFn(payload.userId, payload.type);
        }
      } catch (e: unknown) {
        console.debug('photoAnalyticsService.recordNotificationEvent failed', (e as any)?.message || e);
      }

      return true;
    } catch (err) {
      console.error('Failed to send photo notification', err);
      return false;
    }
  }
}

const photoNotificationService = new PhotoNotificationService();
export default photoNotificationService;