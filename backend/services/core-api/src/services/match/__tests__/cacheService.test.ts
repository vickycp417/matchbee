import { RecommendationCacheService } from '../cacheService';

describe('RecommendationCacheService', () => {
  let cacheService: RecommendationCacheService;

  beforeEach(() => {
    cacheService = new RecommendationCacheService();
  });

  afterEach(() => {
    cacheService.destroy();
  });

  describe('set and get', () => {
    it('should cache recommendations and retrieve them', () => {
      const userId = 'user123';
      const mode = 'swipeSizzle';
      const recommendations = [
        { _id: 'rec1', name: 'User 1' },
        { _id: 'rec2', name: 'User 2' }
      ];

      cacheService.set(userId, mode, recommendations, 300);
      const cached = cacheService.get(userId, mode);

      expect(cached).toEqual(recommendations);
    });

    it('should return null for non-existent cache', () => {
      const cached = cacheService.get('nonexistent', 'swipeSizzle');
      expect(cached).toBeNull();
    });

    it('should include location in cache key', () => {
      const userId = 'user123';
      const mode = 'swipeSizzle';
      const recommendations = [{ _id: 'rec1', name: 'User 1' }];

      cacheService.set(userId, mode, recommendations, 300, 40.7128, -74.0060);
      const cached = cacheService.get(userId, mode, 40.7128, -74.0060);

      expect(cached).toEqual(recommendations);
    });

    it('should not return cache for different location', () => {
      const userId = 'user123';
      const mode = 'swipeSizzle';
      const recommendations = [{ _id: 'rec1', name: 'User 1' }];

      cacheService.set(userId, mode, recommendations, 300, 40.7128, -74.0060);
      const cached = cacheService.get(userId, mode, 51.5074, -0.1278);

      expect(cached).toBeNull();
    });
  });

  describe('TTL expiration', () => {
    it('should return null for expired cache', (done) => {
      const userId = 'user123';
      const mode = 'swipeSizzle';
      const recommendations = [{ _id: 'rec1', name: 'User 1' }];

      cacheService.set(userId, mode, recommendations, 1); // 1 second TTL

      // Immediately should be cached
      expect(cacheService.get(userId, mode)).toEqual(recommendations);

      // After 1.1 seconds should be expired
      setTimeout(() => {
        expect(cacheService.get(userId, mode)).toBeNull();
        done();
      }, 1100);
    });
  });

  describe('invalidate', () => {
    it('should invalidate cache for specific mode', () => {
      const userId = 'user123';
      const recommendations = [{ _id: 'rec1', name: 'User 1' }];

      cacheService.set(userId, 'swipeSizzle', recommendations, 300);
      cacheService.set(userId, 'ninja', recommendations, 300);

      cacheService.invalidate(userId, 'swipeSizzle');

      expect(cacheService.get(userId, 'swipeSizzle')).toBeNull();
      expect(cacheService.get(userId, 'ninja')).toEqual(recommendations);
    });

    it('should invalidate all cache for user', () => {
      const userId = 'user123';
      const recommendations = [{ _id: 'rec1', name: 'User 1' }];

      cacheService.set(userId, 'swipeSizzle', recommendations, 300);
      cacheService.set(userId, 'ninja', recommendations, 300);

      cacheService.invalidate(userId);

      expect(cacheService.get(userId, 'swipeSizzle')).toBeNull();
      expect(cacheService.get(userId, 'ninja')).toBeNull();
    });
  });

  describe('clear', () => {
    it('should clear all cache', () => {
      const recommendations = [{ _id: 'rec1', name: 'User 1' }];

      cacheService.set('user1', 'swipeSizzle', recommendations, 300);
      cacheService.set('user2', 'ninja', recommendations, 300);

      cacheService.clear();

      expect(cacheService.get('user1', 'swipeSizzle')).toBeNull();
      expect(cacheService.get('user2', 'ninja')).toBeNull();
    });
  });

  describe('getStats', () => {
    it('should return cache statistics', () => {
      const recommendations = [{ _id: 'rec1', name: 'User 1' }];

      cacheService.set('user1', 'swipeSizzle', recommendations, 300);
      cacheService.set('user2', 'ninja', recommendations, 300);

      const stats = cacheService.getStats();

      expect(stats.size).toBe(2);
      expect(stats.entries.length).toBe(2);
      expect(stats.entries[0].ttl).toBe(300);
    });
  });
});
