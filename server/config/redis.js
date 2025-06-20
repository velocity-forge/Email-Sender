import Redis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

const redisUrl = `${process.env.REDIS_TLS === 'true' ? 'rediss' : 'redis'}://:${process.env.REDIS_PASSWORD || ''}@${process.env.REDIS_HOST || 'localhost'}:${process.env.REDIS_PORT || 6379}/${process.env.REDIS_DATABASE_INDEX || 0}`;

const redis = new Redis(redisUrl, {
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  maxRetriesPerRequest: null,
  connectTimeout: 60000,
  commandTimeout: 15000,
  enableReadyCheck: true,
  enableOfflineQueue: true,
});

redis.on('connect', () => {
  console.log('Connected to Redis');
});

redis.on('error', (err) => {
  console.error('Redis connection error:', err);
});

redis.on('close', () => {
  console.warn('Redis connection closed');
});

redis.on('reconnecting', (timeToReconnect) => {
  console.info(`Redis reconnecting in ${timeToReconnect}ms`);
});

export default redis; 