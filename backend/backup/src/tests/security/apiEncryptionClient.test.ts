import { ApiEncryptionClient, createApiClient } from '../../utils/client/apiEncryptionClient';
import { ApiEncryptionService } from '../../services/security/encryption/apiEncryptionService';
import crypto from 'crypto';

// Mock fetch for testing
global.fetch = jest.fn();

describe('API Encryption Client', () => {
  let client: ApiEncryptionClient;
  let serverEncryptionService: ApiEncryptionService;
  let mockFetch: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    client = new ApiEncryptionClient({
      baseUrl: 'https://api.example.com',
      enableEncryption: true,
      timeout: 5000,
      retryAttempts: 2
    });

    serverEncryptionService = new ApiEncryptionService();
    mockFetch = fetch as jest.MockedFunction<typeof fetch>;
    mockFetch.mockClear();
  });

  describe('Client Configuration', () => {
    test('should create client with default configuration', () => {
      const defaultClient = new ApiEncryptionClient({
        baseUrl: 'https://api.example.com'
      });

      const config = defaultClient.getConfig();
      expect(config.baseUrl).toBe('https://api.example.com');
      expect(config.timeout).toBe(30000);
      expect(config.retryAttempts).toBe(3);
      expect(config.enableEncryption).toBe(true);
    });

    test('should create client using factory function', () => {
      const factoryClient = createApiClient({
        baseUrl: 'https://api.example.com',
        timeout: 10000
      });

      const config = factoryClient.getConfig();
      expect(config.baseUrl).toBe('https://api.example.com');
      expect(config.timeout).toBe(10000);
    });

    test('should allow enabling/disabling encryption', () => {
      client.setEncryptionEnabled(false);
      expect(client.getConfig().enableEncryption).toBe(false);

      client.setEncryptionEnabled(true);
      expect(client.getConfig().enableEncryption).toBe(true);
    });
  });

  describe('Key Management', () => {
    test('should add and manage encryption keys', () => {
      const keyId = 'test-key-1';
      const keyData = crypto.randomBytes(32);

      client.addEncryptionKey(keyId, keyData);

      const availableKeys = client.getAvailableKeys();
      expect(availableKeys).toContain(keyId);
    });

    test('should set active encryption key', () => {
      const keyId1 = 'test-key-1';
      const keyId2 = 'test-key-2';
      
      client.addEncryptionKey(keyId1, crypto.randomBytes(32));
      client.addEncryptionKey(keyId2, crypto.randomBytes(32));

      client.setActiveKey(keyId2);
      // Active key is set internally, we can verify by making an encrypted request
      expect(client.getAvailableKeys()).toContain(keyId2);
    });

    test('should throw error when setting non-existent active key', () => {
      expect(() => {
        client.setActiveKey('non-existent-key');
      }).toThrow('Encryption key not found: non-existent-key');
    });

    test('should cleanup expired keys', () => {
      const keyId = 'test-key-1';
      client.addEncryptionKey(keyId, crypto.randomBytes(32));

      // Mock expired key by manipulating the internal state
      const keys = (client as any).keys;
      const key = keys.get(keyId);
      key.expiresAt = new Date(Date.now() - 1000); // Expired 1 second ago

      client.cleanupExpiredKeys();

      // Key should still exist if it's the active key
      expect(client.getAvailableKeys()).toContain(keyId);
    });
  });

  describe('HTTP Requests', () => {
    test('should make GET request without encryption', async () => {
      const responseData = { message: 'Hello, World!' };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => responseData
      } as Response);

      client.setEncryptionEnabled(false);
      const result = await client.get('/api/test');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.example.com/api/test',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-Client-Version': '1.0',
            'X-Encryption-Supported': 'true'
          })
        })
      );

      expect(result).toEqual(responseData);
    });

    test('should make POST request with encrypted data', async () => {
      const requestData = { userId: '123', action: 'update' };
      const responseData = { success: true };

      // Add encryption key to client
      const keyId = serverEncryptionService.getActiveKeyId();
      const serverKey = (serverEncryptionService as any).keys.get(keyId).key;
      client.addEncryptionKey(keyId, serverKey);

      // Mock encrypted response
      const encryptedResponse = await serverEncryptionService.encryptResponse(responseData);
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          encrypted: true,
          ...encryptedResponse
        })
      } as Response);

      const result = await client.post('/api/test', requestData);

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.example.com/api/test',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json'
          }),
          body: expect.stringContaining('encryptedData')
        })
      );

      expect(result).toEqual(responseData);
    });

    test('should handle HTTP errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found'
      } as Response);

      await expect(client.get('/api/nonexistent')).rejects.toThrow('HTTP 404: Not Found');
    });

    test('should retry failed requests', async () => {
      const responseData = { message: 'Success after retry' };

      // First call fails, second succeeds
      mockFetch
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          json: async () => responseData
        } as Response);

      const result = await client.get('/api/test');

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(result).toEqual(responseData);
    });

    test('should fail after max retry attempts', async () => {
      mockFetch.mockRejectedValue(new Error('Persistent network error'));

      await expect(client.get('/api/test')).rejects.toThrow('Persistent network error');
      expect(mockFetch).toHaveBeenCalledTimes(2); // Initial + 1 retry (retryAttempts: 2)
    });

    test('should handle request timeout', async () => {
      mockFetch.mockImplementation(() => 
        new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Request timeout')), 100);
        })
      );

      await expect(client.get('/api/test', { timeout: 50 })).rejects.toThrow();
    });
  });

  describe('Encryption/Decryption', () => {
    beforeEach(() => {
      // Set up matching keys between client and server
      const keyId = serverEncryptionService.getActiveKeyId();
      const serverKey = (serverEncryptionService as any).keys.get(keyId).key;
      client.addEncryptionKey(keyId, serverKey);
    });

    test('should encrypt request data correctly', async () => {
      const requestData = { userId: '123', message: 'Hello' };
      const responseData = { success: true };

      const encryptedResponse = await serverEncryptionService.encryptResponse(responseData);
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          encrypted: true,
          ...encryptedResponse
        })
      } as Response);

      await client.post('/api/test', requestData);

      const callArgs = mockFetch.mock.calls[0][1];
      const requestBody = JSON.parse(callArgs.body as string);

      expect(requestBody).toHaveProperty('encryptedData');
      expect(requestBody).toHaveProperty('keyId');
      expect(requestBody).toHaveProperty('nonce');
      expect(requestBody).toHaveProperty('signature');

      // Verify server can decrypt the request
      const decryptedRequest = await serverEncryptionService.decryptRequest(
        requestBody.encryptedData,
        requestBody.keyId,
        requestBody.nonce,
        requestBody.signature
      );

      expect(decryptedRequest).toEqual(requestData);
    });

    test('should decrypt response data correctly', async () => {
      const responseData = { 
        user: { id: '123', name: 'John Doe' },
        preferences: { theme: 'dark', notifications: true }
      };

      const encryptedResponse = await serverEncryptionService.encryptResponse(responseData);
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          encrypted: true,
          ...encryptedResponse
        })
      } as Response);

      const result = await client.get('/api/user/profile');

      expect(result).toEqual(responseData);
    });

    test('should handle signature verification failure', async () => {
      const responseData = { message: 'test' };
      const encryptedResponse = await serverEncryptionService.encryptResponse(responseData);
      
      // Tamper with signature
      encryptedResponse.signature = 'invalid-signature';
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          encrypted: true,
          ...encryptedResponse
        })
      } as Response);

      await expect(client.get('/api/test')).rejects.toThrow('signature verification failed');
    });

    test('should handle missing decryption key', async () => {
      const responseData = { message: 'test' };
      const encryptedResponse = await serverEncryptionService.encryptResponse(responseData);
      
      // Use different key ID
      encryptedResponse.keyId = 'unknown-key-id';
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          encrypted: true,
          ...encryptedResponse
        })
      } as Response);

      await expect(client.get('/api/test')).rejects.toThrow('Decryption key not found');
    });
  });

  describe('Convenience Methods', () => {
    beforeEach(() => {
      client.setEncryptionEnabled(false); // Disable encryption for simpler testing
    });

    test('should support GET requests', async () => {
      const responseData = { data: 'get response' };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => responseData
      } as Response);

      const result = await client.get('/api/data');
      expect(result).toEqual(responseData);
    });

    test('should support POST requests', async () => {
      const requestData = { name: 'test' };
      const responseData = { id: '123', name: 'test' };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => responseData
      } as Response);

      const result = await client.post('/api/items', requestData);
      expect(result).toEqual(responseData);
    });

    test('should support PUT requests', async () => {
      const requestData = { name: 'updated' };
      const responseData = { id: '123', name: 'updated' };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => responseData
      } as Response);

      const result = await client.put('/api/items/123', requestData);
      expect(result).toEqual(responseData);
    });

    test('should support DELETE requests', async () => {
      const responseData = { success: true };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => responseData
      } as Response);

      const result = await client.delete('/api/items/123');
      expect(result).toEqual(responseData);
    });

    test('should support PATCH requests', async () => {
      const requestData = { status: 'active' };
      const responseData = { id: '123', status: 'active' };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => responseData
      } as Response);

      const result = await client.patch('/api/items/123', requestData);
      expect(result).toEqual(responseData);
    });
  });

  describe('Error Handling', () => {
    test('should handle network errors gracefully', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      await expect(client.get('/api/test')).rejects.toThrow('Network error');
    });

    test('should handle JSON parsing errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => {
          throw new Error('Invalid JSON');
        }
      } as Response);

      await expect(client.get('/api/test')).rejects.toThrow();
    });

    test('should handle encryption errors', async () => {
      // Try to make encrypted request without setting up keys
      const requestData = { test: 'data' };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true })
      } as Response);

      await expect(client.post('/api/test', requestData)).rejects.toThrow('No active encryption key available');
    });
  });

  describe('Custom Headers and Options', () => {
    test('should include custom headers in requests', async () => {
      const responseData = { message: 'success' };
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => responseData
      } as Response);

      await client.get('/api/test', {
        headers: {
          'Authorization': 'Bearer token123',
          'X-Custom-Header': 'custom-value'
        }
      });

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.example.com/api/test',
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer token123',
            'X-Custom-Header': 'custom-value'
          })
        })
      );
    });

    test('should respect skipEncryption option', async () => {
      const requestData = { test: 'data' };
      const responseData = { success: true };

      // Set up encryption key
      const keyId = serverEncryptionService.getActiveKeyId();
      const serverKey = (serverEncryptionService as any).keys.get(keyId).key;
      client.addEncryptionKey(keyId, serverKey);
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => responseData
      } as Response);

      await client.post('/api/test', requestData, { skipEncryption: true });

      const callArgs = mockFetch.mock.calls[0][1];
      const requestBody = JSON.parse(callArgs.body as string);

      // Should not be encrypted
      expect(requestBody).toEqual(requestData);
      expect(requestBody).not.toHaveProperty('encryptedData');
    });

    test('should use custom timeout', async () => {
      mockFetch.mockImplementation(() => 
        new Promise(resolve => {
          setTimeout(() => resolve({
            ok: true,
            json: async () => ({ success: true })
          } as Response), 200);
        })
      );

      // This should succeed with longer timeout
      await expect(client.get('/api/test', { timeout: 300 })).resolves.toBeDefined();
    });
  });
});