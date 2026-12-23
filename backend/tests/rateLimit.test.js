jest.mock('../src/config/redis', () => ({ getRedisClient: jest.fn(() => null) }));

const { getRedisClient } = require('../src/config/redis');
const { apiLimiter, authLimiter } = require('../src/middleware/rateLimit.middleware');

describe('rate limit middleware startup', () => {
  test('does not initialize Redis-backed stores before Redis is ready', () => {
    expect(apiLimiter).toEqual(expect.any(Function));
    expect(authLimiter).toEqual(expect.any(Function));
    expect(getRedisClient).not.toHaveBeenCalled();
  });
});
