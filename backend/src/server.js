require('dotenv').config();

const app = require('./app');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const { connectRedis, disconnectRedis, getRedisClient } = require('./config/redis');
const mongoose = require('mongoose');
const http = require('node:http');
const { startReservationCleanup } = require('./jobs');
const { attachSocketServer } = require('./sockets');

app.locals.dependencies = {
  database: 'connecting',
  redis: process.env.REDIS_URL ? 'connecting' : 'disabled',
};

mongoose.connection.on('connected', () => {
  app.locals.dependencies.database = 'connected';
});
mongoose.connection.on('disconnected', () => {
  app.locals.dependencies.database = 'disconnected';
});

const redisClient = getRedisClient();
redisClient?.on('ready', () => {
  app.locals.dependencies.redis = 'connected';
});
redisClient?.on('end', () => {
  app.locals.dependencies.redis = 'disconnected';
});

let stopReservationCleanup;
function ensureReservationCleanup() {
  if (!stopReservationCleanup) {
    stopReservationCleanup = startReservationCleanup();
  }
}

mongoose.connection.on('connected', ensureReservationCleanup);

async function initializeDependencies() {
  const results = await Promise.allSettled([connectDatabase(), connectRedis()]);

  if (results[0].status === 'fulfilled') {
    app.locals.dependencies.database = 'connected';
    ensureReservationCleanup();
    console.log('MongoDB connected');
  } else {
    app.locals.dependencies.database = 'disconnected';
    console.error(`MongoDB unavailable: ${results[0].reason.message}`);
  }

  if (results[1].status === 'fulfilled') {
    app.locals.dependencies.redis = results[1].value ? 'connected' : 'disabled';
    if (results[1].value) {
      console.log('Redis connected');
    }
  } else {
    app.locals.dependencies.redis = 'disconnected';
    console.error(`Redis unavailable: ${results[1].reason.message}`);
  }
}

function startServer() {
  const port = Number(process.env.PORT) || 5000;
  const server = http.createServer(app);
  const io = attachSocketServer(server);
  app.locals.io = io;
  server.listen(port, () => {
    console.log(`SlotRush API listening on port ${port}`);
    void initializeDependencies();
  });

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    stopReservationCleanup?.();
    console.log(`Received ${signal}; closing SlotRush API`);
    server.close(async (error) => {
      if (error) {
        console.error('HTTP server shutdown failed:', error);
        process.exitCode = 1;
      }

      await Promise.allSettled([disconnectDatabase(), disconnectRedis()]);
    });
    io.close();
    server.closeAllConnections?.();
  }

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { initializeDependencies, startServer };
