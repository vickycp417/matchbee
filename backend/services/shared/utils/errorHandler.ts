/**
 * Error handling utility for consistent error responses across services
 */

export enum ErrorCode {
  // Client errors (4xx)
  BAD_REQUEST = 'BAD_REQUEST',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  VALIDATION_ERROR = 'VALIDATION_ERROR',

  // Server errors (5xx)
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  DATABASE_ERROR = 'DATABASE_ERROR',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
}

export interface ErrorResponse {
  success: false;
  error: ErrorCode;
  message: string;
  details?: any;
  retryable?: boolean;
  retryAfter?: number;
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly retryable: boolean;
  public readonly retryAfter?: number;
  public readonly details?: any;

  constructor(
    message: string,
    code: ErrorCode = ErrorCode.INTERNAL_ERROR,
    statusCode: number = 500,
    retryable: boolean = false,
    retryAfter?: number,
    details?: any
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
    this.retryAfter = retryAfter;
    this.details = details;

    Object.setPrototypeOf(this, AppError.prototype);
  }

  toJSON(): ErrorResponse {
    return {
      success: false,
      error: this.code,
      message: this.message,
      details: this.details,
      retryable: this.retryable,
      retryAfter: this.retryAfter,
    };
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: any) {
    super(message, ErrorCode.VALIDATION_ERROR, 400, false, undefined, details);
    this.name = 'ValidationError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, ErrorCode.UNAUTHORIZED, 401, false);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, ErrorCode.FORBIDDEN, 403, false);
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Not found') {
    super(message, ErrorCode.NOT_FOUND, 404, false);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Conflict') {
    super(message, ErrorCode.CONFLICT, 409, false);
    this.name = 'ConflictError';
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message: string = 'Service unavailable', retryAfter: number = 5) {
    super(message, ErrorCode.SERVICE_UNAVAILABLE, 503, true, retryAfter);
    this.name = 'ServiceUnavailableError';
  }
}

export class DatabaseError extends AppError {
  constructor(message: string = 'Database error', retryable: boolean = true) {
    super(message, ErrorCode.DATABASE_ERROR, 500, retryable, retryable ? 5 : undefined);
    this.name = 'DatabaseError';
  }
}

export class ExternalServiceError extends AppError {
  constructor(message: string = 'External service error', retryable: boolean = true, retryAfter: number = 5) {
    super(message, ErrorCode.EXTERNAL_SERVICE_ERROR, 503, retryable, retryAfter);
    this.name = 'ExternalServiceError';
  }
}

export function isAppError(error: any): error is AppError {
  return error instanceof AppError;
}

export function getErrorResponse(error: any): ErrorResponse {
  if (isAppError(error)) {
    return error.toJSON();
  }

  if (error instanceof Error) {
    return {
      success: false,
      error: ErrorCode.INTERNAL_ERROR,
      message: 'An unexpected error occurred',
      retryable: false,
    };
  }

  return {
    success: false,
    error: ErrorCode.INTERNAL_ERROR,
    message: 'An unexpected error occurred',
    retryable: false,
  };
}

export function getStatusCode(error: any): number {
  if (isAppError(error)) {
    return error.statusCode;
  }
  return 500;
}
