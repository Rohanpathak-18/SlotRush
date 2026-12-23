const cookieParser = require('cookie-parser');
const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const { apiLimiter } = require('./middleware/rateLimit.middleware');
const { errorHandler, notFoundHandler } = require('./middleware/error.middleware');
const authRoutes = require('./modules/auth/routes/auth.routes');
const eventRoutes = require('./modules/events/routes/event.routes');
const bookingRoutes = require('./modules/bookings/routes/booking.routes');
const paymentRoutes = require('./modules/payments/routes/payment.routes');
const notificationRoutes = require('./modules/notifications/routes/notification.routes');
const waitlistRoutes = require('./modules/waitlist/routes/waitlist.routes');
const userRoutes = require('./modules/users/routes/user.routes');
const analyticsRoutes = require('./modules/analytics/routes/analytics.routes');
const {
  metricsContentType,
  metricsMiddleware,
  renderMetrics,
  setDependencyMetrics,
} = require('./observability/metrics');
const { timingSafeEqual } = require('node:crypto');

const app = express();
app.set('trust proxy', Math.max(0, Number(process.env.TRUST_PROXY) || 0));
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.use(helmet());
app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      const error = new Error('Origin is not allowed by CORS');
      error.statusCode = 403;
      callback(error);
    },
  })
);
app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(cookieParser());
app.use(metricsMiddleware);
app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/waitlist', waitlistRoutes);
app.use('/api/users', userRoutes);
app.use('/api/analytics', analyticsRoutes);

app.get('/api/health/live', (_request, response) => {
  response.status(200).json({ status: 'ok', service: 'slotrush-api' });
});

app.get('/api/health', (_request, response) => {
  const dependencies = app.locals.dependencies || { database: 'disconnected', redis: 'disabled' };
  const ready = dependencies.database === 'connected';

  response.status(ready ? 200 : 503).json({
    status: ready ? 'ready' : 'degraded',
    service: 'slotrush-api',
    dependencies,
  });
});

app.get('/metrics', async (request, response) => {
  const expectedToken = process.env.METRICS_TOKEN;
  if (process.env.NODE_ENV === 'production' && !expectedToken) {
    response.sendStatus(404);
    return;
  }
  if (expectedToken) {
    const match = /^Bearer\s+(.+)$/i.exec(request.get('authorization') || '');
    const provided = match?.[1] || '';
    const expectedBuffer = Buffer.from(expectedToken);
    const providedBuffer = Buffer.from(provided);
    if (
      expectedBuffer.length !== providedBuffer.length ||
      !timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
      response.sendStatus(401);
      return;
    }
  }
  setDependencyMetrics(app.locals.dependencies);
  response.set('Content-Type', metricsContentType).send(await renderMetrics());
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
