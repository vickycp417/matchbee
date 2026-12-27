import { logger } from '../../../utils/logger';

export interface ErrorContext {
  userId?: string;
  operation: string;
  service: string;
  mode?: string;
  additionalData?: any;
}

export interface FallbackResult<T> {
  success: boolean;
  data?: T;
  fallbackUsed: boolean;
  originalError?: string;
  fallbackMethod?: string;
}

export interface CircuitBreakerState {
  failures: number;
  lastFailureTime: number;
  state: 'closed' | 'open' | 'half-open';
  nextAttemptTime: number;
}

export class ErrorHandlingService {
  private static circuitBreakers = new Map<string, CircuitBreakerState>();
  private static readonly FAILURE_THRESHOLD = 5;
  private static readonly TIMEOUT_DURATION = 60000; // 1 minute
  private static readonly HALF_OPEN_MAX_CALLS = 3;

  /**
   * Execute operation with comprehensive error handling and fallback
   */
  static async executeWithFallback<T>(
    primaryOperation: () => Promise<T>,
    fallbackOperation: () => Promise<T>,
    context: ErrorContext
  ): Promise<FallbackResult<T>> {
    const circuitKey = `${context.service}_${context.operation}`;

    try {
      // Check circuit breaker
      if (this.isCircuitOpen(circuitKey)) {
        logger.warn(`Circuit breaker open for ${circuitKey}, using fallback immediately`);
        return await this.executeFallback(fallbackOperation, context);
      }

      // Try primary operation
      const result = await this.executeWithTimeout(primaryOperation, 10000); // 10 second timeout

      // Reset circuit breaker on success
      this.resetCircuitBreaker(circuitKey);

      return {
        success: true,
        data: result,
        fallbackUsed: false
      };

    } catch (error) {
      // Record failure in circuit breaker
      this.recordFailure(circuitKey);

      // Log error with context
      this.logError(error, context);

      // Execute fallback
      return await this.executeFallback(fallbackOperation, context);
    }
  }

  /**
   * Execute operation with timeout
   */
  private static async executeWithTimeout<T>(
    operation: () => Promise<T>,
    timeoutMs: number
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new Error(`Operation timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      operation()
        .then(result => {
          clearTimeout(timeoutId);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timeoutId);
          reject(error);
        });
    });
  }

  /**
   * Execute fallback operation
   */
  private static async executeFallback<T>(
    fallbackOperation: () => Promise<T>,
    context: ErrorContext
  ): Promise<FallbackResult<T>> {
    try {
      const fallbackResult = await fallbackOperation();

      logger.info(`Fallback successful for ${context.service}.${context.operation}`);

      return {
        success: true,
        data: fallbackResult,
        fallbackUsed: true,
        fallbackMethod: 'traditional_service'
      };
    } catch (fallbackError) {
      logger.error(`Fallback failed for ${context.service}.${context.operation}:`, fallbackError);

      return {
        success: false,
        fallbackUsed: true,
        originalError: 'Both primary and fallback operations failed',
        fallbackMethod: 'traditional_service'
      };
    }
  }

  /**
   * AI service specific error handling with graceful degradation
   */
  static async handleAIServiceError<T>(
    aiOperation: () => Promise<T>,
    traditionalOperation: () => Promise<T>,
    context: ErrorContext
  ): Promise<FallbackResult<T>> {
    return this.executeWithFallback(
      aiOperation,
      traditionalOperation,
      { ...context, service: 'ai_service' }
    );
  }

  /**
   * Face recognition error handling
   */
  static async handleFaceRecognitionError<T>(
    faceOperation: () => Promise<T>,
    profileBasedOperation: () => Promise<T>,
    context: ErrorContext
  ): Promise<FallbackResult<T>> {
    return this.executeWithFallback(
      faceOperation,
      profileBasedOperation,
      { ...context, service: 'face_recognition' }
    );
  }

  /**
   * Cache error handling
   */
  static async handleCacheError<T>(
    cacheOperation: () => Promise<T>,
    directOperation: () => Promise<T>,
    context: ErrorContext
  ): Promise<FallbackResult<T>> {
    return this.executeWithFallback(
      cacheOperation,
      directOperation,
      { ...context, service: 'cache_service' }
    );
  }

  /**
   * Notification error handling with retry logic
   */
  static async handleNotificationError(
    notificationOperation: () => Promise<any>,
    context: ErrorContext,
    maxRetries: number = 3
  ): Promise<FallbackResult<any>> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const result = await notificationOperation();

        if (attempt > 1) {
          logger.info(`Notification succeeded on attempt ${attempt} for ${context.operation}`);
        }

        return {
          success: true,
          data: result,
          fallbackUsed: false
        };
      } catch (error) {
        lastError = error as Error;

        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          logger.warn(`Notification attempt ${attempt} failed, retrying in ${delay}ms`);
          await this.delay(delay);
        }
      }
    }

    // All retries failed, queue for later delivery
    logger.error(`All notification attempts failed for ${context.operation}:`, lastError);

    try {
      await this.queueNotificationForLater(context);
      return {
        success: true,
        data: { queued: true },
        fallbackUsed: true,
        fallbackMethod: 'queued_delivery'
      };
    } catch (queueError) {
      return {
        success: false,
        fallbackUsed: true,
        originalError: `Notification failed and could not be queued: ${lastError?.message}`
      };
    }
  }

  /**
   * Database error handling
   */
  static async handleDatabaseError<T>(
    dbOperation: () => Promise<T>,
    context: ErrorContext,
    maxRetries: number = 2
  ): Promise<FallbackResult<T>> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const result = await dbOperation();
        return {
          success: true,
          data: result,
          fallbackUsed: false
        };
      } catch (error) {
        lastError = error as Error;

        if (attempt < maxRetries && this.isRetryableError(error)) {
          const delay = attempt * 1000; // Linear backoff for DB
          logger.warn(`Database operation attempt ${attempt} failed, retrying in ${delay}ms`);
          await this.delay(delay);
        } else {
          break;
        }
      }
    }

    logger.error(`Database operation failed after ${maxRetries} attempts:`, lastError);

    return {
      success: false,
      fallbackUsed: false,
      originalError: lastError?.message || 'Database operation failed'
    };
  }

  /**
   * External service error handling
   */
  static async handleExternalServiceError<T>(
    serviceOperation: () => Promise<T>,
    context: ErrorContext & { serviceName: string }
  ): Promise<FallbackResult<T>> {
    const circuitKey = `external_${context.serviceName}`;

    if (this.isCircuitOpen(circuitKey)) {
      logger.warn(`Circuit breaker open for external service ${context.serviceName}`);
      return {
        success: false,
        fallbackUsed: false,
        originalError: `External service ${context.serviceName} is currently unavailable`
      };
    }

    try {
      const result = await this.executeWithTimeout(serviceOperation, 15000); // 15 second timeout
      this.resetCircuitBreaker(circuitKey);

      return {
        success: true,
        data: result,
        fallbackUsed: false
      };
    } catch (error) {
      this.recordFailure(circuitKey);
      this.logError(error, context);

      return {
        success: false,
        fallbackUsed: false,
        originalError: `External service ${context.serviceName} failed: ${(error as Error).message}`
      };
    }
  }

  /**
   * Sanitize error for logging (remove sensitive data)
   */
  static sanitizeError(error: any, context: ErrorContext): any {
    const sanitized: any = {
      message: error.message || 'Unknown error',
      stack: error.stack,
      name: error.name,
      code: error.code,
      operation: context.operation,
      service: context.service,
      mode: context.mode,
      timestamp: new Date().toISOString()
    };

    // Remove sensitive data
    if (context.additionalData) {
      const sanitizedData = { ...context.additionalData };
      delete sanitizedData.password;
      delete sanitizedData.token;
      delete sanitizedData.apiKey;
      delete sanitizedData.secret;

      // Remove PII
      if (sanitizedData.email) {
        sanitizedData.email = this.maskEmail(sanitizedData.email);
      }
      if (sanitizedData.phone) {
        sanitizedData.phone = this.maskPhone(sanitizedData.phone);
      }

      sanitized.additionalData = sanitizedData;
    }

    return sanitized;
  }

  /**
   * Log error with proper sanitization
   */
  private static logError(error: any, context: ErrorContext): void {
    const sanitizedError = this.sanitizeError(error, context);

    logger.error(`Error in ${context.service}.${context.operation}:`, {
      error: sanitizedError,
      userId: context.userId ? this.maskUserId(context.userId) : undefined
    });
  }

  /**
   * Circuit breaker implementation
   */
  private static isCircuitOpen(key: string): boolean {
    const state = this.circuitBreakers.get(key);
    if (!state) return false;

    const now = Date.now();

    if (state.state === 'open') {
      if (now >= state.nextAttemptTime) {
        state.state = 'half-open';
        state.failures = 0;
        return false;
      }
      return true;
    }

    return false;
  }

  private static recordFailure(key: string): void {
    const state = this.circuitBreakers.get(key) || {
      failures: 0,
      lastFailureTime: 0,
      state: 'closed' as const,
      nextAttemptTime: 0
    };

    state.failures++;
    state.lastFailureTime = Date.now();

    if (state.failures >= this.FAILURE_THRESHOLD) {
      state.state = 'open';
      state.nextAttemptTime = Date.now() + this.TIMEOUT_DURATION;
      logger.warn(`Circuit breaker opened for ${key} after ${state.failures} failures`);
    }

    this.circuitBreakers.set(key, state);
  }

  private static resetCircuitBreaker(key: string): void {
    const state = this.circuitBreakers.get(key);
    if (state) {
      state.failures = 0;
      state.state = 'closed';
      state.nextAttemptTime = 0;
    }
  }

  /**
   * Utility methods
   */
  private static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private static isRetryableError(error: any): boolean {
    // Define retryable error conditions
    const retryableErrors = [
      'ECONNRESET',
      'ETIMEDOUT',
      'ENOTFOUND',
      'MongoNetworkError',
      'MongoTimeoutError'
    ];

    return retryableErrors.some(errorType =>
      error.code === errorType ||
      error.name === errorType ||
      error.message?.includes(errorType)
    );
  }

  private static async queueNotificationForLater(context: ErrorContext): Promise<void> {
    // In a real implementation, this would use a job queue like Bull or Agenda
    logger.info(`Queuing notification for later delivery: ${context.operation}`);

    // For now, we'll just log it. In production, implement proper queuing
    const queueData = {
      operation: context.operation,
      userId: context.userId,
      timestamp: new Date().toISOString(),
      retryAfter: new Date(Date.now() + 5 * 60 * 1000).toISOString() // 5 minutes
    };

    logger.info('Notification queued:', queueData);
  }

  private static maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    const maskedLocal = local.length > 2 ?
      local.substring(0, 2) + '*'.repeat(local.length - 2) :
      local;
    return `${maskedLocal}@${domain}`;
  }

  private static maskPhone(phone: string): string {
    return phone.length > 4 ?
      '*'.repeat(phone.length - 4) + phone.slice(-4) :
      phone;
  }

  private static maskUserId(userId: string): string {
    return userId.length > 8 ?
      userId.substring(0, 4) + '*'.repeat(4) + userId.slice(-4) :
      userId;
  }

  /**
   * Get circuit breaker status for monitoring
   */
  static getCircuitBreakerStatus(): { [key: string]: CircuitBreakerState } {
    const status: { [key: string]: CircuitBreakerState } = {};

    this.circuitBreakers.forEach((state, key) => {
      status[key] = { ...state };
    });

    return status;
  }

  /**
   * Reset all circuit breakers (for testing or emergency)
   */
  static resetAllCircuitBreakers(): void {
    this.circuitBreakers.clear();
    logger.info('All circuit breakers reset');
  }

  /**
   * Health check for error handling service
   */
  static getHealthStatus(): {
    status: 'healthy' | 'degraded' | 'unhealthy';
    openCircuits: string[];
    totalCircuits: number;
  } {
    const openCircuits: string[] = [];
    let totalCircuits = 0;

    this.circuitBreakers.forEach((state, key) => {
      totalCircuits++;
      if (state.state === 'open') {
        openCircuits.push(key);
      }
    });

    let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';

    if (openCircuits.length > 0) {
      status = openCircuits.length > totalCircuits * 0.5 ? 'unhealthy' : 'degraded';
    }

    return {
      status,
      openCircuits,
      totalCircuits
    };
  }
}