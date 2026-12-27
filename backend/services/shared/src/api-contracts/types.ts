/**
 * Shared types for inter-service communication
 */

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  skip?: number;
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
}

export interface UserContext {
  userId: string;
  mode?: string;
  permissions?: string[];
}

export interface ServiceRequestContext {
  userId: string;
  requestId: string;
  timestamp: number;
}
