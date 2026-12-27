/**
 * Encryption Middleware
 * Handles API response encryption and request decryption
 */

import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { SECURITY_CONFIG } from '../../config/security';
import { EncryptedResponse, SecurityErrorCodes } from '../../types/security';

interface EncryptionRequest extends Request {
  encryptedData?: any;
  keyId?: string;
}

interface EncryptionResponse extends Response {
  encryptedJson?: (data: any) => void;
}

class EncryptionService {
  private activeKeyId: string;
  private keys: Map<string, Buffer> = new Map();

  constructor() {
    this.activeKeyId = this.generateKeyId();
    this.initializeKeys();
  }

  private generateKeyId(): string {
    return `key_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }

  private initializeKeys(): void {
    // Generate initial encryption key
    const key = crypto.randomBytes(SECURITY_CONFIG.encryption.keyLength);
    this.keys.set(this.activeKeyId, key);
  }

  public getActiveKeyId(): string {
    return this.activeKeyId;
  }

  public async encryptResponse(data: any, keyId?: string): Promise<EncryptedResponse> {
    try {
      const useKeyId = keyId || this.activeKeyId;
      const key = this.keys.get(useKeyId);
      
      if (!key) {
        throw new Error(`Encryption key not found: ${useKeyId}`);
      }

      const iv = crypto.randomBytes(SECURITY_CONFIG.encryption.ivLength);
      const cipher = crypto.createCipher('aes-256-cbc', key);

      const jsonData = JSON.stringify(data);
      let encrypted = cipher.update(jsonData, 'utf8', 'base64');
      encrypted += cipher.final('base64');

      const signature = this.generateSignature(encrypted, useKeyId);

      return {
        data: encrypted,
        keyId: useKeyId,
        timestamp: Date.now(),
        signature
      };
    } catch (error) {
      console.error('Encryption failed:', error);
      throw new Error(`${SecurityErrorCodes.ENCRYPTION_FAILED}: Failed to encrypt response`);
    }
  }

  public async decryptRequest(encryptedData: string, keyId: string): Promise<any> {
    try {
      const key = this.keys.get(keyId);
      
      if (!key) {
        throw new Error(`Decryption key not found: ${keyId}`);
      }

      const decipher = crypto.createDecipher('aes-256-cbc', key);

      let decrypted = decipher.update(encryptedData, 'base64', 'utf8');
      decrypted += decipher.final('utf8');

      return JSON.parse(decrypted);
    } catch (error) {
      console.error('Decryption failed:', error);
      throw new Error(`${SecurityErrorCodes.ENCRYPTION_FAILED}: Failed to decrypt request`);
    }
  }

  private generateSignature(data: string, keyId: string): string {
    const key = this.keys.get(keyId);
    if (!key) {
      throw new Error(`Signature key not found: ${keyId}`);
    }

    const hmac = crypto.createHmac('sha256', key);
    hmac.update(data);
    return hmac.digest('base64');
  }

  public async rotateKeys(): Promise<void> {
    const newKeyId = this.generateKeyId();
    const newKey = crypto.randomBytes(SECURITY_CONFIG.encryption.keyLength);
    
    this.keys.set(newKeyId, newKey);
    this.activeKeyId = newKeyId;

    // Keep old keys for a grace period to decrypt existing data
    setTimeout(() => {
      const keysToDelete = Array.from(this.keys.keys()).filter(id => id !== newKeyId);
      keysToDelete.forEach(id => this.keys.delete(id));
    }, SECURITY_CONFIG.encryption.keyRotationInterval);
  }
}

// Singleton instance
const encryptionService = new EncryptionService();

// Start key rotation interval
setInterval(() => {
  encryptionService.rotateKeys().catch(error => {
    console.error('Key rotation failed:', error);
  });
}, SECURITY_CONFIG.encryption.keyRotationInterval);

const encryptionMiddleware = (options: { enableEncryption?: boolean } = {}) => {
  return async (req: EncryptionRequest, res: EncryptionResponse, next: NextFunction) => {
    try {
      // Skip encryption if disabled
      if (options.enableEncryption === false) {
        return next();
      }

      // Handle encrypted request data
      if (req.body && req.body.encryptedData && req.body.keyId) {
        try {
          const decryptedData = await encryptionService.decryptRequest(
            req.body.encryptedData,
            req.body.keyId
          );
          req.encryptedData = req.body;
          req.body = decryptedData;
          req.keyId = req.body.keyId;
        } catch (error) {
          return res.status(400).json({
            success: false,
            error: {
              code: SecurityErrorCodes.ENCRYPTION_FAILED,
              message: 'Failed to decrypt request data',
              timestamp: Date.now()
            }
          });
        }
      }

      // Add encryption method to response
      res.encryptedJson = async (data: any) => {
        try {
          const encrypted = await encryptionService.encryptResponse(data);
          res.json({
            success: true,
            ...encrypted
          });
        } catch (error) {
          console.error('Response encryption failed:', error);
          res.status(500).json({
            success: false,
            error: {
              code: SecurityErrorCodes.ENCRYPTION_FAILED,
              message: 'Failed to encrypt response',
              timestamp: Date.now()
            }
          });
        }
      };

      // Override res.json to automatically encrypt sensitive responses
      const originalJson = res.json.bind(res);
      res.json = (data: any): Response => {
        // Check if response contains sensitive data
        if (data && typeof data === 'object' && containsSensitiveData(data)) {
          if (res.encryptedJson) {
            res.encryptedJson(data);
            return res;
          }
        }
        return originalJson(data);
      };

      next();
    } catch (error) {
      console.error('Encryption middleware error:', error);
      res.status(500).json({
        success: false,
        error: {
          code: SecurityErrorCodes.ENCRYPTION_FAILED,
          message: 'Encryption middleware error',
          timestamp: Date.now()
        }
      });
    }
  };
};

// Helper function to detect sensitive data
function containsSensitiveData(data: any): boolean {
  if (!data || typeof data !== 'object') {
    return false;
  }

  const sensitiveFields = SECURITY_CONFIG.encryption.sensitiveFields;
  
  const checkObject = (obj: any): boolean => {
    if (Array.isArray(obj)) {
      return obj.some(item => checkObject(item));
    }
    
    if (obj && typeof obj === 'object') {
      return Object.keys(obj).some(key => {
        if (sensitiveFields.includes(key)) {
          return true;
        }
        return checkObject(obj[key]);
      });
    }
    
    return false;
  };

  return checkObject(data);
}

export default encryptionMiddleware;
export { encryptionService };