/**
 * Circuit Breaker Pattern Implementation
 * Implements circuit breaker with open/closed/half-open states
 * Opens after 5 consecutive failures, closes after successful recovery
 */

import Logger from './logger';

export enum CircuitBreakerState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN',
}

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  successThreshold?: number;
  timeout?: number;
  name?: string;
}

export interface CircuitBreakerStatus {
  state: CircuitBreakerState;
  failureCount: number;
  successCount: number;
  lastFailureTime?: number;
  nextRetryTime?: number;
}

/**
 * Default circuit breaker configuration
 */
const DEFAULT_FAILURE_THRESHOLD = 5; // Open after 5 consecutive failures
const DEFAULT_SUCCESS_THRESHOLD = 2; // Close after 2 consecutive successes in half-open state
const DEFAULT_TIMEOUT_MS = 60000; // 60 seconds before attempting recovery

/**
 * Circuit Breaker
 * Prevents cascading failures by stopping requests to failing services
 */
export class CircuitBreaker {
  private logger: Logger;
  private state: CircuitBreakerState = CircuitBreakerState.CLOSED;
  private failureCount: number = 0;
  private successCount: number = 0;
  private lastFailureTime?: number;
  private nextRetryTime?: number;
  private failureThreshold: number;
  private successThreshold: number;
  private timeout: number;
  private name: string;

  constructor(options?: CircuitBreakerOptions) {
    this.name = options?.name ?? 'CircuitBreaker';
    this.logger = new Logger(`CircuitBreaker[${this.name}]`);
    this.failureThreshold = options?.failureThreshold ?? DEFAULT_FAILURE_THRESHOLD;
    this.successThreshold = options?.successThreshold ?? DEFAULT_SUCCESS_THRESHOLD;
    this.timeout = options?.timeout ?? DEFAULT_TIMEOUT_MS;

    this.logger.info('Circuit breaker initialized', {
      name: this.name,
      failureThreshold: this.failureThreshold,
      successThreshold: this.successThreshold,
      timeoutMs: this.timeout,
    });
  }

  /**
   * Execute a function with circuit breaker protection
   * @param fn - Async function to execute
   * @param context - Context for logging
   * @returns Result of the function or null if circuit is open
   */
  async execute<T>(
    fn: () => Promise<T>,
    context?: Record<string, any>
  ): Promise<T | null> {
    // Check if circuit should transition to half-open
    this.checkHalfOpenTransition();

    // If circuit is open, reject the request
    if (this.state === CircuitBreakerState.OPEN) {
      this.logger.warn('Circuit breaker is OPEN, rejecting request', {
        ...context,
        nextRetryTime: this.nextRetryTime,
      });
      return null;
    }

    try {
      const result = await fn();

      // Record success
      this.recordSuccess();

      this.logger.debug('Operation succeeded', {
        ...context,
        state: this.state,
        failureCount: this.failureCount,
        successCount: this.successCount,
      });

      return result;
    } catch (error) {
      // Record failure
      this.recordFailure();

      this.logger.warn('Operation failed', {
        ...context,
        state: this.state,
        failureCount: this.failureCount,
        error: error instanceof Error ? error.message : String(error),
      });

      throw error;
    }
  }

  /**
   * Record a successful operation
   */
  private recordSuccess(): void {
    this.failureCount = 0;

    if (this.state === CircuitBreakerState.HALF_OPEN) {
      this.successCount++;

      if (this.successCount >= this.successThreshold) {
        this.transitionToClosed();
      }
    } else if (this.state === CircuitBreakerState.CLOSED) {
      this.successCount = 0;
    }
  }

  /**
   * Record a failed operation
   */
  private recordFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    this.successCount = 0;

    if (this.state === CircuitBreakerState.CLOSED && this.failureCount >= this.failureThreshold) {
      this.transitionToOpen();
    } else if (this.state === CircuitBreakerState.HALF_OPEN) {
      this.transitionToOpen();
    }
  }

  /**
   * Check if circuit should transition to half-open
   */
  private checkHalfOpenTransition(): void {
    if (this.state === CircuitBreakerState.OPEN && this.nextRetryTime) {
      if (Date.now() >= this.nextRetryTime) {
        this.transitionToHalfOpen();
      }
    }
  }

  /**
   * Transition to CLOSED state
   */
  private transitionToClosed(): void {
    this.logger.info('Circuit breaker transitioning to CLOSED', {
      name: this.name,
      failureCount: this.failureCount,
      successCount: this.successCount,
    });

    this.state = CircuitBreakerState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = undefined;
    this.nextRetryTime = undefined;
  }

  /**
   * Transition to OPEN state
   */
  private transitionToOpen(): void {
    this.logger.warn('Circuit breaker transitioning to OPEN', {
      name: this.name,
      failureCount: this.failureCount,
      timeoutMs: this.timeout,
    });

    this.state = CircuitBreakerState.OPEN;
    this.nextRetryTime = Date.now() + this.timeout;
    this.successCount = 0;
  }

  /**
   * Transition to HALF_OPEN state
   */
  private transitionToHalfOpen(): void {
    this.logger.info('Circuit breaker transitioning to HALF_OPEN', {
      name: this.name,
      failureCount: this.failureCount,
    });

    this.state = CircuitBreakerState.HALF_OPEN;
    this.failureCount = 0;
    this.successCount = 0;
  }

  /**
   * Get current circuit breaker status
   */
  getStatus(): CircuitBreakerStatus {
    this.checkHalfOpenTransition();
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
      nextRetryTime: this.nextRetryTime,
    };
  }

  /**
   * Reset circuit breaker to closed state
   */
  reset(): void {
    this.logger.info('Circuit breaker reset', { name: this.name });

    this.state = CircuitBreakerState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = undefined;
    this.nextRetryTime = undefined;
  }
}

/**
 * Circuit Breaker Manager
 * Manages multiple circuit breakers for different services
 */
export class CircuitBreakerManager {
  private logger: Logger;
  private breakers: Map<string, CircuitBreaker> = new Map();

  constructor() {
    this.logger = new Logger('CircuitBreakerManager');
  }

  /**
   * Get or create a circuit breaker for a service
   */
  getBreaker(name: string, options?: CircuitBreakerOptions): CircuitBreaker {
    if (!this.breakers.has(name)) {
      this.breakers.set(name, new CircuitBreaker({ ...options, name }));
    }
    return this.breakers.get(name)!;
  }

  /**
   * Get status of all circuit breakers
   */
  getAllStatus(): Record<string, CircuitBreakerStatus> {
    const status: Record<string, CircuitBreakerStatus> = {};

    for (const [name, breaker] of this.breakers) {
      status[name] = breaker.getStatus();
    }

    return status;
  }

  /**
   * Reset all circuit breakers
   */
  resetAll(): void {
    this.logger.info('Resetting all circuit breakers');

    for (const breaker of this.breakers.values()) {
      breaker.reset();
    }
  }
}

/**
 * Singleton instance of Circuit Breaker Manager
 */
let circuitBreakerManagerInstance: CircuitBreakerManager | null = null;

export function getCircuitBreakerManager(): CircuitBreakerManager {
  if (!circuitBreakerManagerInstance) {
    circuitBreakerManagerInstance = new CircuitBreakerManager();
  }
  return circuitBreakerManagerInstance;
}

export default CircuitBreaker;
