/**
 * Retry Handler with Exponential Backoff
 * Implements retry logic with exponential backoff for failed operations
 * Backoff: 1s, 2s, 4s (max 3 retries)
 */

import Logger from './logger';

export interface RetryOptions {
  maxRetries?: number;
  backoffMs?: number[];
  timeout?: number;
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: Error;
  attempts: number;
  totalDurationMs: number;
}

/**
 * Default retry configuration
 * Backoff: 1s, 2s, 4s (max 3 retries)
 */
const DEFAULT_BACKOFF_MS = [1000, 2000, 4000];
const DEFAULT_MAX_RETRIES = 3;

/**
 * Retry Handler
 * Executes an async function with exponential backoff retry logic
 */
export class RetryHandler {
  private logger: Logger;
  private maxRetries: number;
  private backoffMs: number[];

  constructor(options?: RetryOptions) {
    this.logger = new Logger('RetryHandler');
    this.maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.backoffMs = options?.backoffMs ?? DEFAULT_BACKOFF_MS;

    if (this.backoffMs.length < this.maxRetries) {
      this.logger.warn(
        `Backoff array length (${this.backoffMs.length}) is less than maxRetries (${this.maxRetries}). ` +
          `Will use last backoff value for remaining retries.`
      );
    }
  }

  /**
   * Execute an async function with retry logic
   * @param fn - Async function to execute
   * @param context - Context for logging (e.g., operation name, userId)
   * @returns RetryResult with success status, data, error, attempts, and total duration
   */
  async execute<T>(
    fn: () => Promise<T>,
    context?: Record<string, any>
  ): Promise<RetryResult<T>> {
    const startTime = Date.now();
    let lastError: Error | null = null;
    let attempts = 0;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      attempts = attempt + 1;

      try {
        this.logger.debug(`Executing operation (attempt ${attempts}/${this.maxRetries + 1})`, context);

        const data = await fn();

        const totalDurationMs = Date.now() - startTime;
        this.logger.info(`Operation succeeded on attempt ${attempts}`, {
          ...context,
          attempts,
          totalDurationMs,
        });

        return {
          success: true,
          data,
          attempts,
          totalDurationMs,
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt < this.maxRetries) {
          // Calculate backoff delay
          const backoffIndex = Math.min(attempt, this.backoffMs.length - 1);
          const delayMs = this.backoffMs[backoffIndex];

          this.logger.warn(
            `Operation failed on attempt ${attempts}, retrying in ${delayMs}ms`,
            {
              ...context,
              attempt,
              error: lastError.message,
              delayMs,
            }
          );

          // Wait before retrying
          await this.sleep(delayMs);
        } else {
          this.logger.error(
            `Operation failed after ${attempts} attempts`,
            lastError,
            context
          );
        }
      }
    }

    const totalDurationMs = Date.now() - startTime;
    return {
      success: false,
      error: lastError || new Error('Unknown error'),
      attempts,
      totalDurationMs,
    };
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/**
 * Singleton instance of Retry Handler
 */
let retryHandlerInstance: RetryHandler | null = null;

export function getRetryHandler(options?: RetryOptions): RetryHandler {
  if (!retryHandlerInstance) {
    retryHandlerInstance = new RetryHandler(options);
  }
  return retryHandlerInstance;
}

export default RetryHandler;
