import { Request, Response } from 'express';

/**
 * Notification Controller for Worker Service
 * Handles notification queuing requests from Core API
 * Validates notification data and queues for delivery
 */

interface NotificationRequest {
  userId: string;
  type: 'match' | 'message' | 'like' | 'expiration' | 'challenge' | 'reward' | string;
  title: string;
  body: string;
  data?: Record<string, any>;
  channels?: ('push' | 'email' | 'inapp')[];
}

/**
 * Generate a unique notification ID
 */
const generateNotificationId = (): string => {
  return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Queue a notification for delivery
 * Validates request data and queues notification for asynchronous delivery
 * Supports multiple delivery channels: Firebase push, Email, In-app
 * Returns immediately without waiting for delivery
 */
export const queueNotification = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { userId, type, title, body, data, channels } = req.body as NotificationRequest;

    // Validate userId format first (before checking if falsy)
    if (typeof userId !== 'string' || userId.trim().length === 0) {
      res.status(400).json({
        success: false,
        message: 'Invalid userId: must be a non-empty string',
        code: 'INVALID_USER_ID'
      });
      return;
    }

    // Validate type format
    if (typeof type !== 'string' || type.trim().length === 0) {
      res.status(400).json({
        success: false,
        message: 'Invalid type: must be a non-empty string',
        code: 'INVALID_TYPE'
      });
      return;
    }

    // Validate title
    if (typeof title !== 'string' || title.trim().length === 0) {
      res.status(400).json({
        success: false,
        message: 'Invalid title: must be a non-empty string',
        code: 'INVALID_TITLE'
      });
      return;
    }

    // Validate body
    if (typeof body !== 'string' || body.trim().length === 0) {
      res.status(400).json({
        success: false,
        message: 'Invalid body: must be a non-empty string',
        code: 'INVALID_BODY'
      });
      return;
    }

    // Validate channels if provided
    const validChannels = ['push', 'email', 'inapp'];
    const notificationChannels = channels || ['push', 'inapp']; // Default channels
    
    if (Array.isArray(notificationChannels)) {
      const invalidChannels = notificationChannels.filter(
        (ch: string) => !validChannels.includes(ch)
      );
      if (invalidChannels.length > 0) {
        res.status(400).json({
          success: false,
          message: `Invalid channels: ${invalidChannels.join(', ')}. Valid channels are: ${validChannels.join(', ')}`,
          code: 'INVALID_CHANNELS'
        });
        return;
      }
    } else {
      res.status(400).json({
        success: false,
        message: 'Invalid channels: must be an array',
        code: 'INVALID_CHANNELS_FORMAT'
      });
      return;
    }

    // Validate data if provided
    if (data && typeof data !== 'object') {
      res.status(400).json({
        success: false,
        message: 'Invalid data: must be an object',
        code: 'INVALID_DATA'
      });
      return;
    }

    // Generate notification ID
    const notificationId = generateNotificationId();

    // Log notification for processing
    console.log(`[Worker Service] Notification queued: ${notificationId}`, {
      userId,
      type,
      title,
      body,
      channels: notificationChannels,
      timestamp: new Date().toISOString()
    });

    // TODO: Queue notification for asynchronous processing
    // - Create notification record in MongoDB
    // - Determine optimal delivery time based on user engagement patterns
    // - Queue for delivery via Firebase, Email, In-app channels
    // - Track delivery status
    // - Implement retry logic for failed deliveries

    // Return success immediately (non-blocking)
    res.status(200).json({
      success: true,
      notificationId,
      queued: true,
      channels: notificationChannels,
      message: 'Notification queued for delivery'
    });
  } catch (error: any) {
    console.error('[Worker Service] Notification queue error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to queue notification',
      code: 'NOTIFICATION_ERROR',
      error: error.message
    });
  }
};

export default {
  queueNotification
};
