/**
 * Encrypted API wrapper that automatically handles encryption/decryption
 * This provides a seamless interface for making encrypted API calls
 */

import { ApiEncryptionClient, ApiClientConfig } from './apiEncryptionClient';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  metadata?: {
    timestamp: number;
    requestId?: string;
    encrypted: boolean;
  };
}

export interface RequestOptions {
  headers?: Record<string, string>;
  timeout?: number;
  retries?: number;
  skipEncryption?: boolean;
  skipAuth?: boolean;
}

export class EncryptedApiWrapper {
  private client: ApiEncryptionClient;
  private baseUrl: string;
  private defaultHeaders: Record<string, string> = {};
  private authToken?: string;

  constructor(config: {
    baseUrl: string;
    apiKey?: string;
    authToken?: string;
    encryptionConfig?: Partial<ApiClientConfig>;
  }) {
    this.baseUrl = config.baseUrl.replace(/\/$/, ''); // Remove trailing slash
    this.authToken = config.authToken;

    this.client = new ApiEncryptionClient({
      baseUrl: this.baseUrl,
      ...config.encryptionConfig
    });

    // Set default headers
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };

    if (config.authToken) {
      this.defaultHeaders['Authorization'] = `Bearer ${config.authToken}`;
    }
  }

  /**
   * Initialize the encrypted API wrapper
   */
  async initialize(): Promise<void> {
    // Client is ready to use immediately, no initialization needed
  }

  /**
   * Make a GET request
   */
  async get<T = any>(endpoint: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.makeRequest<T>('GET', endpoint, undefined, options);
  }

  /**
   * Make a POST request
   */
  async post<T = any>(endpoint: string, data?: any, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.makeRequest<T>('POST', endpoint, data, options);
  }

  /**
   * Make a PUT request
   */
  async put<T = any>(endpoint: string, data?: any, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.makeRequest<T>('PUT', endpoint, data, options);
  }

  /**
   * Make a PATCH request
   */
  async patch<T = any>(endpoint: string, data?: any, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.makeRequest<T>('PATCH', endpoint, data, options);
  }

  /**
   * Make a DELETE request
   */
  async delete<T = any>(endpoint: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.makeRequest<T>('DELETE', endpoint, undefined, options);
  }

  /**
   * Upload a file with encryption
   */
  async uploadFile<T = any>(
    endpoint: string,
    file: File | Blob,
    options: RequestOptions & {
      fieldName?: string;
      additionalData?: Record<string, any>;
    } = {}
  ): Promise<ApiResponse<T>> {
    try {
      const formData = new FormData();
      formData.append(options.fieldName || 'file', file);

      if (options.additionalData) {
        for (const [key, value] of Object.entries(options.additionalData)) {
          formData.append(key, typeof value === 'string' ? value : JSON.stringify(value));
        }
      }

      const headers = this.buildHeaders(options, false); // Don't set Content-Type for FormData
      delete headers['Content-Type']; // Let browser set it with boundary

      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        method: 'POST',
        headers,
        body: formData
      });

      return this.handleResponse<T>(response, false); // File uploads typically aren't encrypted

    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Set authentication token
   */
  setAuthToken(token: string): void {
    this.authToken = token;
    this.defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  /**
   * Remove authentication token
   */
  clearAuthToken(): void {
    this.authToken = undefined;
    delete this.defaultHeaders['Authorization'];
  }

  /**
   * Set default header
   */
  setDefaultHeader(key: string, value: string): void {
    this.defaultHeaders[key] = value;
  }

  /**
   * Remove default header
   */
  removeDefaultHeader(key: string): void {
    delete this.defaultHeaders[key];
  }

  /**
   * Get client statistics
   */
  getStats(): any {
    return {
      config: this.client.getConfig(),
      availableKeys: this.client.getAvailableKeys()
    };
  }

  /**
   * Make a generic HTTP request with encryption
   */
  private async makeRequest<T>(
    method: string,
    endpoint: string,
    data?: any,
    options: RequestOptions = {}
  ): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.request<any>({
        endpoint,
        method: method as 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH',
        data,
        headers: this.buildHeaders(options),
        skipEncryption: options.skipEncryption
      });

      return this.normalizeResponse<T>(response, !options.skipEncryption);

    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Build request headers
   */
  private buildHeaders(options: RequestOptions, includeContentType = true): Record<string, string> {
    const headers: Record<string, string> = { ...this.defaultHeaders };

    if (!includeContentType) {
      delete headers['Content-Type'];
    }

    if (options.headers) {
      Object.assign(headers, options.headers);
    }

    if (options.skipAuth) {
      delete headers['Authorization'];
    }

    return headers;
  }

  /**
   * Handle HTTP response
   */
  private async handleResponse<T>(response: Response, wasEncrypted: boolean): Promise<ApiResponse<T>> {
    try {
      const data = await response.json();
      return this.normalizeResponse<T>(data, wasEncrypted);
    } catch (error) {
      if (response.ok) {
        // Response was successful but not JSON
        return {
          success: true,
          data: response.statusText as any,
          metadata: {
            timestamp: Date.now(),
            encrypted: wasEncrypted
          }
        };
      } else {
        return {
          success: false,
          error: {
            code: `HTTP_${response.status}`,
            message: response.statusText || 'Request failed'
          },
          metadata: {
            timestamp: Date.now(),
            encrypted: wasEncrypted
          }
        };
      }
    }
  }

  /**
   * Normalize API response format
   */
  private normalizeResponse<T>(responseData: any, wasEncrypted: boolean): ApiResponse<T> {
    // If response is already in our standard format
    if (responseData && typeof responseData === 'object' && 'success' in responseData) {
      return {
        ...responseData,
        metadata: {
          timestamp: Date.now(),
          encrypted: wasEncrypted,
          ...responseData.metadata
        }
      };
    }

    // If response has an error field
    if (responseData && responseData.error) {
      return {
        success: false,
        error: responseData.error,
        metadata: {
          timestamp: Date.now(),
          encrypted: wasEncrypted
        }
      };
    }

    // Assume successful response
    return {
      success: true,
      data: responseData,
      metadata: {
        timestamp: Date.now(),
        encrypted: wasEncrypted
      }
    };
  }

  /**
   * Handle request errors
   */
  private handleError(error: any): ApiResponse<never> {
    console.error('API request failed:', error);

    let errorCode = 'UNKNOWN_ERROR';
    let errorMessage = 'An unknown error occurred';

    if (error instanceof Error) {
      errorMessage = error.message;
      
      if (error.name === 'AbortError') {
        errorCode = 'REQUEST_TIMEOUT';
        errorMessage = 'Request timed out';
      } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
        errorCode = 'NETWORK_ERROR';
        errorMessage = 'Network error - please check your connection';
      } else if (error.message.includes('encryption') || error.message.includes('decrypt')) {
        errorCode = 'ENCRYPTION_ERROR';
      }
    }

    return {
      success: false,
      error: {
        code: errorCode,
        message: errorMessage,
        details: error
      },
      metadata: {
        timestamp: Date.now(),
        encrypted: false
      }
    };
  }
}

// Convenience factory functions
export const createEncryptedApi = (config: {
  baseUrl: string;
  apiKey?: string;
  authToken?: string;
  encryptionConfig?: Partial<ApiClientConfig>;
}) => {
  return new EncryptedApiWrapper(config);
};

// Pre-configured API clients for different environments
export const createDevelopmentApi = (authToken?: string) => {
  return new EncryptedApiWrapper({
    baseUrl: 'http://localhost:3000',
    authToken,
    encryptionConfig: {
      timeout: 10000
    }
  });
};

export const createProductionApi = (authToken?: string, apiKey?: string) => {
  return new EncryptedApiWrapper({
    baseUrl: process.env.REACT_APP_API_URL || 'https://api.datingapp.com',
    authToken,
    apiKey,
    encryptionConfig: {
      enableEncryption: true,
      timeout: 30000,
      retryAttempts: 3
    }
  });
};

// Type-safe API method builders
export class TypedApiBuilder<T> {
  constructor(private wrapper: EncryptedApiWrapper, private basePath: string = '') {}

  /**
   * Create a typed GET method
   */
  get<R = T>(path: string = '') {
    return (options?: RequestOptions) => 
      this.wrapper.get<R>(`${this.basePath}${path}`, options);
  }

  /**
   * Create a typed POST method
   */
  post<D = any, R = T>(path: string = '') {
    return (data?: D, options?: RequestOptions) => 
      this.wrapper.post<R>(`${this.basePath}${path}`, data, options);
  }

  /**
   * Create a typed PUT method
   */
  put<D = any, R = T>(path: string = '') {
    return (data?: D, options?: RequestOptions) => 
      this.wrapper.put<R>(`${this.basePath}${path}`, data, options);
  }

  /**
   * Create a typed PATCH method
   */
  patch<D = any, R = T>(path: string = '') {
    return (data?: D, options?: RequestOptions) => 
      this.wrapper.patch<R>(`${this.basePath}${path}`, data, options);
  }

  /**
   * Create a typed DELETE method
   */
  delete<R = T>(path: string = '') {
    return (options?: RequestOptions) => 
      this.wrapper.delete<R>(`${this.basePath}${path}`, options);
  }

  /**
   * Create a nested API builder
   */
  nested<U>(path: string): TypedApiBuilder<U> {
    return new TypedApiBuilder<U>(this.wrapper, `${this.basePath}${path}`);
  }
}

// Example usage types for the dating app
export interface User {
  id: string;
  name: string;
  email: string;
  profilePicture?: string;
}

export interface Match {
  id: string;
  users: User[];
  createdAt: string;
  status: 'active' | 'expired' | 'blocked';
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  messageType: 'text' | 'image' | 'voice';
  timestamp: string;
}

// Example typed API builders
export const createUserApi = (wrapper: EncryptedApiWrapper) => 
  new TypedApiBuilder<User>(wrapper, '/api/users');

export const createMatchApi = (wrapper: EncryptedApiWrapper) => 
  new TypedApiBuilder<Match>(wrapper, '/api/matches');

export const createChatApi = (wrapper: EncryptedApiWrapper) => 
  new TypedApiBuilder<ChatMessage>(wrapper, '/api/chats');