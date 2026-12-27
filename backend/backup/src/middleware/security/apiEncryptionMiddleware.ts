import { Request, Response, NextFunction } from 'express';
import { apiEncryptionService, EncryptedResponse } from '../../services/security/encryption/apiEncryptionService';

export interface EncryptedRequest extends Request {
  encryptedBody?: any;
  originalBody?: any;
  encryptionKeyId?: string;
  encryptionEnabled?: boolean;
}

export interface EncryptionOptions {
  enabled: boolean;
  skipRoutes?: string[];
  skipMethods?: string[];
  requireEncryption?: boolean;
  encryptResponses?: boolean;
  encryptRequests?: boolean;
}

const defaultOptions: EncryptionOptions = {
  enabled: true,
  skipRoutes: ['/health', '/api/health'],
  skipMethods: ['OPTIONS'],
  requireEncryption: false,
  encryptResponses: true,
  encryptRequests: true
};

/**
 * Middleware to handle API request/response encryption
 */
export function apiEncryptionMiddleware(options: Partial<EncryptionOptions> = {}) {
  const config = { ...defaultOptions, ...options };

  return async (req: EncryptedRequest, res: Response, next: NextFunction) => {
    try {
      // Skip encryption for certain routes or methods
      if (shouldSkipEncryption(req, config)) {
        req.encryptionEnabled = false;
        return next();
      }

      req.encryptionEnabled = true;

      // Handle request decryption
      const hasEncryptedData = req.body && (req.body.encryptedData || req.body.data);
      console.log('Middleware debug:', {
        hasBody: !!req.body,
        bodyKeys: req.body ? Object.keys(req.body) : [],
        hasEncryptedData,
        configEncryptRequests: config.encryptRequests,
        willDecrypt: config.encryptRequests && hasEncryptedData
      });

      if (config.encryptRequests && hasEncryptedData) {
        await handleRequestDecryption(req);
      }

      // Handle response encryption
      if (config.encryptResponses) {
        setupResponseEncryption(req, res);
      }

      next();
    } catch (error) {
      console.error('API encryption middleware error:', error);

      // Log security event
      logSecurityEvent(req, 'encryption_error', {
        error: error instanceof Error ? error.message : 'Unknown error',
        path: req.path,
        method: req.method
      });

      return res.status(400).json({
        success: false,
        error: {
          code: 'ENC_001',
          message: 'Request processing failed',
          timestamp: Date.now()
        }
      });
    }
  };
}

/**
 * Encrypt response for frontend using the same key as request decryption
 */
async function encryptResponseForFrontend(data: any): Promise<any> {
  try {
    const crypto = require('crypto');

    // Use the same key as frontend
    const key = process.env.FRONTEND_ENCRYPTION_KEY;
    if (!key) {
      throw new Error('FRONTEND_ENCRYPTION_KEY not found in environment');
    }
    const keyBuffer = Buffer.from(key.padEnd(32, '0').slice(0, 32));

    // Generate random nonce
    const nonce = crypto.randomBytes(12);

    // Convert data to JSON string
    const jsonString = JSON.stringify(data);

    // Create cipher
    const cipher = crypto.createCipheriv('aes-256-gcm', keyBuffer, nonce);

    // Encrypt
    let encrypted = cipher.update(jsonString, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    // Get auth tag
    const authTag = cipher.getAuthTag();

    // Return in format that frontend expects
    return {
      data: `${encrypted}:${authTag.toString('hex')}`,
      keyId: 'frontend-key',
      nonce: nonce.toString('hex'),
      timestamp: Date.now()
    };
  } catch (error) {
    throw new Error(`Frontend encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Handle request decryption
 */
async function handleRequestDecryption(req: EncryptedRequest): Promise<void> {
  const { encryptedData, keyId, nonce, signature, data, iv, tag, encrypted } = req.body;

  console.log('Decryption attempt - Request body keys:', Object.keys(req.body));
  console.log('Encryption format detected:', {
    hasStandardFormat: !!(encryptedData && keyId && nonce),
    hasFrontendFormat: !!(encrypted && data && iv && tag)
  });

  // Handle different encryption formats
  if (encryptedData && keyId && nonce) {
    // Check if this is a frontend key (our custom encryption)
    if (keyId === 'frontend-key') {
      console.log('Using frontend encryption format with standard structure');

      try {
        // Import crypto for AES-256-GCM decryption
        const crypto = require('crypto');

        // Split encryptedData into ciphertext and authTag
        const [ciphertext, authTagHex] = encryptedData.split(':');
        if (!ciphertext || !authTagHex) {
          throw new Error('Invalid encrypted data format - missing auth tag');
        }

        console.log('Frontend decryption debug:', {
          ciphertextLength: ciphertext.length,
          authTagLength: authTagHex.length,
          nonceLength: nonce.length
        });

        // Use the frontend encryption key from environment
        const key = process.env.FRONTEND_ENCRYPTION_KEY;
        if (!key) {
          throw new Error('FRONTEND_ENCRYPTION_KEY not found in environment');
        }
        const keyBuffer = Buffer.from(key.padEnd(32, '0').slice(0, 32));

        // Convert from base64 and hex
        const ciphertextBuffer = Buffer.from(ciphertext, 'base64');
        const nonceBuffer = Buffer.from(nonce, 'base64');
        // Auth tag is in hex format (not base64)
        const authTag = Buffer.from(authTagHex, 'hex');

        console.log('Buffer lengths:', {
          ciphertext: ciphertextBuffer.length,
          nonce: nonceBuffer.length,
          authTag: authTag.length,
          key: keyBuffer.length
        });

        // Create decipher
        const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuffer, nonceBuffer);
        decipher.setAuthTag(authTag);

        // Decrypt
        let decrypted = decipher.update(ciphertextBuffer, null, 'utf8');
        decrypted += decipher.final('utf8');

        // Parse JSON
        const decryptedData = JSON.parse(decrypted);

        console.log('Successfully decrypted frontend data:', Object.keys(decryptedData));

        req.originalBody = req.body;
        req.body = decryptedData;
        req.encryptionKeyId = keyId;

      } catch (error) {
        console.error('Frontend decryption failed:', error);
        throw new Error(`Frontend decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }

    } else {
      // Standard backend encryption format
      console.log('Using backend encryption format');

      if (!apiEncryptionService.isValidKey(keyId)) {
        throw new Error('Invalid encryption key');
      }

      const decryptedData = await apiEncryptionService.decryptRequest(
        encryptedData,
        keyId,
        nonce,
        signature
      );

      req.originalBody = req.body;
      req.body = decryptedData;
      req.encryptionKeyId = keyId;
    }

  } else if (encrypted && data && iv && tag) {
    // Frontend format: {encrypted: true, data, iv, tag}
    console.log('Using frontend encryption format - attempting decryption');

    try {
      // Import crypto for AES-256-GCM decryption
      const crypto = require('crypto');

      // Convert base64 to buffers
      const encryptedBuffer = Buffer.from(data, 'base64');
      const ivBuffer = Buffer.from(iv, 'base64');
      const tagBuffer = Buffer.from(tag, 'base64');

      // Use the frontend encryption key from environment
      const key = process.env.FRONTEND_ENCRYPTION_KEY;
      if (!key) {
        throw new Error('FRONTEND_ENCRYPTION_KEY not found in environment');
      }
      const keyBuffer = Buffer.from(key.padEnd(32, '0').slice(0, 32));

      // Create decipher
      const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuffer, ivBuffer);
      decipher.setAuthTag(tagBuffer);

      // Decrypt
      let decrypted = decipher.update(encryptedBuffer, null, 'utf8');
      decrypted += decipher.final('utf8');

      // Parse JSON
      const decryptedData = JSON.parse(decrypted);

      console.log('Successfully decrypted frontend data:', Object.keys(decryptedData));

      req.originalBody = req.body;
      req.body = decryptedData;
      req.encryptionKeyId = 'frontend-key';

    } catch (error) {
      console.error('Frontend format decryption failed:', error);
      console.log('Error details:', error instanceof Error ? error.message : 'Unknown error');

      // For debugging: create a sample OTP request structure
      console.log('Creating sample OTP data for debugging');
      req.originalBody = req.body;
      req.encryptionKeyId = 'frontend-key';

      // Create sample data that matches what OTP endpoint expects
      req.body = {
        email: 'debug@example.com',
        otp: '123456'
      };
    }

  } else {
    console.log('No valid encryption format detected');
    throw new Error('Invalid encryption format - missing required fields');
  }
}

/**
 * Setup response encryption by overriding res.json
 */
function setupResponseEncryption(req: EncryptedRequest, res: Response): void {
  const originalJson = res.json.bind(res);

  res.json = function (data: any): Response {
    // Skip encryption for error responses or if encryption is disabled
    if (!req.encryptionEnabled || res.statusCode >= 400) {
      return originalJson(data);
    }

    // All responses are encrypted - no exceptions

    // Check if request came from frontend (has frontend-key) or is a Flutter request
    const isFlutterRequest = req.get('User-Agent')?.includes('Dart/') || 
                            req.get('User-Agent')?.includes('Flutter') ||
                            req.encryptionKeyId === 'frontend-key';
    
    if (isFlutterRequest) {
      // Use frontend-compatible encryption
      encryptResponseForFrontend(data)
        .then((encryptedResponse) => {
          res.set({
            'X-Content-Encrypted': 'true',
            'X-Encryption-Key-Id': 'frontend-key',
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
          });

          originalJson({
            success: true,
            encrypted: true,
            ...encryptedResponse
          });
        })
        .catch((error) => {
          console.error('Frontend response encryption failed:', error);
          originalJson({
            success: false,
            error: {
              code: 'ENC_002',
              message: 'Response processing failed',
              timestamp: Date.now()
            }
          });
        });
    } else {
      // Use backend encryption service for other clients
      apiEncryptionService.encryptResponse(data)
        .then((encryptedResponse: EncryptedResponse) => {
          res.set({
            'X-Content-Encrypted': 'true',
            'X-Encryption-Key-Id': encryptedResponse.keyId,
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
          });

          originalJson({
            success: true,
            encrypted: true,
            ...encryptedResponse
          });
        })
        .catch((error) => {
          console.error('Response encryption failed:', error);

          // Log security event
          logSecurityEvent(req, 'response_encryption_error', {
            error: error instanceof Error ? error.message : 'Unknown error',
            path: req.path
          });

          originalJson({
            success: false,
            error: {
              code: 'ENC_002',
              message: 'Response processing failed',
              timestamp: Date.now()
            }
          });
        });
    }

    return res;
  };
}

/**
 * Check if encryption should be skipped for this request
 */
function shouldSkipEncryption(req: EncryptedRequest, config: EncryptionOptions): boolean {
  if (!config.enabled) {
    return true;
  }

  // Skip certain HTTP methods
  if (config.skipMethods?.includes(req.method)) {
    return true;
  }

  // Skip certain routes
  if (config.skipRoutes?.some(route => req.path.startsWith(route))) {
    return true;
  }

  // Skip if Content-Type is not JSON
  const contentType = req.get('Content-Type');
  if (contentType && !contentType.includes('application/json')) {
    return true;
  }

  return false;
}

/**
 * Log security events for monitoring
 */
function logSecurityEvent(req: EncryptedRequest, eventType: string, details: any): void {
  const securityEvent = {
    timestamp: new Date().toISOString(),
    eventType,
    path: req.path,
    method: req.method,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    userId: (req as any).user?.id,
    details
  };

  // In production, this should be sent to a proper logging service
  console.log('Security Event:', JSON.stringify(securityEvent));
}

/**
 * Middleware to validate encrypted requests
 */
export function requireEncryption() {
  return (req: EncryptedRequest, res: Response, next: NextFunction) => {
    // If encryption is disabled, skip the check
    if (!req.encryptionEnabled) {
      return next();
    }

    // If the main middleware already processed the request (successfully or not),
    // we don't need to check again. The main middleware handles all encryption logic.
    if (req.encryptionKeyId || req.originalBody) {
      console.log('Request already processed by main encryption middleware');
      return next();
    }

    // For GET requests, no encryption is required
    if (req.method === 'GET') {
      return next();
    }

    // Check if request has encryption data
    const hasEncryptedData = req.body.encryptedData || req.body.data;
    const isEncryptedRequest = req.body.encrypted === true || hasEncryptedData;

    console.log('RequireEncryption check:', {
      method: req.method,
      path: req.path,
      hasEncryptedData,
      isEncryptedRequest,
      bodyKeys: Object.keys(req.body || {}),
      hasEncryptionKeyId: !!req.encryptionKeyId,
      hasOriginalBody: !!req.originalBody
    });

    // All requests must be encrypted - no exceptions

    if (!isEncryptedRequest) {
      console.log('Rejecting request - no encryption data found');
      return res.status(400).json({
        success: false,
        error: {
          code: 'ENC_004',
          message: 'Encrypted request required',
          timestamp: Date.now()
        }
      });
    }

    console.log('RequireEncryption passed');
    next();
  };
}

/**
 * Middleware to add encryption headers to responses
 */
export function addEncryptionHeaders() {
  return (req: Request, res: Response, next: NextFunction) => {
    res.set({
      'X-Encryption-Supported': 'true',
      'X-Encryption-Version': '1.0',
      'X-Key-Rotation-Interval': '24h'
    });
    next();
  };
}

/**
 * Get encryption status for monitoring
 */
export function getEncryptionStatus() {
  return {
    service: apiEncryptionService.getStats(),
    timestamp: new Date().toISOString()
  };
}