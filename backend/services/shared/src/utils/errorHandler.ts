import { Response } from 'express';
import logger from './logger';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public isOperational: boolean = true
  ) {
    super(message);
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export interface ErrorResponse {
  success: false;
  error: string;
  message: string;
  statusCode: number;
  retryable?: boolean;
  retryAfter?: number;
}

/**
 * Handle errors and send appropriate response
 */
export function handleError(err: Error | AppError, res: Response): void {
  if (err instanceof AppError) {
    logger.error(`AppError: ${err.message}`, {
      statusCode: err.statusCode,
      isOperational: err.isOperational,
    });

    const response: ErrorResponse = {
      success: false,
      error: err.message.split(' ')[0] || 'ERROR',
      message: err.message,
      statusCode: err.statusCode,
    };

    res.status(err.statusCode).json(response);
  } else {
    logger.error(`Unexpected error: ${err.message}`, { stack: err.stack });

    const response: ErrorResponse = {
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      statusCode: 500,
    };

    res.status(500).json(response);
  }
}

/**
 * Common error factory functions
 */
export const Errors = {
  unauthorized: () =>
    new AppError(401, 'UNAUTHORIZED: Invalid or missing authentication'),
  forbidden: () => new AppError(403, 'FORBIDDEN: Access denied'),
  notFound: (resource: string) =>
    new AppError(404, `NOT_FOUND: ${resource} not found`),
  badRequest: (message: string) => new AppError(400, `BAD_REQUEST: ${message}`),
  conflict: (message: string) => new AppError(409, `CONFLICT: ${message}`),
  serviceUnavailable: (service: string) =>
    new AppError(503, `SERVICE_UNAVAILABLE: ${service} is temporarily unavailable`, true),
  internalError: (message: string) =>
    new AppError(500, `INTERNAL_ERROR: ${message}`, false),
};
