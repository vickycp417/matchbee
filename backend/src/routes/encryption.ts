import express from 'express';
import { handleKeyExchange, handleHandshake, keyExchangeService } from '../services/security/encryption/keyExchangeService';
import { apiEncryptionService } from '../services/security/encryption/apiEncryptionService';
import { apiKeyManagementService } from '../services/security/encryption/apiKeyManagementService';
import authMiddleware from '../middleware/auth';

const router = express.Router();

/**
 * Key Exchange Routes
 * These routes handle the encryption key exchange process between client and server
 */

// POST /api/encryption/key-exchange - Initial key exchange
router.post('/key-exchange', handleKeyExchange);

// POST /api/encryption/handshake - Complete handshake verification
router.post('/handshake', handleHandshake);

// GET /api/encryption/status - Get encryption service status
router.get('/status', (req, res) => {
  try {
    const stats = {
      encryptionService: apiEncryptionService.getStats(),
      keyExchange: keyExchangeService.getStats(),
      timestamp: new Date().toISOString()
    };

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'STATUS_ERROR',
        message: 'Failed to get encryption status'
      }
    });
  }
});

// POST /api/encryption/rotate-keys - Manually rotate encryption keys (admin only)
router.post('/rotate-keys', authMiddleware, async (req, res) => {
  try {
    // In a real implementation, you'd check for admin permissions here
    const newKeyId = await apiEncryptionService.rotateKeys();
    
    res.json({
      success: true,
      data: {
        newKeyId,
        message: 'Encryption keys rotated successfully'
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'KEY_ROTATION_FAILED',
        message: 'Failed to rotate encryption keys'
      }
    });
  }
});

// GET /api/encryption/keys - Get available encryption key IDs
router.get('/keys', (req, res) => {
  try {
    const keyIds = apiEncryptionService.getAvailableKeyIds();
    
    res.json({
      success: true,
      data: {
        activeKeyId: apiEncryptionService.getActiveKeyId(),
        availableKeyIds: keyIds
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'KEYS_ERROR',
        message: 'Failed to get encryption keys'
      }
    });
  }
});

/**
 * API Key Management Routes
 * These routes handle API key generation and management
 */

// POST /api/encryption/api-keys - Generate new API key (authenticated users only)
router.post('/api-keys', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'User authentication required'
        }
      });
    }

    const { name, permissions, expiresIn, rateLimit } = req.body;

    if (!name || !permissions || !Array.isArray(permissions)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'Name and permissions are required'
        }
      });
    }

    const result = await apiKeyManagementService.generateApiKey({
      name,
      permissions,
      userId,
      expiresIn,
      rateLimit
    });

    res.json({
      success: true,
      data: {
        keyId: result.keyId,
        apiKey: result.apiKey,
        message: 'API key generated successfully. Store it securely - it will not be shown again.'
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'API_KEY_GENERATION_FAILED',
        message: 'Failed to generate API key'
      }
    });
  }
});

// GET /api/encryption/api-keys - List user's API keys
router.get('/api-keys', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'User authentication required'
        }
      });
    }

    const apiKeys = apiKeyManagementService.getUserApiKeys(userId);

    res.json({
      success: true,
      data: apiKeys
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'API_KEYS_ERROR',
        message: 'Failed to get API keys'
      }
    });
  }
});

// DELETE /api/encryption/api-keys/:keyId - Revoke API key
router.delete('/api-keys/:keyId', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    const { keyId } = req.params;
    const { reason } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'User authentication required'
        }
      });
    }

    // Verify the API key belongs to the user
    const keyInfo = apiKeyManagementService.getApiKeyInfo(keyId);
    if (!keyInfo || keyInfo.userId !== userId) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'API_KEY_NOT_FOUND',
          message: 'API key not found or access denied'
        }
      });
    }

    const revoked = await apiKeyManagementService.revokeApiKey(keyId, reason);

    if (revoked) {
      res.json({
        success: true,
        data: {
          message: 'API key revoked successfully'
        }
      });
    } else {
      res.status(404).json({
        success: false,
        error: {
          code: 'REVOCATION_FAILED',
          message: 'Failed to revoke API key'
        }
      });
    }

  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'API_KEY_REVOCATION_FAILED',
        message: 'Failed to revoke API key'
      }
    });
  }
});

// GET /api/encryption/api-keys/:keyId/usage - Get API key usage statistics
router.get('/api-keys/:keyId/usage', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    const { keyId } = req.params;
    const { from, to } = req.query;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'User authentication required'
        }
      });
    }

    // Verify the API key belongs to the user
    const keyInfo = apiKeyManagementService.getApiKeyInfo(keyId);
    if (!keyInfo || keyInfo.userId !== userId) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'API_KEY_NOT_FOUND',
          message: 'API key not found or access denied'
        }
      });
    }

    let timeRange;
    if (from && to) {
      timeRange = {
        from: new Date(from as string),
        to: new Date(to as string)
      };
    }

    const usage = apiKeyManagementService.getKeyUsageStats(keyId, timeRange);

    res.json({
      success: true,
      data: usage
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'USAGE_STATS_ERROR',
        message: 'Failed to get API key usage statistics'
      }
    });
  }
});

// POST /api/encryption/test - Test encryption/decryption (for development/testing)
router.post('/test', async (req, res) => {
  try {
    const { data } = req.body;

    if (!data) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'Data is required for encryption test'
        }
      });
    }

    // Encrypt the data
    const encrypted = await apiEncryptionService.encryptResponse(data);
    
    // Decrypt it back
    const decrypted = await apiEncryptionService.decryptRequest(
      encrypted.data, 
      encrypted.keyId, 
      encrypted.nonce, 
      encrypted.signature
    );

    res.json({
      success: true,
      data: {
        original: data,
        encrypted: encrypted,
        decrypted: decrypted,
        match: JSON.stringify(data) === JSON.stringify(decrypted)
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'ENCRYPTION_TEST_FAILED',
        message: 'Encryption test failed'
      }
    });
  }
});

export default router;