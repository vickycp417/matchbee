/**
 * AI Service HTTP Client
 * Handles all communication with the AI Service
 * Provides methods for recommendations, photo analysis, face analysis, and discovery
 * Includes retry logic with exponential backoff and circuit breaker pattern
 */

import axios from 'axios';
import Logger from '../../utils/logger';
import JWTHandler from '../../utils/jwt';
import config from '../../config/environment';
import { RetryHandler } from '../../utils/retryHandler';
import { getCircuitBreakerManager } from '../../utils/circuitBreaker';

/**
 * Request/Response Types for AI Service
 */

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

export interface RecommendationResponse {
  success: boolean;
  recommendations: Array<{
    userId: string;
    score: number;
    photoScores: number[];
    faceAnalysis: {
      quality: number;
      features?: any;
    };
    modeAdjustment: number;
    reasons?: string[];
  }>;
  cached: boolean;
  ttl: number;
}

export interface PhotoAnalysisRequest {
  photoUrls: string[];
}

export interface PhotoAnalysisResponse {
  success: boolean;
  results: Array<{
    url: string;
    quality: number;
    faceDetected: boolean;
    brightness: number;
    clarity: number;
  }>;
}

export interface FaceAnalysisRequest {
  photoUrls: string[];
}

export interface FaceAnalysisResponse {
  success: boolean;
  results: Array<{
    url: string;
    faceDetected: boolean;
    landmarks?: any[];
    expressions?: any;
    age?: number;
    gender?: string;
  }>;
}

export interface DiscoveryCategoriesResponse {
  success: boolean;
  categories: Array<{
    id: string;
    name: string;
    description?: string;
    count: number;
    resetAt: string;
    priority?: number;
    metadata?: {
      type: string;
      weight?: number;
      priority?: number;
    };
  }>;
  totalCount?: number;
  timestamp?: string;
}

/**
 * AI Service Client
 */
export class AIServiceClient {
  private clientInstance: any;
  private get client(): any {
    if (!this.clientInstance) {
      this.clientInstance = axios.create({
        baseURL: this.baseUrl,
        timeout: 10000,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return this.clientInstance;
  }
  private logger: Logger;
  private jwtHandler: JWTHandler;
  private baseUrl: string;
  private retryHandler: RetryHandler;
  private circuitBreakerManager = getCircuitBreakerManager();

  constructor() {
    this.baseUrl = config.aiServiceUrl;
    this.logger = new Logger('AIServiceClient');
    this.jwtHandler = new JWTHandler(config.jwtSecret, config.serviceJwtSecret);
    this.retryHandler = new RetryHandler({
      maxRetries: 3,
      backoffMs: [1000, 2000, 4000],
    });

    this.logger.info(`AI Service Client initialized with base URL: ${this.baseUrl}`);
  }

  /**
   * Generate service token for inter-service communication
   */
  private generateServiceToken(userId?: string): string {
    return this.jwtHandler.generateServiceToken('core-api', ['recommendations', 'analysis', 'discovery'], userId);
  }

  /**
   * Get recommendations from AI Service
   * Uses retry logic and circuit breaker pattern
   * Returns null on failure after retries
   */
  async getRecommendations(request: RecommendationRequest): Promise<RecommendationResponse | null> {
    const circuitBreaker = this.circuitBreakerManager.getBreaker('ai-service-recommendations');
    const context = {
      userId: request.userId,
      mode: request.mode,
      limit: request.limit,
    };

    try {
      const result = await circuitBreaker.execute(async () => {
        const retryResult = await this.retryHandler.execute(
          async () => {
            const token = this.generateServiceToken(request.userId);

            this.logger.debug('Calling AI Service for recommendations', context);

            const response = await this.client.post(
              '/api/recommendations',
              request,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            );

            return response.data;
          },
          context
        );

        if (!retryResult.success) {
          throw retryResult.error || new Error('Failed to get recommendations');
        }

        return retryResult.data!;
      }, context);

      if (result === null) {
        this.logger.warn('Circuit breaker is open for AI Service recommendations', context);
        return null;
      }

      this.logger.info('Successfully retrieved recommendations from AI Service', {
        ...context,
        count: result.recommendations.length,
        cached: result.cached,
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to get recommendations from AI Service', error as Error, context);
      return null;
    }
  }

  /**
   * Analyze photos from AI Service
   * Uses retry logic and circuit breaker pattern
   * Returns null on failure after retries
   */
  async analyzePhotos(request: PhotoAnalysisRequest): Promise<PhotoAnalysisResponse | null> {
    const circuitBreaker = this.circuitBreakerManager.getBreaker('ai-service-photos');
    const context = {
      photoCount: request.photoUrls.length,
    };

    try {
      const result = await circuitBreaker.execute(async () => {
        const retryResult = await this.retryHandler.execute(
          async () => {
            const token = this.generateServiceToken();

            this.logger.debug('Calling AI Service for photo analysis', context);

            const response = await this.client.post(
              '/api/analysis/photos',
              request,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            );

            return response.data;
          },
          context
        );

        if (!retryResult.success) {
          throw retryResult.error || new Error('Failed to analyze photos');
        }

        return retryResult.data!;
      }, context);

      if (result === null) {
        this.logger.warn('Circuit breaker is open for AI Service photo analysis', context);
        return null;
      }

      this.logger.info('Successfully analyzed photos from AI Service', {
        photoCount: result.results.length,
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to analyze photos from AI Service', error as Error, context);
      return null;
    }
  }

  /**
   * Analyze faces from AI Service
   * Uses retry logic and circuit breaker pattern
   * Returns null on failure after retries
   */
  async analyzeFaces(request: FaceAnalysisRequest): Promise<FaceAnalysisResponse | null> {
    const circuitBreaker = this.circuitBreakerManager.getBreaker('ai-service-faces');
    const context = {
      photoCount: request.photoUrls.length,
    };

    try {
      const result = await circuitBreaker.execute(async () => {
        const retryResult = await this.retryHandler.execute(
          async () => {
            const token = this.generateServiceToken();

            this.logger.debug('Calling AI Service for face analysis', context);

            const response = await this.client.post(
              '/api/analysis/faces',
              request,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            );

            return response.data;
          },
          context
        );

        if (!retryResult.success) {
          throw retryResult.error || new Error('Failed to analyze faces');
        }

        return retryResult.data!;
      }, context);

      if (result === null) {
        this.logger.warn('Circuit breaker is open for AI Service face analysis', context);
        return null;
      }

      this.logger.info('Successfully analyzed faces from AI Service', {
        photoCount: result.results.length,
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to analyze faces from AI Service', error as Error, context);
      return null;
    }
  }

  /**
   * Get discovery categories from AI Service
   * Uses retry logic and circuit breaker pattern
   * Returns null on failure after retries
   */
  async getDiscoveryCategories(userId: string): Promise<DiscoveryCategoriesResponse | null> {
    const circuitBreaker = this.circuitBreakerManager.getBreaker('ai-service-discovery');
    const context = { userId };

    try {
      const result = await circuitBreaker.execute(async () => {
        const retryResult = await this.retryHandler.execute(
          async () => {
            const token = this.generateServiceToken(userId);

            this.logger.debug('Calling AI Service for discovery categories', context);

            const response = await this.client.get(
              '/api/discovery/categories',
              {
                params: { userId },
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            );

            return response.data;
          },
          context
        );

        if (!retryResult.success) {
          throw retryResult.error || new Error('Failed to get discovery categories');
        }

        return retryResult.data!;
      }, context);

      if (result === null) {
        this.logger.warn('Circuit breaker is open for AI Service discovery', context);
        return null;
      }

      this.logger.info('Successfully retrieved discovery categories from AI Service', {
        userId,
        categoryCount: result.categories.length,
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to get discovery categories from AI Service', error as Error, context);
      return null;
    }
  }

  /**
   * Health check for AI Service
   * Returns true if service is healthy, false otherwise
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.get('/api/health', {
        timeout: 5000,
      });

      this.logger.debug('AI Service health check passed');
      return response.status === 200;
    } catch (error) {
      this.logger.warn('AI Service health check failed', error as Error);
      return false;
    }
  }
}

/**
 * Singleton instance of AI Service Client
 */
let aiServiceClientInstance: AIServiceClient | null = null;

export function getAIServiceClient(): AIServiceClient {
  if (!aiServiceClientInstance) {
    aiServiceClientInstance = new AIServiceClient();
  }
  return aiServiceClientInstance;
}

export default AIServiceClient;
