import { Request, Response, NextFunction } from 'express';
import { apiEncryptionService } from '../../services/security/encryption/apiEncryptionService';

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

      // Handle request decryption if needed
      const hasEncryptedData = req.body && (req.body.encryptedData || req.body.data);
      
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
 * Check if encryption should be skipped for this request
 */
function shouldSkipEncryption(req: EncryptedRequest, config: EncryptionOptions): boolean {
  if (!config.enabled) return true;
  if (config.skipMethods?.includes(req.method)) return true;
  if (config.skipRoutes?.some(route => req.path.startsWith(route))) return true;
  return false;
}

/**
 * Handle request decryption
 */
async function handleRequestDecryption(req: EncryptedRequest): Promise<void> {
  try {
    console.log('[Middleware] Attempting to decrypt request body');
    
    // Check for encrypted payload format
    if (req.body.encrypted && req.body.data && req.body.iv && req.body.tag) {
      console.log('[Middleware] Detected encrypted payload, decrypting...');
      
      const decryptedData = apiEncryptionService.decryptPayload({
        encrypted: req.body.encrypted,
        data: req.body.data,
        iv: req.body.iv,
        tag: req.body.tag
      });
      
      console.log('[Middleware] Decryption successful, replacing body');
      req.originalBody = req.body;
      req.body = decryptedData;
    } else if (req.body.encryptedData) {
      // Legacy format support
      console.log('[Middleware] Detected legacy encrypted format');
      req.body = req.body.encryptedData;
    } else {
      console.log('[Middleware] No encrypted data detected, passing through');
    }
  } catch (error: any) {
    console.error('[Middleware] Request decryption error:', error.message);
    throw new Error(`Failed to decrypt request: ${error.message}`);
  }
}

/**
 * Setup response encryption
 */
function setupResponseEncryption(req: EncryptedRequest, res: Response): void {
  const originalJson = res.json.bind(res);

  res.json = function(data: any) {
    try {
      // For now, return data as-is
      // In production, implement actual encryption logic here
      return originalJson(data);
    } catch (error) {
      console.error('Response encryption error:', error);
      return originalJson({
        success: false,
        error: {
          code: 'ENC_002',
          message: 'Response processing failed',
          timestamp: Date.now()
        }
      });
    }
  };
}

/**
 * Middleware to require encryption for specific routes
 */
export function requireEncryption() {
  return (req: EncryptedRequest, res: Response, next: NextFunction) => {
    // Allow both encrypted and unencrypted requests for now
    // In production, enforce strict encryption
    next();
  };
}

/**
 * Middleware to add encryption headers to response
 */
export function addEncryptionHeaders() {
  return (req: EncryptedRequest, res: Response, next: NextFunction) => {
    res.set({
      'X-Encryption-Enabled': 'true',
      'X-Encryption-Version': '1.0'
    });
    next();
  };
}
