import { createClient } from 'redis';

const redisClient = createClient({
  url: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  socket: { reconnectStrategy: (retries) => Math.min(retries * 250, 5000) },
});

redisClient.on('error', (error) => {
  console.error('[Redis] Client error:', error.message);
});

export async function connectRedis(): Promise<void> {
  if (!redisClient.isOpen) await redisClient.connect();
  await redisClient.ping();
}

export { redisClient };
