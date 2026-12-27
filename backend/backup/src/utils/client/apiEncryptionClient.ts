import crypto from 'crypto';

export interface EncryptedApiResponse {
  success: boolean;
  encrypted: boolean;
  data: string;
  keyId: string;
  timestamp: number;
  signature: string;
  nonce: string;
}

export interface ApiClientConfig {
  baseUrl: string;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  enableEncryption?: boolean;
  keyRotationInterval?: number;
}

export interface ApiRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  endpoint: string;
  data?: any;
  headers?: Record<string, string>;
  skipEncryption?: boolean;
  timeout?: number;
}

export interface ClientEncryptionKey {
  keyId: string;
  key: Buffer;
  createdAt: Date;
  expiresAt: Date;
}

/**
 * Client-side API encryption utility for secure communication with encrypted APIs
 */
export class ApiEncryptionClient {
  private config: Required<ApiClientConfig>;
  private keys: Map<string, ClientEncryptionKey> = new Map();
  private activeKeyId: string | null = null;

  constructor(config: ApiClientConfig) {
    this.config = {
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
      enableEncryption: true,
      keyRotationInterval: 24 * 60 * 60 * 1000, // 24 hours
      ...config
    };
  }

  /**
   * Make an encrypted API request
   */
  async request<T = any>(options: ApiRequestOptions): Promise<T> {
    const { method, endpoint, data, headers = {}, skipEncryption = false, timeout } = options;

    const url = `${this.config.baseUrl}${endpoint}`;
    const requestTimeout = timeout || this.config.timeout;

    // Prepare request headers
    const requestHeaders = {
      'Content-Type': 'application/json',
      'X-Client-Version': '1.0',
      'X-Encryption-Supported': 'true',
      ...headers
    };

    let requestBody: any = null;

    // Encrypt request data if needed
    if (data && !skipEncryption && this.config.enableEncryption && method !== 'GET') {
      try {
        const encryptedData = await this.encryptRequestData(data);
        requestBody = JSON.stringify(encryptedData);
      } catch (error) {
        throw new Error(`Request encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    } else if (data) {
      requestBody = JSON.stringify(data);
    }

    // Make the HTTP request with retry logic
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= this.config.retryAttempts; attempt++) {
      try {
        const response = await this.makeHttpRequest(url, {
          method,
          headers: requestHeaders,
          body: requestBody,
          timeout: requestTimeout
        });

        // Handle encrypted responses
        if (response.encrypted && !skipEncryption && this.config.enableEncryption) {
          return await this.decryptResponseData(response);
        }

        return response as T;
      } catch (error) {
        lastError = error as Error;
        
        if (attempt < this.config.retryAttempts) {
          await this.delay(this.config.retryDelay * attempt);
        }
      }
    }

    throw lastError || new Error('Request failed after all retry attempts');
  }

  /**
   * Encrypt request data for secure transmission
   */
  private async encryptRequestData(data: any): Promise<{
    encryptedData: string;
    keyId: string;
    nonce: string;
    signature: string;
  }> {
    if (!this.activeKeyId) {
      throw new Error('No active encryption key available');
    }

    const key = this.keys.get(this.activeKeyId);
    if (!key) {
      throw new Error('Active encryption key not found');
    }

    const jsonData = JSON.stringify(data);
    const nonce = crypto.randomBytes(12); // 96-bit nonce for GCM
    
    const cipher = crypto.createCipher('aes-256-gcm', key.key) as crypto.CipherGCM;
    cipher.setAAD(Buffer.from(key.keyId)); // Additional authenticated data
    
    let encrypted = cipher.update(jsonData, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    const encryptedData = encrypted + ':' + authTag.toString('hex');
    
    // Create signature for integrity
    const signature = this.createSignature(encryptedData, key.keyId, nonce, key.key);
    
    return {
      encryptedData,
      keyId: key.keyId,
      nonce: nonce.toString('hex'),
      signature
    };
  }

  /**
   * Decrypt response data from encrypted API
   */
  private async decryptResponseData<T = any>(response: EncryptedApiResponse): Promise<T> {
    const { data, keyId, nonce, signature } = response;
    
    const key = this.keys.get(keyId);
    if (!key) {
      throw new Error(`Decryption key not found: ${keyId}`);
    }

    // Verify signature
    const expectedSignature = this.createSignature(data, keyId, Buffer.from(nonce, 'hex'), key.key);
    if (signature !== expectedSignature) {
      throw new Error('Response signature verification failed - data may be tampered');
    }

    const [ciphertext, authTagHex] = data.split(':');
    if (!ciphertext || !authTagHex) {
      throw new Error('Invalid encrypted response format');
    }

    const authTag = Buffer.from(authTagHex, 'hex');
    const nonceBuffer = Buffer.from(nonce, 'hex');
    
    const decipher = crypto.createDecipher('aes-256-gcm', key.key) as crypto.DecipherGCM;
    decipher.setAAD(Buffer.from(keyId));
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return JSON.parse(decrypted);
  }

  /**
   * Create HMAC signature for data integrity
   */
  private createSignature(data: string, keyId: string, nonce: Buffer, key: Buffer): string {
    const hmac = crypto.createHmac('sha256', key);
    hmac.update(data);
    hmac.update(keyId);
    hmac.update(nonce);
    
    return hmac.digest('hex');
  }

  /**
   * Make HTTP request using fetch or Node.js http
   */
  private async makeHttpRequest(url: string, options: {
    method: string;
    headers: Record<string, string>;
    body?: string;
    timeout: number;
  }): Promise<any> {
    // Use fetch if available (browser environment)
    if (typeof fetch !== 'undefined') {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), options.timeout);

      try {
        const response = await fetch(url, {
          method: options.method,
          headers: options.headers,
          body: options.body,
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
      } catch (error) {
        clearTimeout(timeoutId);
        throw error;
      }
    }

    // Node.js environment - use built-in modules
    return new Promise((resolve, reject) => {
      const https = require('https');
      const http = require('http');
      const urlModule = require('url');

      const parsedUrl = urlModule.parse(url);
      const isHttps = parsedUrl.protocol === 'https:';
      const client = isHttps ? https : http;

      const requestOptions = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (isHttps ? 443 : 80),
        path: parsedUrl.path,
        method: options.method,
        headers: options.headers,
        timeout: options.timeout
      };

      const req = client.request(requestOptions, (res: any) => {
        let data = '';

        res.on('data', (chunk: string) => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            if (res.statusCode >= 400) {
              reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
              return;
            }

            const jsonData = JSON.parse(data);
            resolve(jsonData);
          } catch (error) {
            reject(new Error(`Failed to parse response: ${error instanceof Error ? error.message : 'Unknown error'}`));
          }
        });
      });

      req.on('error', (error: Error) => {
        reject(error);
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });

      if (options.body) {
        req.write(options.body);
      }

      req.end();
    });
  }

  /**
   * Add encryption key for decryption
   */
  addEncryptionKey(keyId: string, keyData: string | Buffer): void {
    const key = typeof keyData === 'string' ? Buffer.from(keyData, 'hex') : keyData;
    
    const encryptionKey: ClientEncryptionKey = {
      keyId,
      key,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + this.config.keyRotationInterval)
    };

    this.keys.set(keyId, encryptionKey);
    
    if (!this.activeKeyId) {
      this.activeKeyId = keyId;
    }
  }

  /**
   * Set active encryption key
   */
  setActiveKey(keyId: string): void {
    if (!this.keys.has(keyId)) {
      throw new Error(`Encryption key not found: ${keyId}`);
    }
    this.activeKeyId = keyId;
  }

  /**
   * Get available encryption keys
   */
  getAvailableKeys(): string[] {
    return Array.from(this.keys.keys());
  }

  /**
   * Remove expired keys
   */
  cleanupExpiredKeys(): void {
    const now = new Date();
    const expiredKeys = Array.from(this.keys.entries())
      .filter(([, key]) => key.expiresAt < now)
      .map(([keyId]) => keyId);

    expiredKeys.forEach(keyId => {
      if (keyId !== this.activeKeyId) {
        this.keys.delete(keyId);
      }
    });
  }

  /**
   * Enable or disable encryption
   */
  setEncryptionEnabled(enabled: boolean): void {
    this.config.enableEncryption = enabled;
  }

  /**
   * Get client configuration
   */
  getConfig(): ApiClientConfig {
    return { ...this.config };
  }

  /**
   * Utility method to delay execution
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Convenience methods for common HTTP operations
   */
  async get<T = any>(endpoint: string, options: Omit<ApiRequestOptions, 'method' | 'endpoint'> = {}): Promise<T> {
    return this.request<T>({ ...options, method: 'GET', endpoint });
  }

  async post<T = any>(endpoint: string, data?: any, options: Omit<ApiRequestOptions, 'method' | 'endpoint' | 'data'> = {}): Promise<T> {
    return this.request<T>({ ...options, method: 'POST', endpoint, data });
  }

  async put<T = any>(endpoint: string, data?: any, options: Omit<ApiRequestOptions, 'method' | 'endpoint' | 'data'> = {}): Promise<T> {
    return this.request<T>({ ...options, method: 'PUT', endpoint, data });
  }

  async delete<T = any>(endpoint: string, options: Omit<ApiRequestOptions, 'method' | 'endpoint'> = {}): Promise<T> {
    return this.request<T>({ ...options, method: 'DELETE', endpoint });
  }

  async patch<T = any>(endpoint: string, data?: any, options: Omit<ApiRequestOptions, 'method' | 'endpoint' | 'data'> = {}): Promise<T> {
    return this.request<T>({ ...options, method: 'PATCH', endpoint, data });
  }
}

/**
 * Factory function to create a configured API client
 */
export function createApiClient(config: ApiClientConfig): ApiEncryptionClient {
  return new ApiEncryptionClient(config);
}

/**
 * Default client instance for convenience
 */
export const defaultApiClient = new ApiEncryptionClient({
  baseUrl: process.env.API_BASE_URL || 'http://localhost:3000',
  enableEncryption: process.env.NODE_ENV === 'production'
});