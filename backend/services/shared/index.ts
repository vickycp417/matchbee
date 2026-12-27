/**
 * Shared utilities and API contracts for all microservices
 */

// Export logger
export { default as Logger, LogLevel, type LogContext } from './utils/logger';

// Export JWT handler
export { JWTHandler, type UserTokenPayload, type ServiceTokenPayload, type TokenPayload } from './utils/jwt';

// Export error handling
export {
  AppError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ServiceUnavailableError,
  DatabaseError,
  ExternalServiceError,
  ErrorCode,
  isAppError,
  getErrorResponse,
  getStatusCode,
  type ErrorResponse,
} from './utils/errorHandler';

// Export API contract types
export * from './api-contracts/types';

// Export Core API → AI Service contracts
export { CoreAIContracts, buildAIServiceUrl, getAIServiceMethod, type GetRecommendationsRequest, type GetRecommendationsResponse, type AnalyzePhotosRequest, type AnalyzePhotosResponse, type AnalyzeFacesRequest, type AnalyzeFacesResponse, type GetDiscoveryCategoriesResponse } from './api-contracts/core-ai';

// Export Core API → Worker Service contracts
export {
  CoreWorkerContracts,
  buildWorkerServiceUrl,
  getWorkerServiceMethod,
  isWorkerServiceEndpointAsync,
  type RecordSwipeEventRequest,
  type RecordSwipeEventResponse,
  type RecordMatchEventRequest,
  type RecordMatchEventResponse,
  type QueueNotificationRequest,
  type QueueNotificationResponse,
  type UpdateGamificationRequest,
  type UpdateGamificationResponse,
  type RetryJobRequest,
  type RetryJobResponse,
  type JobStatusResponse,
} from './api-contracts/core-worker';
