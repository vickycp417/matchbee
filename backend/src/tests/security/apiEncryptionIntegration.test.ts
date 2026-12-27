import express from 'express';
import request from 'supertest';
import { ApiEncryptionService } from '../../services/security/encryption/apiEncryptionService';
import { apiEncryptionMiddleware, EncryptedRequest } from '../../middleware/security/apiEncryptionMiddleware';
import { authMiddleware } from '../../middleware/auth';
import jwt from 'jsonwebtoken';

describe('API Encryption Integration Tests', () => {
  let app: express.Application;
  let encryptionService: ApiEncryptionService;
  let testToken: string;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    encryptionService = new ApiEncryptionService();
    
    // Create a test JWT token
    testToken = jwt.sign(
      { userId: 'test-user-123', email: 'test@example.com' },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );
  });

  describe('Authentication Endpoints Integration', () => {
    beforeEach(() => {
      app.use(apiEncryptionMiddleware());
      
      // Mock authentication endpoints
      app.post('/api/auth/login', (req, res) => {
        const { email, password } = req.body;
        if (email === 'test@example.com' && password === 'password123') {
          res.json({
            success: true,
            token: testToken,
            user: {
              id: 'test-user-123',
              email: 'test@example.com',
              name: 'Test User'
            }
          });
        } else {
          res.status(401).json({ success: false, error: 'Invalid credentials' });
        }
      });

      app.post('/api/auth/register', (req, res) => {
        const { email, password, name } = req.body;
        res.json({
          success: true,
          user: {
            id: 'new-user-123',
            email,
            name
          },
          token: testToken
        });
      });

      app.post('/api/auth/refresh', (req, res) => {
        const { refreshToken } = req.body;
        if (refreshToken === 'valid-refresh-token') {
          res.json({
            success: true,
            token: testToken,
            refreshToken: 'new-refresh-token'
          });
        } else {
          res.status(401).json({ success: false, error: 'Invalid refresh token' });
        }
      });
    });

    test('should encrypt login response', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'password123'
      };

      const encrypted = await encryptionService.encryptResponse(loginData);

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          encryptedData: encrypted.data,
          keyId: encrypted.keyId,
          nonce: encrypted.nonce,
          signature: encrypted.signature
        })
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('keyId');
      expect(response.body).toHaveProperty('signature');

      // Decrypt and verify response
      const decryptedResponse = await encryptionService.decryptRequest(
        response.body.data,
        response.body.keyId,
        response.body.nonce,
        response.body.signature
      );

      expect(decryptedResponse.success).toBe(true);
      expect(decryptedResponse.token).toBe(testToken);
      expect(decryptedResponse.user.email).toBe('test@example.com');
    });

    test('should encrypt registration response', async () => {
      const registrationData = {
        email: 'newuser@example.com',
        password: 'newpassword123',
        name: 'New User'
      };

      const encrypted = await encryptionService.encryptResponse(registrationData);

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          encryptedData: encrypted.data,
          keyId: encrypted.keyId,
          nonce: encrypted.nonce,
          signature: encrypted.signature
        })
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);

      const decryptedResponse = await encryptionService.decryptRequest(
        response.body.data,
        response.body.keyId,
        response.body.nonce,
        response.body.signature
      );

      expect(decryptedResponse.success).toBe(true);
      expect(decryptedResponse.user.email).toBe('newuser@example.com');
      expect(decryptedResponse.user.name).toBe('New User');
    });

    test('should handle authentication errors with encryption', async () => {
      const invalidLoginData = {
        email: 'test@example.com',
        password: 'wrongpassword'
      };

      const encrypted = await encryptionService.encryptResponse(invalidLoginData);

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          encryptedData: encrypted.data,
          keyId: encrypted.keyId,
          nonce: encrypted.nonce,
          signature: encrypted.signature
        })
        .expect(401);

      // Error responses should not be encrypted
      expect(response.body).not.toHaveProperty('encrypted');
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Invalid credentials');
    });
  });

  describe('User Profile Endpoints Integration', () => {
    beforeEach(() => {
      app.use(apiEncryptionMiddleware());
      
      // Mock auth middleware
      app.use('/api/user', (req: any, res, next) => {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
          try {
            const token = authHeader.substring(7);
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'test-secret');
            req.user = decoded;
            next();
          } catch (error) {
            res.status(401).json({ success: false, error: 'Invalid token' });
          }
        } else {
          res.status(401).json({ success: false, error: 'No token provided' });
        }
      });

      app.get('/api/user/profile', (req: any, res) => {
        res.json({
          success: true,
          user: {
            id: req.user.userId,
            email: req.user.email,
            profile: {
              name: 'Test User',
              bio: 'This is a test bio',
              age: 25,
              interests: ['music', 'travel', 'cooking'],
              photos: [
                { id: '1', url: 'https://example.com/photo1.jpg' },
                { id: '2', url: 'https://example.com/photo2.jpg' }
              ]
            }
          }
        });
      });

      app.put('/api/user/profile', (req: any, res) => {
        const updates = req.body;
        res.json({
          success: true,
          message: 'Profile updated successfully',
          updatedFields: Object.keys(updates)
        });
      });

      app.delete('/api/user/account', (req: any, res) => {
        res.json({
          success: true,
          message: 'Account deleted successfully'
        });
      });
    });

    test('should encrypt user profile response', async () => {
      const response = await request(app)
        .get('/api/user/profile')
        .set('Authorization', `Bearer ${testToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);

      const decryptedResponse = await encryptionService.decryptRequest(
        response.body.data,
        response.body.keyId,
        response.body.nonce,
        response.body.signature
      );

      expect(decryptedResponse.success).toBe(true);
      expect(decryptedResponse.user.id).toBe('test-user-123');
      expect(decryptedResponse.user.profile.interests).toEqual(['music', 'travel', 'cooking']);
    });

    test('should handle encrypted profile update request', async () => {
      const updateData = {
        name: 'Updated Name',
        bio: 'Updated bio',
        interests: ['reading', 'hiking']
      };

      const encrypted = await encryptionService.encryptResponse(updateData);

      const response = await request(app)
        .put('/api/user/profile')
        .set('Authorization', `Bearer ${testToken}`)
        .send({
          encryptedData: encrypted.data,
          keyId: encrypted.keyId,
          nonce: encrypted.nonce,
          signature: encrypted.signature
        })
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);

      const decryptedResponse = await encryptionService.decryptRequest(
        response.body.data,
        response.body.keyId,
        response.body.nonce,
        response.body.signature
      );

      expect(decryptedResponse.success).toBe(true);
      expect(decryptedResponse.updatedFields).toEqual(['name', 'bio', 'interests']);
    });

    test('should handle unauthorized requests', async () => {
      const response = await request(app)
        .get('/api/user/profile')
        .expect(401);

      // Error responses should not be encrypted
      expect(response.body).not.toHaveProperty('encrypted');
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('No token provided');
    });
  });

  describe('Chat Endpoints Integration', () => {
    beforeEach(() => {
      app.use(apiEncryptionMiddleware());
      
      // Mock auth middleware
      app.use('/api/chat', (req: any, res, next) => {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
          req.user = { userId: 'test-user-123' };
          next();
        } else {
          res.status(401).json({ success: false, error: 'Unauthorized' });
        }
      });

      app.get('/api/chat/conversations', (req: any, res) => {
        res.json({
          success: true,
          conversations: [
            {
              id: 'conv-1',
              participants: ['test-user-123', 'user-456'],
              lastMessage: {
                id: 'msg-1',
                content: 'Hello there!',
                timestamp: Date.now(),
                senderId: 'user-456'
              }
            },
            {
              id: 'conv-2',
              participants: ['test-user-123', 'user-789'],
              lastMessage: {
                id: 'msg-2',
                content: 'How are you?',
                timestamp: Date.now() - 3600000,
                senderId: 'test-user-123'
              }
            }
          ]
        });
      });

      app.post('/api/chat/send', (req: any, res) => {
        const { conversationId, content, type } = req.body;
        res.json({
          success: true,
          message: {
            id: `msg-${Date.now()}`,
            conversationId,
            content,
            type: type || 'text',
            senderId: req.user.userId,
            timestamp: Date.now()
          }
        });
      });

      app.get('/api/chat/:conversationId/messages', (req: any, res) => {
        const { conversationId } = req.params;
        res.json({
          success: true,
          messages: [
            {
              id: 'msg-1',
              conversationId,
              content: 'Hello!',
              senderId: 'user-456',
              timestamp: Date.now() - 7200000
            },
            {
              id: 'msg-2',
              conversationId,
              content: 'Hi there!',
              senderId: 'test-user-123',
              timestamp: Date.now() - 3600000
            }
          ]
        });
      });
    });

    test('should encrypt chat conversations response', async () => {
      const response = await request(app)
        .get('/api/chat/conversations')
        .set('Authorization', `Bearer ${testToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);

      const decryptedResponse = await encryptionService.decryptRequest(
        response.body.data,
        response.body.keyId,
        response.body.nonce,
        response.body.signature
      );

      expect(decryptedResponse.success).toBe(true);
      expect(decryptedResponse.conversations).toHaveLength(2);
      expect(decryptedResponse.conversations[0].id).toBe('conv-1');
    });

    test('should handle encrypted message sending', async () => {
      const messageData = {
        conversationId: 'conv-1',
        content: 'This is an encrypted message',
        type: 'text'
      };

      const encrypted = await encryptionService.encryptResponse(messageData);

      const response = await request(app)
        .post('/api/chat/send')
        .set('Authorization', `Bearer ${testToken}`)
        .send({
          encryptedData: encrypted.data,
          keyId: encrypted.keyId,
          nonce: encrypted.nonce,
          signature: encrypted.signature
        })
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);

      const decryptedResponse = await encryptionService.decryptRequest(
        response.body.data,
        response.body.keyId,
        response.body.nonce,
        response.body.signature
      );

      expect(decryptedResponse.success).toBe(true);
      expect(decryptedResponse.message.content).toBe('This is an encrypted message');
      expect(decryptedResponse.message.senderId).toBe('test-user-123');
    });

    test('should encrypt chat history response', async () => {
      const response = await request(app)
        .get('/api/chat/conv-1/messages')
        .set('Authorization', `Bearer ${testToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);

      const decryptedResponse = await encryptionService.decryptRequest(
        response.body.data,
        response.body.keyId,
        response.body.nonce,
        response.body.signature
      );

      expect(decryptedResponse.success).toBe(true);
      expect(decryptedResponse.messages).toHaveLength(2);
      expect(decryptedResponse.messages[0].conversationId).toBe('conv-1');
    });
  });

  describe('Matching Endpoints Integration', () => {
    beforeEach(() => {
      app.use(apiEncryptionMiddleware());
      
      app.use('/api/match', (req: any, res, next) => {
        req.user = { userId: 'test-user-123' };
        next();
      });

      app.get('/api/match/recommendations', (req: any, res) => {
        res.json({
          success: true,
          recommendations: [
            {
              id: 'user-456',
              name: 'Jane Doe',
              age: 28,
              bio: 'Love hiking and photography',
              photos: ['photo1.jpg', 'photo2.jpg'],
              matchScore: 0.85,
              commonInterests: ['hiking', 'photography']
            },
            {
              id: 'user-789',
              name: 'Alice Smith',
              age: 26,
              bio: 'Foodie and traveler',
              photos: ['photo3.jpg'],
              matchScore: 0.78,
              commonInterests: ['travel', 'food']
            }
          ]
        });
      });

      app.post('/api/match/swipe', (req: any, res) => {
        const { targetUserId, action } = req.body;
        const isMatch = action === 'like' && Math.random() > 0.5;
        
        res.json({
          success: true,
          action,
          targetUserId,
          isMatch,
          matchId: isMatch ? `match-${Date.now()}` : null
        });
      });

      app.get('/api/match/matches', (req: any, res) => {
        res.json({
          success: true,
          matches: [
            {
              id: 'match-1',
              userId: 'user-456',
              name: 'Jane Doe',
              photo: 'photo1.jpg',
              matchedAt: Date.now() - 86400000,
              lastMessage: 'Hey there!'
            }
          ]
        });
      });
    });

    test('should encrypt match recommendations response', async () => {
      const response = await request(app)
        .get('/api/match/recommendations')
        .set('Authorization', `Bearer ${testToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);

      const decryptedResponse = await encryptionService.decryptRequest(
        response.body.data,
        response.body.keyId,
        response.body.nonce,
        response.body.signature
      );

      expect(decryptedResponse.success).toBe(true);
      expect(decryptedResponse.recommendations).toHaveLength(2);
      expect(decryptedResponse.recommendations[0].matchScore).toBe(0.85);
    });

    test('should handle encrypted swipe action', async () => {
      const swipeData = {
        targetUserId: 'user-456',
        action: 'like'
      };

      const encrypted = await encryptionService.encryptResponse(swipeData);

      const response = await request(app)
        .post('/api/match/swipe')
        .set('Authorization', `Bearer ${testToken}`)
        .send({
          encryptedData: encrypted.data,
          keyId: encrypted.keyId,
          nonce: encrypted.nonce,
          signature: encrypted.signature
        })
        .expect(200);

      expect(response.body).toHaveProperty('encrypted', true);

      const decryptedResponse = await encryptionService.decryptRequest(
        response.body.data,
        response.body.keyId,
        response.body.nonce,
        response.body.signature
      );

      expect(decryptedResponse.success).toBe(true);
      expect(decryptedResponse.action).toBe('like');
      expect(decryptedResponse.targetUserId).toBe('user-456');
    });
  });

  describe('Error Handling Integration', () => {
    beforeEach(() => {
      app.use(apiEncryptionMiddleware());
      
      app.post('/api/test/encryption-error', (req, res) => {
        // Simulate an endpoint that causes encryption to fail
        const circularData: any = { name: 'test' };
        circularData.self = circularData;
        res.json(circularData);
      });

      app.post('/api/test/invalid-request', (req, res) => {
        res.status(400).json({ success: false, error: 'Invalid request data' });
      });

      app.post('/api/test/server-error', (req, res) => {
        res.status(500).json({ success: false, error: 'Internal server error' });
      });
    });

    test('should handle encryption failures gracefully', async () => {
      const response = await request(app)
        .post('/api/test/encryption-error')
        .send({ test: 'data' })
        .expect(200);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('ENC_002');
    });

    test('should not encrypt error responses', async () => {
      const response = await request(app)
        .post('/api/test/invalid-request')
        .send({ invalid: 'data' })
        .expect(400);

      expect(response.body).not.toHaveProperty('encrypted');
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Invalid request data');
    });

    test('should handle server errors without encryption', async () => {
      const response = await request(app)
        .post('/api/test/server-error')
        .send({ test: 'data' })
        .expect(500);

      expect(response.body).not.toHaveProperty('encrypted');
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Internal server error');
    });
  });

  describe('Key Rotation Integration', () => {
    test('should handle requests during key rotation', async () => {
      app.use(apiEncryptionMiddleware());
      app.get('/api/test/rotation', (req, res) => {
        res.json({ message: 'Key rotation test', timestamp: Date.now() });
      });

      // Make initial request
      const response1 = await request(app)
        .get('/api/test/rotation')
        .expect(200);

      const keyId1 = response1.body.keyId;

      // Rotate keys
      await encryptionService.rotateKeys();

      // Make request with new key
      const response2 = await request(app)
        .get('/api/test/rotation')
        .expect(200);

      const keyId2 = response2.body.keyId;

      // Keys should be different
      expect(keyId1).not.toBe(keyId2);

      // Both responses should be properly encrypted
      expect(response1.body).toHaveProperty('encrypted', true);
      expect(response2.body).toHaveProperty('encrypted', true);

      // Both should decrypt correctly
      const decrypted1 = await encryptionService.decryptRequest(
        response1.body.data,
        response1.body.keyId,
        response1.body.nonce,
        response1.body.signature
      );

      const decrypted2 = await encryptionService.decryptRequest(
        response2.body.data,
        response2.body.keyId,
        response2.body.nonce,
        response2.body.signature
      );

      expect(decrypted1.message).toBe('Key rotation test');
      expect(decrypted2.message).toBe('Key rotation test');
    });
  });
});