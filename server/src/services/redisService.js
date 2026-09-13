const Redis = require('ioredis');

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

let redisClient = null;
const inMemoryFallbackCache = new Map();

try {
    const client = new Redis(REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 2000,
        enableOfflineQueue: false,
        retryStrategy: () => null
    });

    client.on('error', () => {
        // Suppress unhandled error event logging when Redis is unavailable locally
    });

    client.connect().then(() => {
        redisClient = client;
        console.log('⚡ Redis Connected successfully');
    }).catch(() => {
        console.warn('⚠️ Redis unavailable locally. Operating with high-performance In-Memory cache fallback.');
        client.disconnect(false);
        redisClient = null;
    });
} catch (e) {
    redisClient = null;
}

async function getCache(key) {
    try {
        if (redisClient && redisClient.status === 'ready') {
            const data = await redisClient.get(key);
            return data ? JSON.parse(data) : null;
        }
    } catch (err) {
        // fall through to in-memory fallback
    }

    const item = inMemoryFallbackCache.get(key);
    if (!item) return null;
    if (item.expiry && Date.now() > item.expiry) {
        inMemoryFallbackCache.delete(key);
        return null;
    }
    return item.value;
}

async function setCache(key, value, ttlSeconds = 300) {
    try {
        if (redisClient && redisClient.status === 'ready') {
            await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
            return;
        }
    } catch (err) {
        // fall through to in-memory fallback
    }

    inMemoryFallbackCache.set(key, {
        value,
        expiry: ttlSeconds ? Date.now() + (ttlSeconds * 1000) : null
    });
}

async function delCache(pattern) {
    try {
        if (redisClient && redisClient.status === 'ready') {
            const keys = await redisClient.keys(pattern);
            if (keys.length > 0) {
                await redisClient.del(keys);
            }
            return;
        }
    } catch (err) { }

    for (const key of inMemoryFallbackCache.keys()) {
        if (key.includes(pattern.replace('*', ''))) {
            inMemoryFallbackCache.delete(key);
        }
    }
}

module.exports = {
    getCache,
    setCache,
    delCache
};
