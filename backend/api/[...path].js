require('dotenv').config();

const http = require('node:http');
const { timingSafeEqual } = require('node:crypto');
const app = require('../src/app');
const { connectDatabase } = require('../src/config/db');
const { attachSocketServer } = require('../src/sockets');
const { expireReservations } = require('../src/modules/bookings/services/booking.service');

let databaseConnection;
const server = http.createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;

  if (path === '/api/health/live') {
    app(request, response);
    return;
  }

  if (path === '/api/internal/expire-reservations') {
    const expected = process.env.CRON_SECRET || '';
    const provided = (request.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const expectedBuffer = Buffer.from(expected);
    const providedBuffer = Buffer.from(provided);
    if (
      !expected ||
      expectedBuffer.length !== providedBuffer.length ||
      !timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
      response.writeHead(401, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ status: 'error', message: 'Unauthorized' }));
      return;
    }

    try {
      await ensureDatabase();
      const expiredCount = await expireReservations();
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ status: 'ok', expiredCount }));
    } catch (error) {
      console.error('Scheduled reservation cleanup failed:', error.message);
      response.writeHead(503, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ status: 'error', message: 'Cleanup unavailable' }));
    }
    return;
  }

  try {
    await ensureDatabase();
    app.locals.dependencies = { ...(app.locals.dependencies || {}), database: 'connected' };
    app(request, response);
  } catch (error) {
    app.locals.dependencies = { ...(app.locals.dependencies || {}), database: 'disconnected' };
    console.error('MongoDB unavailable:', error.message);
    response.writeHead(503, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ status: 'error', message: 'Database unavailable' }));
  }
});

async function ensureDatabase() {
  if (!databaseConnection) {
    databaseConnection = connectDatabase().catch((error) => {
      databaseConnection = undefined;
      throw error;
    });
  }
  return databaseConnection;
}

app.locals.dependencies = { database: 'connecting', redis: process.env.REDIS_URL ? 'configured' : 'disabled' };
const io = attachSocketServer(server);
app.locals.io = io;

module.exports = server;
