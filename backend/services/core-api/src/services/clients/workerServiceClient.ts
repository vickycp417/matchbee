/**
 * Worker Service HTTP Client
 * Handles all communication with the Worker Service
 * Provides methods for events, notifications, and gamification
 * Includes retry logic with exponential backoff and circuit breaker pattern
 */

import axios from 'axios';
import Logger from '../../utils/logger';
import JWTHandler from '../../utils/jwt';
import config from '../../config/environment';
import { RetryHandler } from '../../utils/retryHandler';
import { getCircuitBreakerManager } from '../../utils/circuitBreaker';

/**
 * Request/Response Types for Worker Service
 */

export interface SwipeEventRequest {
  userId: string;
  targetUserId: string;
  swipeType: string;
  mode: string;
}

export interface SwipeEventResponse {
  success: boolean;
  queued: boolean;
  eventId: string;
}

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

export interface NotificationQueueRequest {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  channels?: string[];
}

export interface NotificationQueueResponse {
  success: boolean;
  notificationId: string;
  queued: boolean;
}

export interface GamificationUpdateRequest {
  userId: string;
  action: string;
  points: number;
  metadata?: Record<string, any>;
}

export interface GamificationUpdateResponse {
  success: boolean;
  updated: boolean;
  newPoints: number;
  newLevel: number;
}

/**
 * Worker Service Client
 */
export class WorkerServiceClient {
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
    this.baseUrl = config.workerServiceUrl;
    this.logger = new Logger('WorkerServiceClient');
    this.jwtHandler = new JWTHandler(config.jwtSecret, config.serviceJwtSecret);
    this.retryHandler = new RetryHandler({
      maxRetries: 3,
      backoffMs: [1000, 2000, 4000],
    });

    this.logger.info(`Worker Service Client initialized with base URL: ${this.baseUrl}`);
  }

  /**
   * Generate service token for inter-service communication
   */
  private generateServiceToken(userId?: string): string {
    return this.jwtHandler.generateServiceToken(
      'core-api',
      ['events', 'notifications', 'gamification'],
      userId
    );
  }

  /**
   * Record a swipe event in Worker Service
   * Uses retry logic and circuit breaker pattern
   * Returns null on failure after retries
   */
  async recordSwipeEvent(request: SwipeEventRequest): Promise<SwipeEventResponse | null> {
    const circuitBreaker = this.circuitBreakerManager.getBreaker('worker-service-events');
    const context = {
      userId: request.userId,
      targetUserId: request.targetUserId,
      swipeType: request.swipeType,
      mode: request.mode,
    };

    try {
      const result = await circuitBreaker.execute(async () => {
        const retryResult = await this.retryHandler.execute(
          async () => {
            const token = this.generateServiceToken(request.userId);

            this.logger.debug('Calling Worker Service to record swipe event', context);

            const response = await this.client.post(
              '/api/events/swipe',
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
          throw retryResult.error || new Error('Failed to record swipe event');
        }

        return retryResult.data!;
      }, context);

      if (result === null) {
        this.logger.warn('Circuit breaker is open for Worker Service events', context);
        return null;
      }

      this.logger.info('Successfully recorded swipe event in Worker Service', {
        userId: request.userId,
        targetUserId: request.targetUserId,
        eventId: result.eventId,
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to record swipe event in Worker Service', error as Error, context);
      return null;
    }
  }

  /**
   * Record a match event in Worker Service
   * Uses retry logic and circuit breaker pattern
   * Returns null on failure after retries
   */
  async recordMatchEvent(request: MatchEventRequest): Promise<MatchEventResponse | null> {
    const circuitBreaker = this.circuitBreakerManager.getBreaker('worker-service-events');
    const context = {
      userId: request.userId,
      targetUserId: request.targetUserId,
      matchId: request.matchId,
      mode: request.mode,
    };

    try {
      const result = await circuitBreaker.execute(async () => {
        const retryResult = await this.retryHandler.execute(
          async () => {
            const token = this.generateServiceToken(request.userId);

            this.logger.debug('Calling Worker Service to record match event', context);

            const response = await this.client.post(
              '/api/events/match',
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
          throw retryResult.error || new Error('Failed to record match event');
        }

        return retryResult.data!;
      }, context);

      if (result === null) {
        this.logger.warn('Circuit breaker is open for Worker Service events', context);
        return null;
      }

      this.logger.info('Successfully recorded match event in Worker Service', {
        userId: request.userId,
        targetUserId: request.targetUserId,
        matchId: request.matchId,
        eventId: result.eventId,
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to record match event in Worker Service', error as Error, context);
      return null;
    }
  }

  /**
   * Queue a notification in Worker Service
   * Uses retry logic and circuit breaker pattern
   * Returns null on failure after retries
   */
  async queueNotification(request: NotificationQueueRequest): Promise<NotificationQueueResponse | null> {
    const circuitBreaker = this.circuitBreakerManager.getBreaker('worker-service-notifications');
    const context = {
      userId: request.userId,
      type: request.type,
      channels: request.channels,
    };

    try {
      const result = await circuitBreaker.execute(async () => {
        const retryResult = await this.retryHandler.execute(
          async () => {
            const token = this.generateServiceToken(request.userId);

            this.logger.debug('Calling Worker Service to queue notification', context);

            const response = await this.client.post(
              '/api/notifications/queue',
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
          throw retryResult.error || new Error('Failed to queue notification');
        }

        return retryResult.data!;
      }, context);

      if (result === null) {
        this.logger.warn('Circuit breaker is open for Worker Service notifications', context);
        return null;
      }

      this.logger.info('Successfully queued notification in Worker Service', {
        userId: request.userId,
        type: request.type,
        notificationId: result.notificationId,
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to queue notification in Worker Service', error as Error, context);
      return null;
    }
  }

  /**
   * Update gamification in Worker Service
   * Uses retry logic and circuit breaker pattern
   * Returns null on failure after retries
   */
  async updateGamification(request: GamificationUpdateRequest): Promise<GamificationUpdateResponse | null> {
    const circuitBreaker = this.circuitBreakerManager.getBreaker('worker-service-gamification');
    const context = {
      userId: request.userId,
      action: request.action,
      points: request.points,
    };

    try {
      const result = await circuitBreaker.execute(async () => {
        const retryResult = await this.retryHandler.execute(
          async () => {
            const token = this.generateServiceToken(request.userId);

            this.logger.debug('Calling Worker Service to update gamification', context);

            const response = await this.client.post(
              '/api/gamification/update',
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
          throw retryResult.error || new Error('Failed to update gamification');
        }

        return retryResult.data!;
      }, context);

      if (result === null) {
        this.logger.warn('Circuit breaker is open for Worker Service gamification', context);
        return null;
      }

      this.logger.info('Successfully updated gamification in Worker Service', {
        userId: request.userId,
        action: request.action,
        newPoints: result.newPoints,
        newLevel: result.newLevel,
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to update gamification in Worker Service', error as Error, context);
      return null;
    }
  }

  /**
   * Health check for Worker Service
   * Returns true if service is healthy, false otherwise
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.get('/api/health', {
        timeout: 5000,
      });

      this.logger.debug('Worker Service health check passed');
      return response.status === 200;
    } catch (error) {
      this.logger.warn('Worker Service health check failed', error as Error);
      return false;
    }
  }
}

/**
 * Singleton instance of Worker Service Client
 */
let workerServiceClientInstance: WorkerServiceClient | null = null;

export function getWorkerServiceClient(): WorkerServiceClient {
  if (!workerServiceClientInstance) {
    workerServiceClientInstance = new WorkerServiceClient();
  }
  return workerServiceClientInstance;
}

export default WorkerServiceClient;
