import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { apiEncryptionService } from './apiEncryptionService';
import { apiKeyManagementService } from './apiKeyManagementService';
import { logger } from '../../../utils/logger';

export interface KeyExchangeRequest {
  algorithm: string;
  keyLength: number;
  clientId?: string;
  capabilities?: {
    compression: boolean;
    signature: boolean;
    keyRotation: boolean;
  };
}

export interface KeyExchangeResponse {
  keyId: string;
  publicKey: string;
  algorithm: string;
  keyLength: number;
  expiresAt: string;
  serverCapabilities: {
    compression: boolean;
    signature: boolean;
    keyRotation: boolean;
    maxRequestAge: number;
  };
  handshakeToken: string;
}

export interface HandshakeRequest {
  keyId: string;
  handshakeToken: string;
  clientPublicKey?: string;
  testPayload: string; // Encrypted test data to verify key exchange
}

export interface HandshakeResponse {
  success: boolean;
  sessionId: string;
  serverTestPayload: string; // Encrypted response to verify server can decrypt
  negotiatedCapabilities: {
    compression: boolean;
    signature: boolean;
    keyRotation: boolean;
  };
}

export class KeyExchangeService {
  private handshakeTokens: Map<string, {
    token: string;
    keyId: string;
    clientId?: string;
    createdAt: Date;
    expiresAt: Date;
  }> = new Map();

  private activeSessions: Map<string, {
    sessionId: string;
    keyId: string;
    clientId?: string;
    createdAt: Date;
    lastUsedAt: Date;
    capabilities: HandshakeResponse['negotiatedCapabilities'];
  }> = new Map();

  constructor() {
    // Clean up expired tokens and sessions every 5 minutes
    setInterval(() => {
      this.cleanupExpiredTokens();
      this.cleanupInactiveSessions();
    }, 5 * 60 * 1000);

    logger.info('Key Exchange Service initialized');
  }

  /**
   * Handle key exchange request
   */
  async handleKeyExchange(req: Request, res: Response): Promise<void> {
    try {
      const keyExchangeReq: KeyExchangeRequest = req.body;

      // Validate request
      if (!this.validateKeyExchangeRequest(keyExchangeReq)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_KEY_EXCHANGE_REQUEST',
            message: 'Invalid key exchange request format'
          }
        });
        return;
      }

      // Validate API key if present
      const apiKeyHeader = req.headers.authorization?.replace('Bearer ', '');
      let clientId: string | undefined;
      
      if (apiKeyHeader) {
        const apiKey = await apiKeyManagementService.validateApiKey(apiKeyHeader, {
          ipAddress: req.ip,
          origin: req.headers.origin,
          endpoint: req.path,
          method: req.method
        });

        if (!apiKey) {
          res.status(401).json({
            success: false,
            error: {
              code: 'INVALID_API_KEY',
              message: 'Invalid or expired API key'
            }
          });
          return;
        }

        clientId = apiKey.clientId || apiKey.userId;
      }

      // Get or generate encryption key
      const activeKeyId = apiEncryptionService.getActiveKeyId();
      
      // Generate handshake token
      const handshakeToken = crypto.randomBytes(32).toString('hex');
      const tokenExpiry = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

      this.handshakeTokens.set(handshakeToken, {
        token: handshakeToken,
        keyId: activeKeyId,
        clientId,
        createdAt: new Date(),
        expiresAt: tokenExpiry
      });

      // Create response
      const response: KeyExchangeResponse = {
        keyId: activeKeyId,
        publicKey: await this.getPublicKeyForClient(activeKeyId),
        algorithm: 'AES-256-GCM',
        keyLength: 256,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours
        serverCapabilities: {
          compression: true,
          signature: true,
          keyRotation: true,
          maxRequestAge: 5 * 60 * 1000 // 5 minutes
        },
        handshakeToken
      };

      logger.info('Key exchange completed', {
        keyId: activeKeyId,
        clientId,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent']
      });

      res.json(response);

    } catch (error) {
      logger.error('Key exchange failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        ipAddress: req.ip
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'KEY_EXCHANGE_FAILED',
          message: 'Key exchange failed'
        }
      });
    }
  }

  /**
   * Handle handshake completion
   */
  async handleHandshake(req: Request, res: Response): Promise<void> {
    try {
      const handshakeReq: HandshakeRequest = req.body;

      // Validate handshake token
      const tokenData = this.handshakeTokens.get(handshakeReq.handshakeToken);
      if (!tokenData || tokenData.expiresAt < new Date()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_HANDSHAKE_TOKEN',
            message: 'Invalid or expired handshake token'
          }
        });
        return;
      }

      // Verify key ID matches
      if (tokenData.keyId !== handshakeReq.keyId) {
        res.status(400).json({
          success: false,
          error: {
            code: 'KEY_ID_MISMATCH',
            message: 'Key ID does not match handshake token'
          }
        });
        return;
      }

      // Test decryption of client payload
      try {
        const testPayload = JSON.parse(handshakeReq.testPayload);
        const decryptedTest = await apiEncryptionService.decryptRequest(
          testPayload.data,
          testPayload.keyId,
          testPayload.nonce,
          testPayload.signature
        );
        
        if (decryptedTest.test !== 'handshake_verification') {
          throw new Error('Invalid test payload content');
        }
      } catch (error) {
        res.status(400).json({
          success: false,
          error: {
            code: 'HANDSHAKE_VERIFICATION_FAILED',
            message: 'Failed to decrypt test payload'
          }
        });
        return;
      }

      // Generate session ID
      const sessionId = crypto.randomUUID();

      // Create server test payload
      const serverTestData = {
        test: 'server_verification',
        sessionId,
        timestamp: Date.now()
      };
      const serverTestPayload = await apiEncryptionService.encryptResponse(serverTestData);

      // Negotiate capabilities
      const negotiatedCapabilities = {
        compression: true, // Always supported
        signature: true,   // Always supported
        keyRotation: true  // Always supported
      };

      // Create session
      this.activeSessions.set(sessionId, {
        sessionId,
        keyId: tokenData.keyId,
        clientId: tokenData.clientId,
        createdAt: new Date(),
        lastUsedAt: new Date(),
        capabilities: negotiatedCapabilities
      });

      // Clean up handshake token
      this.handshakeTokens.delete(handshakeReq.handshakeToken);

      const response: HandshakeResponse = {
        success: true,
        sessionId,
        serverTestPayload: JSON.stringify(serverTestPayload),
        negotiatedCapabilities
      };

      logger.info('Handshake completed', {
        sessionId,
        keyId: tokenData.keyId,
        clientId: tokenData.clientId,
        ipAddress: req.ip
      });

      res.json(response);

    } catch (error) {
      logger.error('Handshake failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        ipAddress: req.ip
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'HANDSHAKE_FAILED',
          message: 'Handshake failed'
        }
      });
    }
  }

  /**
   * Validate session
   */
  async validateSession(sessionId: string): Promise<boolean> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      return false;
    }

    // Update last used timestamp
    session.lastUsedAt = new Date();
    return true;
  }

  /**
   * Get session info
   */
  getSessionInfo(sessionId: string): any {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      return null;
    }

    return {
      sessionId: session.sessionId,
      keyId: session.keyId,
      clientId: session.clientId,
      createdAt: session.createdAt,
      lastUsedAt: session.lastUsedAt,
      capabilities: session.capabilities
    };
  }

  /**
   * Revoke session
   */
  async revokeSession(sessionId: string): Promise<boolean> {
    const deleted = this.activeSessions.delete(sessionId);
    if (deleted) {
      logger.info('Session revoked', { sessionId });
    }
    return deleted;
  }

  /**
   * Get service statistics
   */
  getStats(): {
    activeHandshakeTokens: number;
    activeSessions: number;
    encryptionServiceStats: any;
  } {
    return {
      activeHandshakeTokens: this.handshakeTokens.size,
      activeSessions: this.activeSessions.size,
      encryptionServiceStats: apiEncryptionService.getStats()
    };
  }

  /**
   * Validate key exchange request format
   */
  private validateKeyExchangeRequest(req: KeyExchangeRequest): boolean {
    return !!(
      req &&
      typeof req.algorithm === 'string' &&
      typeof req.keyLength === 'number' &&
      req.algorithm === 'AES-256-GCM' &&
      req.keyLength === 256
    );
  }

  /**
   * Get public key for client (base64 encoded)
   */
  private async getPublicKeyForClient(keyId: string): Promise<string> {
    // In a real implementation, this would derive a client-specific key
    // For now, we'll return a placeholder that represents the shared key
    const keyData = crypto.randomBytes(32);
    return keyData.toString('base64');
  }

  /**
   * Clean up expired handshake tokens
   */
  private cleanupExpiredTokens(): void {
    const now = new Date();
    let expiredCount = 0;

    for (const [token, data] of this.handshakeTokens.entries()) {
      if (data.expiresAt < now) {
        this.handshakeTokens.delete(token);
        expiredCount++;
      }
    }

    if (expiredCount > 0) {
      logger.debug('Cleaned up expired handshake tokens', { expiredCount });
    }
  }

  /**
   * Clean up inactive sessions
   */
  private cleanupInactiveSessions(): void {
    const now = new Date();
    const maxInactiveTime = 24 * 60 * 60 * 1000; // 24 hours
    let inactiveCount = 0;

    for (const [sessionId, session] of this.activeSessions.entries()) {
      if (now.getTime() - session.lastUsedAt.getTime() > maxInactiveTime) {
        this.activeSessions.delete(sessionId);
        inactiveCount++;
      }
    }

    if (inactiveCount > 0) {
      logger.debug('Cleaned up inactive sessions', { inactiveCount });
    }
  }
}

// Create singleton instance
export const keyExchangeService = new KeyExchangeService();

// Express route handlers
export const handleKeyExchange = (req: Request, res: Response, next: NextFunction) => {
  keyExchangeService.handleKeyExchange(req, res).catch(next);
};

export const handleHandshake = (req: Request, res: Response, next: NextFunction) => {
  keyExchangeService.handleHandshake(req, res).catch(next);
};

// Middleware to validate session
export const validateSessionMiddleware = (req: any, res: Response, next: NextFunction) => {
  const sessionId = req.headers['x-session-id'];
  
  if (!sessionId) {
    return next(); // Session validation is optional
  }

  keyExchangeService.validateSession(sessionId)
    .then(isValid => {
      if (isValid) {
        req.sessionInfo = keyExchangeService.getSessionInfo(sessionId);
      }
      next();
    })
    .catch(next);
};