/**
 * API Contracts for Core API → Worker Service communication
 */

// ============ SWIPE EVENT ENDPOINT ============

export interface SwipeEventRequest {
  userId: string;
  targetUserId: string;
  swipeType: 'like' | 'pass';
  mode: string;
}

export interface SwipeEventResponse {
  success: boolean;
  queued: boolean;
  eventId: string;
}

// ============ MATCH EVENT ENDPOINT ============

export interface MatchEventRequest {
  userId: string;
  targetUserId: string;
  matchId: string;
  mode: string;
}

export interface MatchEventResponse {
  success: boolean;
  queued: boolean;
  eventId: string;
}

// ============ NOTIFICATION QUEUE ENDPOINT ============

export interface NotificationRequest {
  userId: string;
  type: 'match' | 'message' | 'like' | 'expire' | 'custom';
  title: string;
  body: string;
  data?: Record<string, unknown>;
  channels?: ('push' | 'email' | 'inapp')[];
}

export interface NotificationResponse {
  success: boolean;
  notificationId: string;
  queued: boolean;
}

// ============ GAMIFICATION UPDATE ENDPOINT ============

export interface GamificationUpdateRequest {
  userId: string;
  action: 'swipe' | 'match' | 'message' | 'like' | 'custom';
  points: number;
  metadata?: Record<string, unknown>;
}

export interface GamificationUpdateResponse {
  success: boolean;
  updated: boolean;
  newPoints: number;
  newLevel: number;
}

// ============ JOB STATUS ENDPOINT ============

export interface JobStatusRequest {
  jobId?: string;
  jobType?: string;
}

export interface JobStatus {
  jobId: string;
  jobType: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  lastRun: string;
  nextRun: string;
  error?: string;
}

export interface JobStatusResponse {
  success: boolean;
  jobs: JobStatus[];
}

// ============ JOB RETRY ENDPOINT ============

export interface JobRetryRequest {
  jobId: string;
}

export interface JobRetryResponse {
  success: boolean;
  retried: boolean;
  jobId: string;
}
