/**
 * API contracts for Core API → Worker Service communication
 */

import {
  SwipeEvent,
  MatchEvent,
  EventResponse,
  NotificationRequest,
  NotificationResponse,
  GamificationUpdateRequest,
  GamificationUpdateResponse,
  ApiResponse,
} from './types';

/**
 * Worker Service API endpoints and request/response contracts
 */
export const CoreWorkerContracts = {
  /**
   * Record a swipe event
   *
   * Endpoint: POST /api/events/swipe
   * Auth: Service JWT token
   *
   * Request body:
   * {
   *   "userId": "user123",
   *   "targetUserId": "user456",
   *   "swipeType": "like",
   *   "mode": "ninja"
   * }
   *
   * Response:
   * {
   *   "success": true,
   *   "queued": true,
   *   "eventId": "evt123"
   * }
   *
   * Notes:
   * - This is an asynchronous call, response is returned immediately
   * - Worker Service processes the event in the background
   * - If Worker Service is unavailable, Core API queues the event locally
   */
  recordSwipeEvent: {
    method: 'POST',
    path: '/api/events/swipe',
    requestType: 'SwipeEvent',
    responseType: 'EventResponse',
    async: true,
  },

  /**
   * Record a match event
   *
   * Endpoint: POST /api/events/match
   * Auth: Service JWT token
   *
   * Request body:
   * {
   *   "userId": "user123",
   *   "targetUserId": "user456",
   *   "matchId": "match123",
   *   "mode": "ninja"
   * }
   *
   * Response:
   * {
   *   "success": true,
   *   "queued": true,
   *   "eventId": "evt124"
   * }
   *
   * Notes:
   * - This is an asynchronous call, response is returned immediately
   * - Worker Service generates notifications and updates gamification
   * - If Worker Service is unavailable, Core API queues the event locally
   */
  recordMatchEvent: {
    method: 'POST',
    path: '/api/events/match',
    requestType: 'MatchEvent',
    responseType: 'EventResponse',
    async: true,
  },

  /**
   * Queue a notification for delivery
   *
   * Endpoint: POST /api/notifications/queue
   * Auth: Service JWT token
   *
   * Request body:
   * {
   *   "userId": "user123",
   *   "type": "match",
   *   "title": "New Match!",
   *   "body": "You matched with Sarah",
   *   "data": { "matchId": "match123" },
   *   "channels": ["push", "email", "inapp"],
   *   "priority": "high"
   * }
   *
   * Response:
   * {
   *   "success": true,
   *   "notificationId": "notif123",
   *   "queued": true
   * }
   *
   * Notes:
   * - This is an asynchronous call, response is returned immediately
   * - Worker Service determines optimal delivery time
   * - Notifications are delivered via multiple channels
   */
  queueNotification: {
    method: 'POST',
    path: '/api/notifications/queue',
    requestType: 'NotificationRequest',
    responseType: 'NotificationResponse',
    async: true,
  },

  /**
   * Update gamification stats for a user
   *
   * Endpoint: POST /api/gamification/update
   * Auth: Service JWT token
   *
   * Request body:
   * {
   *   "userId": "user123",
   *   "action": "swipe",
   *   "points": 10,
   *   "metadata": { "targetUserId": "user456" }
   * }
   *
   * Response:
   * {
   *   "success": true,
   *   "updated": true,
   *   "newPoints": 150,
   *   "newLevel": 5
   * }
   *
   * Notes:
   * - This is an asynchronous call, response is returned immediately
   * - Worker Service updates gamification data in the background
   * - If Worker Service is unavailable, Core API queues the update locally
   */
  updateGamification: {
    method: 'POST',
    path: '/api/gamification/update',
    requestType: 'GamificationUpdateRequest',
    responseType: 'GamificationUpdateResponse',
    async: true,
  },

  /**
   * Get job status
   *
   * Endpoint: GET /api/jobs/status?jobId=job123
   * Auth: Service JWT token
   *
   * Response:
   * {
   *   "success": true,
   *   "jobId": "job123",
   *   "status": "completed",
   *   "result": {...}
   * }
   */
  getJobStatus: {
    method: 'GET',
    path: '/api/jobs/status',
    queryParams: ['jobId'],
    responseType: 'JobStatusResponse',
  },

  /**
   * Retry a failed job
   *
   * Endpoint: POST /api/jobs/retry
   * Auth: Service JWT token
   *
   * Request body:
   * {
   *   "jobId": "job123"
   * }
   *
   * Response:
   * {
   *   "success": true,
   *   "retried": true,
   *   "newJobId": "job124"
   * }
   */
  retryJob: {
    method: 'POST',
    path: '/api/jobs/retry',
    requestType: 'RetryJobRequest',
    responseType: 'RetryJobResponse',
  },

  /**
   * Health check endpoint
   *
   * Endpoint: GET /api/health
   * Auth: None
   *
   * Response:
   * {
   *   "success": true,
   *   "status": "healthy",
   *   "timestamp": "2024-01-30T12:00:00Z",
   *   "checks": {
   *     "database": "ok",
   *     "jobScheduler": "ok"
   *   }
   * }
   */
  health: {
    method: 'GET',
    path: '/api/health',
    responseType: 'HealthCheckResponse',
  },
};

/**
 * Type definitions for request/response validation
 */
export type RecordSwipeEventRequest = SwipeEvent;
export type RecordSwipeEventResponse = ApiResponse<EventResponse>;

export type RecordMatchEventRequest = MatchEvent;
export type RecordMatchEventResponse = ApiResponse<EventResponse>;

export type QueueNotificationRequest = NotificationRequest;
export type QueueNotificationResponse = ApiResponse<NotificationResponse>;

export type UpdateGamificationRequest = GamificationUpdateRequest;
export type UpdateGamificationResponse = ApiResponse<GamificationUpdateResponse>;

export interface RetryJobRequest {
  jobId: string;
}

export interface RetryJobResponse {
  retried: boolean;
  newJobId: string;
}

export type RetryJobResponseType = ApiResponse<RetryJobResponse>;

export interface JobStatusResponse {
  jobId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  result?: any;
  error?: string;
}

export type GetJobStatusResponse = ApiResponse<JobStatusResponse>;

/**
 * Helper function to build Worker Service URL
 */
export function buildWorkerServiceUrl(basePath: string, endpoint: keyof typeof CoreWorkerContracts): string {
  const contract = CoreWorkerContracts[endpoint];
  return `${basePath.replace(/\/+$/, '')}${contract.path}`;
}

/**
 * Helper function to get HTTP method for endpoint
 */
export function getWorkerServiceMethod(endpoint: keyof typeof CoreWorkerContracts): string {
  return CoreWorkerContracts[endpoint].method;
}

/**
 * Helper function to check if endpoint is asynchronous
 */
export function isWorkerServiceEndpointAsync(endpoint: keyof typeof CoreWorkerContracts): boolean {
  return 'async' in CoreWorkerContracts[endpoint] && CoreWorkerContracts[endpoint].async === true;
}
