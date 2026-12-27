import { Router, Request, Response } from 'express';
import { serviceAuthMiddleware } from '../middleware/auth';
import { queueNotification } from '../controllers/notificationController';

const router = Router();

/**
 * POST /api/notifications/queue
 * Queue a notification for delivery
 * 
 * Request body:
 * {
 *   "userId": "user123",
 *   "type": "match",
 *   "title": "New Match!",
 *   "body": "You matched with Sarah",
 *   "data": { "matchId": "match123" },
 *   "channels": ["push", "email", "inapp"]
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "notificationId": "notif_xxx",
 *   "queued": true,
 *   "channels": ["push", "email", "inapp"],
 *   "message": "Notification queued for delivery"
 * }
 * 
 * Requirements:
 * - Validates all required fields (userId, type, title, body)
 * - Validates notification channels (push, email, inapp)
 * - Validates data format if provided
 * - Returns immediately without blocking
 * - Queues notification for asynchronous delivery
 * - Supports multiple delivery channels
 */
router.post('/queue', serviceAuthMiddleware, queueNotification);

export default router;
