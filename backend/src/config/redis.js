const Redis = require('ioredis');
const env = require('./environment');
const logger = require('../utils/logger');

let client = null;

const createClient = () => {
  const options = {
    host: env.redis.host,
    port: env.redis.port,
    password: env.redis.password || undefined,
    retryStrategy: (times) => {
      if (times > 5) return null; // stop retrying
      return Math.min(times * 200, 2000);
    },
    enableOfflineQueue: false,
    lazyConnect: true,
  };

  if (env.redis.tls) options.tls = {};

  const redis = new Redis(options);

  redis.on('connect', () => logger.info('Redis connected'));
  redis.on('error', (err) => logger.warn('Redis unavailable (cache disabled)', { error: err.message }));
  redis.on('close', () => logger.debug('Redis connection closed'));

  return redis;
};

// Null-safe wrapper so the app runs without Redis in dev
const safeRedis = {
  _client: null,

  async connect() {
    try {
      this._client = createClient();
      await this._client.connect();
    } catch (err) {
      logger.warn('Redis connect failed — running without cache');
      this._client = null;
    }
  },

  async get(key) {
    if (!this._client) return null;
    try { return await this._client.get(key); } catch { return null; }
  },

  async set(key, value, ttlSeconds) {
    if (!this._client) return;
    try {
      if (ttlSeconds) await this._client.setex(key, ttlSeconds, value);
      else await this._client.set(key, value);
    } catch { /* ignore */ }
  },

  async del(key) {
    if (!this._client) return;
    try { await this._client.del(key); } catch { /* ignore */ }
  },

  async publish(channel, message) {
    if (!this._client) return;
    try { await this._client.publish(channel, message); } catch { /* ignore */ }
  },

  async getJson(key) {
    const raw = await this.get(key);
    return raw ? JSON.parse(raw) : null;
  },

  async setJson(key, value, ttlSeconds) {
    await this.set(key, JSON.stringify(value), ttlSeconds);
  },
};

module.exports = safeRedis;
