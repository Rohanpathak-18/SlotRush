const { rateLimit } = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const { getRedisClient } = require('../config/redis');

const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const apiLimit = Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 300;
const authWindowMs = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const authLimit = Number(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS) || 10;

function memoryLimiter(window, limit, message) {
  return rateLimit({
    windowMs: window,
    limit,
    message,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  });
}

function distributedLimiter(prefix, window, limit, message) {
  const store = new RedisStore({
    prefix,
    sendCommand: (...args) => {
      const client = getRedisClient();
      if (!client?.isReady) throw new Error('Redis rate-limit store is unavailable');
      return client.sendCommand(args);
    },
  });
  return rateLimit({
    windowMs: window,
    limit,
    store,
    passOnStoreError: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message,
  });
}

function useRedisWhenReady(prefix, window, limit, message) {
  const memory = memoryLimiter(window, limit, message);
  let distributed;

  return (request, response, next) => {
    const client = getRedisClient();
    if (!client?.isReady) return memory(request, response, next);

    distributed ||= distributedLimiter(prefix, window, limit, message);
    return distributed(request, response, next);
  };
}

const apiMessage = {
  status: 'error',
  message: 'Too many requests. Please try again later.',
};
const authMessage = {
  status: 'error',
  message: 'Too many authentication attempts. Please try again later.',
};

const apiLimiter = useRedisWhenReady('slotrush:rate:api:', windowMs, apiLimit, apiMessage);
const authLimiter = useRedisWhenReady('slotrush:rate:auth:', authWindowMs, authLimit, authMessage);

module.exports = { apiLimiter, authLimiter };
