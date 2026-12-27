/**
 * API contracts for Core API → AI Service communication
 */

import {
  RecommendationRequest,
  RecommendationResponse,
  PhotoAnalysisRequest,
  PhotoAnalysisResponse,
  FaceAnalysisRequest,
  FaceAnalysisResponse,
  DiscoveryCategoryResponse,
  ApiResponse,
} from './types';

/**
 * AI Service API endpoints and request/response contracts
 */
export const CoreAIContracts = {
  /**
   * Get personalized recommendations for a user
   *
   * Endpoint: POST /api/recommendations
   * Auth: Service JWT token
   *
   * Request body:
   * {
   *   "userId": "user123",
   *   "latitude": 40.7128,
   *   "longitude": -74.0060,
   *   "mode": "ninja",
   *   "limit": 20,
   *   "filters": {
   *     "ageRange": { "min": 25, "max": 35 },
   *     "distance": 50,
   *     "interests": ["travel", "music"]
   *   }
   * }
   *
   * Response:
   * {
   *   "success": true,
   *   "recommendations": [
   *     {
   *       "userId": "user456",
   *       "score": 0.92,
   *       "photoScores": [0.85, 0.90, 0.88],
   *       "faceAnalysis": { "quality": 0.95, "features": {...} },
   *       "modeAdjustment": 0.05
   *     }
   *   ],
   *   "cached": false,
   *   "ttl": 300
   * }
   */
  getRecommendations: {
    method: 'POST',
    path: '/api/recommendations',
    requestType: 'RecommendationRequest',
    responseType: 'RecommendationResponse',
  },

  /**
   * Analyze photos for quality and face detection
   *
   * Endpoint: POST /api/analysis/photos
   * Auth: Service JWT token
   *
   * Request body:
   * {
   *   "photoUrls": ["url1", "url2", "url3"]
   * }
   *
   * Response:
   * {
   *   "success": true,
   *   "results": [
   *     {
   *       "url": "url1",
   *       "quality": 0.85,
   *       "faceDetected": true,
   *       "brightness": 0.8,
   *       "clarity": 0.9
   *     }
   *   ]
   * }
   */
  analyzePhotos: {
    method: 'POST',
    path: '/api/analysis/photos',
    requestType: 'PhotoAnalysisRequest',
    responseType: 'PhotoAnalysisResponse',
  },

  /**
   * Analyze faces for features and compatibility
   *
   * Endpoint: POST /api/analysis/faces
   * Auth: Service JWT token
   *
   * Request body:
   * {
   *   "photoUrls": ["url1", "url2"]
   * }
   *
   * Response:
   * {
   *   "success": true,
   *   "results": [
   *     {
   *       "url": "url1",
   *       "faceDetected": true,
   *       "landmarks": [...],
   *       "expressions": {...},
   *       "age": 28,
   *       "gender": "female"
   *     }
   *   ]
   * }
   */
  analyzeFaces: {
    method: 'POST',
    path: '/api/analysis/faces',
    requestType: 'FaceAnalysisRequest',
    responseType: 'FaceAnalysisResponse',
  },

  /**
   * Get discovery categories for a user
   *
   * Endpoint: GET /api/discovery/categories?userId=user123
   * Auth: Service JWT token
   *
   * Response:
   * {
   *   "success": true,
   *   "categories": [
   *     {
   *       "id": "cat1",
   *       "name": "New Matches",
   *       "count": 45,
   *       "resetAt": "2024-02-01T00:00:00Z"
   *     }
   *   ]
   * }
   */
  getDiscoveryCategories: {
    method: 'GET',
    path: '/api/discovery/categories',
    queryParams: ['userId'],
    responseType: 'DiscoveryCategoryResponse',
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
   *     "cache": "ok"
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
export type GetRecommendationsRequest = RecommendationRequest;
export type GetRecommendationsResponse = ApiResponse<RecommendationResponse>;

export type AnalyzePhotosRequest = PhotoAnalysisRequest;
export type AnalyzePhotosResponse = ApiResponse<PhotoAnalysisResponse>;

export type AnalyzeFacesRequest = FaceAnalysisRequest;
export type AnalyzeFacesResponse = ApiResponse<FaceAnalysisResponse>;

export type GetDiscoveryCategoriesResponse = ApiResponse<DiscoveryCategoryResponse>;

/**
 * Helper function to build AI Service URL
 */
export function buildAIServiceUrl(basePath: string, endpoint: keyof typeof CoreAIContracts): string {
  const contract = CoreAIContracts[endpoint];
  return `${basePath.replace(/\/+$/, '')}${contract.path}`;
}

/**
 * Helper function to get HTTP method for endpoint
 */
export function getAIServiceMethod(endpoint: keyof typeof CoreAIContracts): string {
  return CoreAIContracts[endpoint].method;
}
