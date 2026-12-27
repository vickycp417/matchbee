import { createClient, RedisClientType } from 'redis';

type CacheEntry = { value: unknown; expiresAt: number };

const PREFIX = 'matchbee:ai:';
const MAX_LOCAL_ENTRIES = 1_000;
const localCache = new Map<string, CacheEntry>();
const redisUrl = process.env.REDIS_URL;

let redisClient: RedisClientType | undefined;
let redisConnectPromise: Promise<void> | undefined;

function getRedisClient(): RedisClientType | undefined {
  if (!redisUrl) return undefined;
  if (!redisClient) {
    redisClient = createClient({ url: redisUrl });
    redisClient.on('error', (error) => {
      console.warn('[AI Service] Redis cache unavailable:', error.message);
    });
  }
  return redisClient;
}

async function connectRedis(client: RedisClientType): Promise<boolean> {
  if (client.isReady) return true;
  if (!redisConnectPromise) {
    redisConnectPromise = client.connect()
      .then(() => undefined)
      .catch((error) => {
        console.warn('[AI Service] Redis connection failed; using local cache:', error.message);
        redisConnectPromise = undefined;
      });
  }
  await redisConnectPromise;
  return client.isReady;
}

function readLocal(key: string): unknown | null {
  const entry = localCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    localCache.delete(key);
    return null;
  }
  return entry.value;
}

function writeLocal(key: string, value: unknown, ttlSeconds: number): void {
  if (localCache.size >= MAX_LOCAL_ENTRIES && !localCache.has(key)) {
    const oldestKey = localCache.keys().next().value;
    if (oldestKey !== undefined) localCache.delete(oldestKey);
  }
  localCache.set(key, { value, expiresAt: Date.now() + Math.max(1, ttlSeconds) * 1_000 });
}

class CacheService {
  async get<T = unknown>(key: string): Promise<T | null> {
    const client = getRedisClient();
    if (client && await connectRedis(client)) {
      try {
        const raw = await client.get(`${PREFIX}${key}`);
        if (raw !== null) return JSON.parse(raw) as T;
      } catch (error) {
        console.warn('[AI Service] Redis cache read failed:', error);
      }
    }
    return readLocal(key) as T | null;
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    writeLocal(key, value, ttlSeconds);
    const client = getRedisClient();
    if (!client || !await connectRedis(client)) return;
    try {
      await client.set(`${PREFIX}${key}`, JSON.stringify(value), { EX: Math.max(1, ttlSeconds) });
    } catch (error) {
      console.warn('[AI Service] Redis cache write failed:', error);
    }
  }

  async delete(key: string): Promise<void> {
    localCache.delete(key);
    const client = getRedisClient();
    if (client && await connectRedis(client)) {
      try { await client.del(`${PREFIX}${key}`); }
      catch (error) { console.warn('[AI Service] Redis cache delete failed:', error); }
    }
  }

  async clear(): Promise<void> {
    localCache.clear();
    const client = getRedisClient();
    if (!client || !await connectRedis(client)) return;
    try {
      for await (const key of client.scanIterator({ MATCH: `${PREFIX}*`, COUNT: 250 })) {
        await client.del(key);
      }
    } catch (error) {
      console.warn('[AI Service] Redis cache clear failed:', error);
    }
  }

  async getStats(): Promise<{ count: number; size: number }> {
    const client = getRedisClient();
    if (client && await connectRedis(client)) {
      try {
        let count = 0;
        for await (const key of client.scanIterator({ MATCH: `${PREFIX}*`, COUNT: 250 })) {
          if (typeof key === 'string') count++;
        }
        return { count, size: 0 };
      } catch (error) {
        console.warn('[AI Service] Redis cache stats failed:', error);
      }
    }
    return { count: localCache.size, size: 0 };
  }
}

export default new CacheService();
