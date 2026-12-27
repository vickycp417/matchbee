import mongoose from 'mongoose';
import { getRecommendedProfilesService } from '../matchService';
import { getRecommendationCacheService } from '../cacheService';
import { getAIServiceClient } from '../../clients/aiServiceClient';
import User from '../../../models/User';
import Filter from '../../../models/Filter';
import Match from '../../../models/Match';

// Mock the AI Service client
jest.mock('../../clients/aiServiceClient');

describe('getRecommendedProfilesService with AI Service Integration', () => {
  const mockAIServiceClient = getAIServiceClient as jest.MockedFunction<typeof getAIServiceClient>;
  let cacheService = getRecommendationCacheService();

  beforeEach(() => {
    jest.clearAllMocks();
    cacheService.clear();
  });

  afterEach(() => {
    cacheService.destroy();
  });

  describe('caching behavior', () => {
    it('should return cached recommendations on second call', async () => {
      const userId = new mongoose.Types.ObjectId().toString();
      const mockRecommendations = {
        success: true,
        recommendations: [
          { userId: 'user1', score: 0.95, photoScores: [0.9], faceAnalysis: { quality: 0.95 }, modeAdjustment: 0.05 }
        ],
        cached: false,
        ttl: 300
      };

      mockAIServiceClient.mockReturnValue({
        getRecommendations: jest.fn().mockResolvedValue(mockRecommendations),
        analyzePhotos: jest.fn(),
        analyzeFaces: jest.fn(),
        getDiscoveryCategories: jest.fn(),
        healthCheck: jest.fn()
      } as any);

      // First call should hit AI Service
      const result1 = await getRecommendedProfilesService(
        { userId, limit: 20, page: 1 },
        'swipeSizzle'
      );

      expect(result1.cached).toBe(false);

      // Second call should use cache
      const result2 = await getRecommendedProfilesService(
        { userId, limit: 20, page: 1 },
        'swipeSizzle'
      );

      expect(result2.cached).toBe(true);
    });

    it('should not cache results for page > 1', async () => {
      const userId = new mongoose.Types.ObjectId().toString();
      const mockRecommendations = {
        success: true,
        recommendations: [
          { userId: 'user1', score: 0.95, photoScores: [0.9], faceAnalysis: { quality: 0.95 }, modeAdjustment: 0.05 }
        ],
        cached: false,
        ttl: 300
      };

      mockAIServiceClient.mockReturnValue({
        getRecommendations: jest.fn().mockResolvedValue(mockRecommendations),
        analyzePhotos: jest.fn(),
        analyzeFaces: jest.fn(),
        getDiscoveryCategories: jest.fn(),
        healthCheck: jest.fn()
      } as any);

      // Call with page 2
      const result = await getRecommendedProfilesService(
        { userId, limit: 20, page: 2 },
        'swipeSizzle'
      );

      expect(result.cached).toBe(false);
    });
  });

  describe('fallback behavior', () => {
    it('should use local scoring when AI Service returns empty', async () => {
      const userId = new mongoose.Types.ObjectId().toString();
      const mockRecommendations = {
        success: true,
        recommendations: [],
        cached: false,
        ttl: 300
      };

      mockAIServiceClient.mockReturnValue({
        getRecommendations: jest.fn().mockResolvedValue(mockRecommendations),
        analyzePhotos: jest.fn(),
        analyzeFaces: jest.fn(),
        getDiscoveryCategories: jest.fn(),
        healthCheck: jest.fn()
      } as any);

      // Should not throw and should use local scoring
      const result = await getRecommendedProfilesService(
        { userId, limit: 20, page: 1 },
        'swipeSizzle'
      );

      expect(result).toBeDefined();
      expect(result.users).toBeDefined();
    });

    it('should use local scoring when AI Service fails', async () => {
      const userId = new mongoose.Types.ObjectId().toString();

      mockAIServiceClient.mockReturnValue({
        getRecommendations: jest.fn().mockRejectedValue(new Error('AI Service unavailable')),
        analyzePhotos: jest.fn(),
        analyzeFaces: jest.fn(),
        getDiscoveryCategories: jest.fn(),
        healthCheck: jest.fn()
      } as any);

      // Should not throw and should use local scoring
      const result = await getRecommendedProfilesService(
        { userId, limit: 20, page: 1 },
        'swipeSizzle'
      );

      expect(result).toBeDefined();
      expect(result.users).toBeDefined();
    });
  });

  describe('response format', () => {
    it('should maintain unchanged response format for clients', async () => {
      const userId = new mongoose.Types.ObjectId().toString();
      const mockRecommendations = {
        success: true,
        recommendations: [
          { userId: 'user1', score: 0.95, photoScores: [0.9], faceAnalysis: { quality: 0.95 }, modeAdjustment: 0.05 }
        ],
        cached: false,
        ttl: 300
      };

      mockAIServiceClient.mockReturnValue({
        getRecommendations: jest.fn().mockResolvedValue(mockRecommendations),
        analyzePhotos: jest.fn(),
        analyzeFaces: jest.fn(),
        getDiscoveryCategories: jest.fn(),
        healthCheck: jest.fn()
      } as any);

      const result = await getRecommendedProfilesService(
        { userId, limit: 20, page: 1 },
        'swipeSizzle'
      );

      // Verify response structure matches original format
      expect(result).toHaveProperty('users');
      expect(result).toHaveProperty('pagination');
      expect(result).toHaveProperty('mode');
      expect(result).toHaveProperty('modeStats');
      expect(result).toHaveProperty('fatigueStatus');
      expect(result.pagination).toHaveProperty('page');
      expect(result.pagination).toHaveProperty('limit');
      expect(result.pagination).toHaveProperty('total');
      expect(result.pagination).toHaveProperty('hasMore');
    });
  });
});
