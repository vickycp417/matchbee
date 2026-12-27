import { RecommendationCache } from '../../models/RecommendationCache';

/**
 * Cache Service
 * Handles caching of recommendation results with TTL
 */
class CacheService {
  /**
   * Get a value from cache
   */
  async get(key: string): Promise<any | null> {
    try {
      const entry = await RecommendationCache.findOne({ key });
      
      if (!entry) {
        return null;
      }

      // Check if entry has expired
      if (entry.expiresAt < new Date()) {
        await RecommendationCache.deleteOne({ key });
        return null;
      }

      return entry.value;
    } catch (error) {
      console.error('[AI Service] Cache get error:', error);
      return null;
    }
  }

  /**
   * Set a value in cache with TTL
   */
  async set(key: string, value: any, ttlSeconds: number): Promise<void> {
    try {
      const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

      await RecommendationCache.findOneAndUpdate(
        { key },
        {
          key,
          value,
          expiresAt
        },
        {
          upsert: true,
          new: true
        }
      );

      console.log(`[AI Service] Cache set: ${key} (TTL: ${ttlSeconds}s)`);
    } catch (error) {
      console.error('[AI Service] Cache set error:', error);
      // Don't throw - cache failures should not break the service
    }
  }

  /**
   * Delete a value from cache
   */
  async delete(key: string): Promise<void> {
    try {
      await RecommendationCache.deleteOne({ key });
      console.log(`[AI Service] Cache deleted: ${key}`);
    } catch (error) {
      console.error('[AI Service] Cache delete error:', error);
    }
  }

  /**
   * Clear all cache entries
   */
  async clear(): Promise<void> {
    try {
      await RecommendationCache.deleteMany({});
      console.log('[AI Service] Cache cleared');
    } catch (error) {
      console.error('[AI Service] Cache clear error:', error);
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{ count: number; size: number }> {
    try {
      const count = await RecommendationCache.countDocuments();
      return { count, size: 0 };
    } catch (error) {
      console.error('[AI Service] Cache stats error:', error);
      return { count: 0, size: 0 };
    }
  }
}

export default new CacheService();
