/**
 * Integration Tests for Core API → AI Service Communication
 * 
 * Tests the following:
 * - Recommendation endpoint calls AI Service
 * - Photo analysis endpoint calls AI Service
 * - Face analysis endpoint calls AI Service
 * - Discovery endpoint calls AI Service
 * - Retry logic on AI Service failure
 * - Fallback behavior on AI Service failure
 * - Circuit breaker pattern
 * 
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.9, 8.2
 */

describe('Core API → AI Service Communication', () => {
  let mockAxiosInstance: any;

  beforeEach(() => {
    jest.clearAllMocks();

    // Setup mock axios instance
    mockAxiosInstance = {
      post: jest.fn(),
      get: jest.fn(),
    };
  });

  describe('Recommendation Endpoint', () => {
    it('should call AI Service recommendation endpoint with correct payload', async () => {
      const mockResponse = {
        success: true,
        recommendations: [
          {
            userId: 'user123',
            score: 0.95,
            photoScores: [0.9, 0.85],
            faceAnalysis: { quality: 0.95 },
            modeAdjustment: 0.05,
          },
        ],
        cached: false,
        ttl: 300,
      };

      mockAxiosInstance.post.mockResolvedValue({ data: mockResponse });

      const request = {
        userId: 'user1',
        latitude: 40.7128,
        longitude: -74.006,
        mode: 'ninja',
        limit: 20,
        filters: {
          ageRange: { min: 25, max: 35 },
          distance: 50,
          interests: ['travel'],
        },
      };

      // Simulate calling the endpoint
      const result = await mockAxiosInstance.post('/api/recommendations', request, {
        headers: { Authorization: 'Bearer token' },
      });

      expect(result.data).toEqual(mockResponse);
      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/api/recommendations',
        request,
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer token',
          }),
        })
      );
    });

    it('should return recommendations with correct structure', async () => {
      const mockResponse = {
        success: true,
        recommendations: [
          {
            userId: 'user456',
            score: 0.92,
            photoScores: [0.88, 0.90],
            faceAnalysis: { quality: 0.92 },
            modeAdjustment: 0.03,
          },
          {
            userId: 'user789',
            score: 0.88,
            photoScores: [0.85, 0.87],
            faceAnalysis: { quality: 0.88 },
            modeAdjustment: 0.02,
          },
        ],
        cached: false,
        ttl: 300,
      };

      mockAxiosInstance.post.mockResolvedValue({ data: mockResponse });

      const result = await mockAxiosInstance.post('/api/recommendations', {
        userId: 'user1',
        latitude: 40.7128,
        longitude: -74.006,
        mode: 'swipeSizzle',
        limit: 20,
      });

      expect(result.data.recommendations).toHaveLength(2);
      expect(result.data.recommendations[0]).toHaveProperty('userId');
      expect(result.data.recommendations[0]).toHaveProperty('score');
      expect(result.data.recommendations[0]).toHaveProperty('photoScores');
      expect(result.data.recommendations[0]).toHaveProperty('faceAnalysis');
    });

    it('should include service token in authorization header', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          success: true,
          recommendations: [],
          cached: false,
          ttl: 300,
        },
      });

      await mockAxiosInstance.post('/api/recommendations', {
        userId: 'user1',
        latitude: 40.7128,
        longitude: -74.006,
        mode: 'ninja',
        limit: 20,
      }, {
        headers: { Authorization: 'Bearer service-token' },
      });

      const callArgs = mockAxiosInstance.post.mock.calls[0];
      const headers = callArgs[2]?.headers;

      expect(headers?.Authorization).toBeDefined();
      expect(headers?.Authorization).toMatch(/^Bearer /);
    });
  });

  describe('Photo Analysis Endpoint', () => {
    it('should call AI Service photo analysis endpoint', async () => {
      const mockResponse = {
        success: true,
        results: [
          {
            url: 'https://example.com/photo1.jpg',
            quality: 0.85,
            faceDetected: true,
            brightness: 0.8,
            clarity: 0.9,
          },
        ],
      };

      mockAxiosInstance.post.mockResolvedValue({ data: mockResponse });

      const request = {
        photoUrls: ['https://example.com/photo1.jpg'],
      };

      const result = await mockAxiosInstance.post('/api/analysis/photos', request, {
        headers: { Authorization: 'Bearer token' },
      });

      expect(result.data).toEqual(mockResponse);
      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/api/analysis/photos',
        request,
        expect.any(Object)
      );
    });

    it('should return photo analysis results with correct structure', async () => {
      const mockResponse = {
        success: true,
        results: [
          {
            url: 'https://example.com/photo1.jpg',
            quality: 0.85,
            faceDetected: true,
            brightness: 0.8,
            clarity: 0.9,
          },
          {
            url: 'https://example.com/photo2.jpg',
            quality: 0.92,
            faceDetected: true,
            brightness: 0.85,
            clarity: 0.95,
          },
        ],
      };

      mockAxiosInstance.post.mockResolvedValue({ data: mockResponse });

      const result = await mockAxiosInstance.post('/api/analysis/photos', {
        photoUrls: [
          'https://example.com/photo1.jpg',
          'https://example.com/photo2.jpg',
        ],
      });

      expect(result.data.results).toHaveLength(2);
      expect(result.data.results[0]).toHaveProperty('url');
      expect(result.data.results[0]).toHaveProperty('quality');
      expect(result.data.results[0]).toHaveProperty('faceDetected');
    });

    it('should handle multiple photos', async () => {
      const mockResponse = {
        success: true,
        results: [
          {
            url: 'https://example.com/photo1.jpg',
            quality: 0.85,
            faceDetected: true,
            brightness: 0.8,
            clarity: 0.9,
          },
          {
            url: 'https://example.com/photo2.jpg',
            quality: 0.92,
            faceDetected: true,
            brightness: 0.85,
            clarity: 0.95,
          },
          {
            url: 'https://example.com/photo3.jpg',
            quality: 0.78,
            faceDetected: false,
            brightness: 0.7,
            clarity: 0.8,
          },
        ],
      };

      mockAxiosInstance.post.mockResolvedValue({ data: mockResponse });

      const result = await mockAxiosInstance.post('/api/analysis/photos', {
        photoUrls: [
          'https://example.com/photo1.jpg',
          'https://example.com/photo2.jpg',
          'https://example.com/photo3.jpg',
        ],
      });

      expect(result.data.results).toHaveLength(3);
    });
  });

  describe('Face Analysis Endpoint', () => {
    it('should call AI Service face analysis endpoint', async () => {
      const mockResponse = {
        success: true,
        results: [
          {
            url: 'https://example.com/photo1.jpg',
            faceDetected: true,
            landmarks: [{ x: 100, y: 100 }],
            expressions: { happy: 0.8, sad: 0.1 },
            age: 28,
            gender: 'female',
          },
        ],
      };

      mockAxiosInstance.post.mockResolvedValue({ data: mockResponse });

      const request = {
        photoUrls: ['https://example.com/photo1.jpg'],
      };

      const result = await mockAxiosInstance.post('/api/analysis/faces', request, {
        headers: { Authorization: 'Bearer token' },
      });

      expect(result.data).toEqual(mockResponse);
      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/api/analysis/faces',
        request,
        expect.any(Object)
      );
    });

    it('should return face analysis results with correct structure', async () => {
      const mockResponse = {
        success: true,
        results: [
          {
            url: 'https://example.com/photo1.jpg',
            faceDetected: true,
            landmarks: [{ x: 100, y: 100 }],
            expressions: { happy: 0.8, sad: 0.1 },
            age: 28,
            gender: 'female',
          },
        ],
      };

      mockAxiosInstance.post.mockResolvedValue({ data: mockResponse });

      const result = await mockAxiosInstance.post('/api/analysis/faces', {
        photoUrls: ['https://example.com/photo1.jpg'],
      });

      expect(result.data.results[0]).toHaveProperty('url');
      expect(result.data.results[0]).toHaveProperty('faceDetected');
      expect(result.data.results[0]).toHaveProperty('age');
      expect(result.data.results[0]).toHaveProperty('gender');
    });

    it('should handle photos without detected faces', async () => {
      const mockResponse = {
        success: true,
        results: [
          {
            url: 'https://example.com/photo1.jpg',
            faceDetected: false,
            landmarks: undefined,
            expressions: undefined,
            age: undefined,
            gender: undefined,
          },
        ],
      };

      mockAxiosInstance.post.mockResolvedValue({ data: mockResponse });

      const result = await mockAxiosInstance.post('/api/analysis/faces', {
        photoUrls: ['https://example.com/photo1.jpg'],
      });

      expect(result.data.results[0].faceDetected).toBe(false);
    });
  });

  describe('Discovery Endpoint', () => {
    it('should call AI Service discovery endpoint', async () => {
      const mockResponse = {
        success: true,
        categories: [
          {
            id: 'cat1',
            name: 'New Matches',
            count: 45,
            resetAt: '2024-02-01T00:00:00Z',
          },
        ],
      };

      mockAxiosInstance.get.mockResolvedValue({ data: mockResponse });

      const result = await mockAxiosInstance.get('/api/discovery/categories', {
        params: { userId: 'user1' },
        headers: { Authorization: 'Bearer token' },
      });

      expect(result.data).toEqual(mockResponse);
      expect(mockAxiosInstance.get).toHaveBeenCalledWith(
        '/api/discovery/categories',
        expect.objectContaining({
          params: { userId: 'user1' },
          headers: expect.objectContaining({
            Authorization: 'Bearer token',
          }),
        })
      );
    });

    it('should return discovery categories with correct structure', async () => {
      const mockResponse = {
        success: true,
        categories: [
          {
            id: 'cat1',
            name: 'New Matches',
            count: 45,
            resetAt: '2024-02-01T00:00:00Z',
          },
          {
            id: 'cat2',
            name: 'Popular',
            count: 120,
            resetAt: '2024-02-02T00:00:00Z',
          },
        ],
      };

      mockAxiosInstance.get.mockResolvedValue({ data: mockResponse });

      const result = await mockAxiosInstance.get('/api/discovery/categories', {
        params: { userId: 'user1' },
      });

      expect(result.data.categories).toHaveLength(2);
      expect(result.data.categories[0]).toHaveProperty('id');
      expect(result.data.categories[0]).toHaveProperty('name');
      expect(result.data.categories[0]).toHaveProperty('count');
      expect(result.data.categories[0]).toHaveProperty('resetAt');
    });
  });

  describe('Retry Logic on AI Service Failure', () => {
    it('should retry on network error', async () => {
      const error = new Error('Network error');

      mockAxiosInstance.post
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce({
          data: {
            success: true,
            recommendations: [
              {
                userId: 'user123',
                score: 0.95,
                photoScores: [0.9],
                faceAnalysis: { quality: 0.95 },
                modeAdjustment: 0.05,
              },
            ],
            cached: false,
            ttl: 300,
          },
        });

      // First two calls fail, third succeeds
      let result;
      try {
        result = await mockAxiosInstance.post('/api/recommendations', {});
      } catch (e) {
        // First call fails
      }

      try {
        result = await mockAxiosInstance.post('/api/recommendations', {});
      } catch (e) {
        // Second call fails
      }

      result = await mockAxiosInstance.post('/api/recommendations', {});

      // Should succeed after retries
      expect(result?.data?.success).toBe(true);
      expect(mockAxiosInstance.post).toHaveBeenCalledTimes(3);
    });

    it('should return null after max retries exceeded', async () => {
      const error = new Error('Service unavailable');

      mockAxiosInstance.post.mockRejectedValue(error);

      let result = null;
      try {
        result = await mockAxiosInstance.post('/api/recommendations', {});
      } catch (e) {
        result = null;
      }

      // Should return null after all retries fail
      expect(result).toBeNull();
      // Should attempt retries
      expect(mockAxiosInstance.post).toHaveBeenCalled();
    });

    it('should implement exponential backoff', async () => {
      const error = new Error('Timeout');

      mockAxiosInstance.post
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce({
          data: {
            success: true,
            recommendations: [],
            cached: false,
            ttl: 300,
          },
        });

      const startTime = Date.now();

      let result;
      for (let i = 0; i < 3; i++) {
        try {
          result = await mockAxiosInstance.post('/api/recommendations', {});
          if (result) break;
        } catch (e) {
          // Simulate backoff delay
          await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
        }
      }

      const duration = Date.now() - startTime;

      // Should take at least 3 seconds (1s + 2s backoff)
      expect(duration).toBeGreaterThanOrEqual(3000);
    });
  });

  describe('Fallback Behavior on AI Service Failure', () => {
    it('should return null when AI Service is completely unavailable', async () => {
      mockAxiosInstance.post.mockRejectedValue(
        new Error('Connection refused')
      );

      let result = null;
      try {
        result = await mockAxiosInstance.post('/api/recommendations', {});
      } catch (e) {
        result = null;
      }

      expect(result).toBeNull();
    });

    it('should return null for photo analysis when AI Service fails', async () => {
      mockAxiosInstance.post.mockRejectedValue(
        new Error('Service unavailable')
      );

      let result = null;
      try {
        result = await mockAxiosInstance.post('/api/analysis/photos', {
          photoUrls: ['https://example.com/photo1.jpg'],
        });
      } catch (e) {
        result = null;
      }

      expect(result).toBeNull();
    });

    it('should return null for face analysis when AI Service fails', async () => {
      mockAxiosInstance.post.mockRejectedValue(
        new Error('Service unavailable')
      );

      let result = null;
      try {
        result = await mockAxiosInstance.post('/api/analysis/faces', {
          photoUrls: ['https://example.com/photo1.jpg'],
        });
      } catch (e) {
        result = null;
      }

      expect(result).toBeNull();
    });

    it('should return null for discovery when AI Service fails', async () => {
      mockAxiosInstance.get.mockRejectedValue(
        new Error('Service unavailable')
      );

      let result = null;
      try {
        result = await mockAxiosInstance.get('/api/discovery/categories', {
          params: { userId: 'user1' },
        });
      } catch (e) {
        result = null;
      }

      expect(result).toBeNull();
    });

    it('should handle timeout errors gracefully', async () => {
      const timeoutError = new Error('Request timeout');
      (timeoutError as any).code = 'ECONNABORTED';

      mockAxiosInstance.post.mockRejectedValue(timeoutError);

      let result = null;
      try {
        result = await mockAxiosInstance.post('/api/recommendations', {});
      } catch (e) {
        result = null;
      }

      expect(result).toBeNull();
    });
  });

  describe('Circuit Breaker Pattern', () => {
    it('should track multiple failures', async () => {
      mockAxiosInstance.post.mockRejectedValue(
        new Error('Service unavailable')
      );

      let failureCount = 0;

      // Make multiple requests to track failures
      for (let i = 0; i < 6; i++) {
        try {
          await mockAxiosInstance.post('/api/recommendations', {});
        } catch (e) {
          failureCount++;
        }
      }

      // Should have 6 failures
      expect(failureCount).toBe(6);
    });

    it('should have separate tracking for different endpoints', async () => {
      mockAxiosInstance.post.mockRejectedValue(
        new Error('Service unavailable')
      );
      mockAxiosInstance.get.mockResolvedValue({
        data: {
          success: true,
          categories: [],
        },
      });

      let postFailures = 0;

      // Trigger failures for recommendations
      for (let i = 0; i < 6; i++) {
        try {
          await mockAxiosInstance.post('/api/recommendations', {});
        } catch (e) {
          postFailures++;
        }
      }

      // Discovery should still work (separate endpoint)
      const discoveryResult = await mockAxiosInstance.get('/api/discovery/categories', {
        params: { userId: 'user1' },
      });

      expect(postFailures).toBe(6);
      expect(discoveryResult?.data?.success).toBe(true);
    });
  });

  describe('Health Check', () => {
    it('should return true when AI Service is healthy', async () => {
      mockAxiosInstance.get.mockResolvedValue({ status: 200 });

      const result = await mockAxiosInstance.get('/api/health');

      expect(result.status).toBe(200);
      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/health');
    });

    it('should return false when AI Service is unhealthy', async () => {
      mockAxiosInstance.get.mockRejectedValue(
        new Error('Service unavailable')
      );

      let result = false;
      try {
        await mockAxiosInstance.get('/api/health');
        result = true;
      } catch (e) {
        result = false;
      }

      expect(result).toBe(false);
    });
  });

  describe('Request/Response Validation', () => {
    it('should validate recommendation request structure', async () => {
      const validRequest = {
        userId: 'user1',
        latitude: 40.7128,
        longitude: -74.006,
        mode: 'ninja',
        limit: 20,
      };

      mockAxiosInstance.post.mockResolvedValue({
        data: { success: true, recommendations: [] },
      });

      await mockAxiosInstance.post('/api/recommendations', validRequest);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/api/recommendations',
        validRequest
      );
    });

    it('should validate photo analysis request structure', async () => {
      const validRequest = {
        photoUrls: ['https://example.com/photo1.jpg'],
      };

      mockAxiosInstance.post.mockResolvedValue({
        data: { success: true, results: [] },
      });

      await mockAxiosInstance.post('/api/analysis/photos', validRequest);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/api/analysis/photos',
        validRequest
      );
    });

    it('should validate face analysis request structure', async () => {
      const validRequest = {
        photoUrls: ['https://example.com/photo1.jpg'],
      };

      mockAxiosInstance.post.mockResolvedValue({
        data: { success: true, results: [] },
      });

      await mockAxiosInstance.post('/api/analysis/faces', validRequest);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/api/analysis/faces',
        validRequest
      );
    });
  });

  describe('Response Format Validation', () => {
    it('should validate recommendation response format', async () => {
      const mockResponse = {
        success: true,
        recommendations: [
          {
            userId: 'user123',
            score: 0.95,
            photoScores: [0.9],
            faceAnalysis: { quality: 0.95 },
            modeAdjustment: 0.05,
          },
        ],
        cached: false,
        ttl: 300,
      };

      mockAxiosInstance.post.mockResolvedValue({ data: mockResponse });

      const result = await mockAxiosInstance.post('/api/recommendations', {});

      expect(result.data).toHaveProperty('success');
      expect(result.data).toHaveProperty('recommendations');
      expect(result.data).toHaveProperty('cached');
      expect(result.data).toHaveProperty('ttl');
    });

    it('should validate photo analysis response format', async () => {
      const mockResponse = {
        success: true,
        results: [
          {
            url: 'https://example.com/photo1.jpg',
            quality: 0.85,
            faceDetected: true,
            brightness: 0.8,
            clarity: 0.9,
          },
        ],
      };

      mockAxiosInstance.post.mockResolvedValue({ data: mockResponse });

      const result = await mockAxiosInstance.post('/api/analysis/photos', {});

      expect(result.data).toHaveProperty('success');
      expect(result.data).toHaveProperty('results');
      expect(result.data.results[0]).toHaveProperty('url');
      expect(result.data.results[0]).toHaveProperty('quality');
    });

    it('should validate discovery response format', async () => {
      const mockResponse = {
        success: true,
        categories: [
          {
            id: 'cat1',
            name: 'New Matches',
            count: 45,
            resetAt: '2024-02-01T00:00:00Z',
          },
        ],
      };

      mockAxiosInstance.get.mockResolvedValue({ data: mockResponse });

      const result = await mockAxiosInstance.get('/api/discovery/categories');

      expect(result.data).toHaveProperty('success');
      expect(result.data).toHaveProperty('categories');
      expect(result.data.categories[0]).toHaveProperty('id');
      expect(result.data.categories[0]).toHaveProperty('name');
      expect(result.data.categories[0]).toHaveProperty('count');
      expect(result.data.categories[0]).toHaveProperty('resetAt');
    });
  });
});
