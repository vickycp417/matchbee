/**
 * API Contracts for Core API → AI Service communication
 */

import { GeoLocation } from './types';

// ============ RECOMMENDATION ENDPOINT ============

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
  };
}

export interface RecommendationResult {
  userId: string;
  score: number;
  photoScores: number[];
  faceAnalysis?: {
    quality: number;
    features?: Record<string, unknown>;
  };
  modeAdjustment: number;
}

export interface RecommendationResponse {
  success: boolean;
  recommendations: RecommendationResult[];
  cached: boolean;
  ttl: number;
}

// ============ PHOTO ANALYSIS ENDPOINT ============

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
  success: boolean;
  results: PhotoAnalysisResult[];
}

// ============ FACE ANALYSIS ENDPOINT ============

export interface FaceAnalysisRequest {
  photoUrls: string[];
}

export interface FaceAnalysisResult {
  url: string;
  faceDetected: boolean;
  landmarks?: unknown[];
  expressions?: Record<string, number>;
  age?: number;
  gender?: string;
}

export interface FaceAnalysisResponse {
  success: boolean;
  results: FaceAnalysisResult[];
}

// ============ DISCOVERY ENDPOINT ============

export interface DiscoveryCategoryRequest {
  userId: string;
}

export interface DiscoveryCategory {
  id: string;
  name: string;
  count: number;
  resetAt: string;
}

export interface DiscoveryResponse {
  success: boolean;
  categories: DiscoveryCategory[];
}
