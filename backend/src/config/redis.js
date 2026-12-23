const { createClient } = require('redis');

let client;
let connectionPromise;

function getRedisClient() {
  if (!client) {
    const url = process.env.REDIS_URL;
    if (!url) {
      return null;
    }

    client = createClient({
      url,
      socket: {
        reconnectStrategy(retries) {
          if (retries > 5) {
            return new Error('Redis reconnection attempts exhausted');
          }

          return Math.min(250 * 2 ** retries, 2000);
        },
      },
    });
    client.on('error', (error) => {
      console.error('Redis client error:', error.message);
    });
  }

  return client;
}

async function connectRedis() {
  const redisClient = getRedisClient();
  if (!redisClient) {
    return null;
  }

  if (redisClient.isReady) {
    return redisClient;
  }

  if (!connectionPromise) {
    connectionPromise = redisClient.connect().finally(() => {
      connectionPromise = null;
    });
  }

  await connectionPromise;
  return redisClient;
}

async function disconnectRedis() {
  if (client?.isReady) {
    await client.quit();
  } else if (client?.isOpen) {
    await client.disconnect();
  }
}

module.exports = { connectRedis, disconnectRedis, getRedisClient };
