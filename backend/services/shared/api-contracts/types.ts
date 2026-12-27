/**
 * Shared types for inter-service API contracts
 */

// ============================================================================
// Common Types
// ============================================================================

export interface SuccessResponse<T> {
  success: true;
  data: T;
}

export interface ErrorResponse {
  success: false;
  error: string;
  message: string;
  retryable?: boolean;
  retryAfter?: number;
}

export type ApiResponse<T> = SuccessResponse<T> | ErrorResponse;

// ============================================================================
// User & Profile Types
// ============================================================================

export interface UserSnapshot {
  userId: string;
  email: string;
  name: string;
  age: number;
  gender: string;
  location: {
    latitude: number;
    longitude: number;
  };
  photos: string[];
  bio: string;
  interests: string[];
  mode: 'ninja' | 'roam' | 'backdoor' | 'swipesizzle';
  createdAt: string;
  updatedAt: string;
}

export interface FilterSnapshot {
  userId: string;
  mode: string;
  ageRange: {
    min: number;
    max: number;
  };
  distance: number;
  interests?: string[];
  gender?: string;
  updatedAt: string;
}

export interface MatchSnapshot {
  matchId: string;
  userId: string;
  targetUserId: string;
  mode: string;
  status: 'pending' | 'matched' | 'expired';
  createdAt: string;
  expiresAt?: string;
}

// ============================================================================
// Recommendation Types
// ============================================================================

export interface RecommendationRequest {
  userId: string;
  latitude: number;
  longitude: number;
  mode: string;
  limit: number;
  filters?: {
    ageRange?: { min: number; max: number };
    distance?: number;
    interests?: string[];
    gender?: string;
  };
}

export interface RecommendationResult {
  userId: string;
  score: number;
  photoScores: number[];
  faceAnalysis?: {
    quality: number;
    features?: any;
  };
  modeAdjustment: number;
}

export interface RecommendationResponse {
  success: true;
  recommendations: RecommendationResult[];
  cached: boolean;
  ttl: number;
}

// ============================================================================
// Photo Analysis Types
// ============================================================================

export interface PhotoAnalysisRequest {
  photoUrls: string[];
}

export interface PhotoAnalysisResult {
  url: string;
  quality: number;
  faceDetected: boolean;
  brightness?: number;
  clarity?: number;
}

export interface PhotoAnalysisResponse {
  success: true;
  results: PhotoAnalysisResult[];
}

// ============================================================================
// Face Analysis Types
// ============================================================================

export interface FaceAnalysisRequest {
  photoUrls: string[];
}

export interface FaceAnalysisResult {
  url: string;
  faceDetected: boolean;
  landmarks?: any[];
  expressions?: any;
  age?: number;
  gender?: string;
}

export interface FaceAnalysisResponse {
  success: true;
  results: FaceAnalysisResult[];
}

// ============================================================================
// Discovery Types
// ============================================================================

export interface DiscoveryCategory {
  id: string;
  name: string;
  count: number;
  resetAt: string;
}

export interface DiscoveryCategoryResponse {
  success: true;
  categories: DiscoveryCategory[];
}

// ============================================================================
// Event Types
// ============================================================================

export interface SwipeEvent {
  userId: string;
  targetUserId: string;
  swipeType: 'like' | 'pass';
  mode: string;
  timestamp?: string;
}

export interface MatchEvent {
  userId: string;
  targetUserId: string;
  matchId: string;
  mode: string;
  timestamp?: string;
}

export interface EventResponse {
  success: true;
  queued: boolean;
  eventId: string;
}

// ============================================================================
// Notification Types
// ============================================================================

export interface NotificationRequest {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: any;
  channels?: ('push' | 'email' | 'inapp')[];
  priority?: 'high' | 'normal' | 'low';
}

export interface NotificationResponse {
  success: true;
  notificationId: string;
  queued: boolean;
}

// ============================================================================
// Gamification Types
// ============================================================================

export interface GamificationUpdateRequest {
  userId: string;
  action: string;
  points: number;
  metadata?: any;
}

export interface GamificationUpdateResponse {
  success: true;
  updated: boolean;
  newPoints: number;
  newLevel: number;
}

// ============================================================================
// Health Check Types
// ============================================================================

export interface HealthCheckResponse {
  success: true;
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  checks?: {
    database?: 'ok' | 'error';
    cache?: 'ok' | 'error';
    externalServices?: 'ok' | 'error';
  };
}
