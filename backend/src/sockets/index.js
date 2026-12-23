const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../modules/users/models/User');
const mongoose = require('mongoose');
const { createAdapter } = require('@socket.io/redis-adapter');
const { getRedisClient } = require('../config/redis');

function readCookie(cookieHeader, name) {
  const cookie = cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : null;
}

function attachSocketServer(httpServer) {
  const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const io = new Server(httpServer, {
    path: '/api/socket.io',
    cors: { credentials: true, origin: allowedOrigins },
    transports: ['websocket', 'polling'],
  });
  const adapterClients = [];
  io.adapterReady = Promise.resolve()
    .then(async () => {
      const redis = getRedisClient();
      if (!redis) return;
      const publisher = redis.duplicate();
      const subscriber = redis.duplicate();
      adapterClients.push(publisher, subscriber);
      await Promise.all([publisher.connect(), subscriber.connect()]);
      io.adapter(createAdapter(publisher, subscriber));
    })
    .catch((error) => {
      void Promise.allSettled(
        adapterClients.map((client) => (client.isOpen ? client.quit() : Promise.resolve()))
      );
      adapterClients.length = 0;
      console.error('Socket.IO Redis adapter unavailable; using local delivery:', error.message);
    });
  io.adapterClients = adapterClients;

  io.use(async (socket, next) => {
    try {
      const bearer = socket.handshake.auth?.token;
      const token = bearer || readCookie(socket.handshake.headers.cookie, 'slotrush_token');
      if (!token) return next();
      if (!process.env.JWT_SECRET) return next(new Error('Authentication required'));
      const payload = jwt.verify(token, process.env.JWT_SECRET, {
        issuer: 'slotrush-api',
        audience: 'slotrush-web',
      });
      const user = await User.findById(payload.sub).select('_id');
      if (!user) return next(new Error('Authentication required'));
      socket.data.userId = user.id;
      return next();
    } catch {
      return next(new Error('Authentication required'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.data.userId) socket.join(`user:${socket.data.userId}`);
    socket.on('event:watch', (eventId) => {
      if (mongoose.isValidObjectId(eventId)) socket.join(`event:${eventId}`);
    });
    socket.emit('connection:ready', { connected: true });
  });

  global.slotRushIo = io;
  return io;
}

module.exports = { attachSocketServer };
