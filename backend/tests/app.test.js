const request = require('supertest');
const app = require('../src/app');

describe('application foundation', () => {
  test('reports that the HTTP process is alive', async () => {
    const response = await request(app).get('/api/health/live');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', service: 'slotrush-api' });
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  test('reports degraded readiness before the database connects', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('degraded');
  });

  test('does not start database-backed operations until MongoDB is ready', async () => {
    const response = await request(app).post('/api/auth/register').send({});

    expect(response.status).toBe(503);
    expect(response.body.message).toBe('Service is temporarily unavailable');
  });

  test('does not query the events catalog while MongoDB is unavailable', async () => {
    const response = await request(app).get('/api/events');

    expect(response.status).toBe(503);
    expect(response.body.message).toBe('Service is temporarily unavailable');
  });

  test('does not start reservations while MongoDB is unavailable', async () => {
    const response = await request(app)
      .post('/api/bookings')
      .send({ eventId: 'event-id', quantity: 1 });

    expect(response.status).toBe(503);
    expect(response.body.message).toBe('Service is temporarily unavailable');
  });

  test('does not query notifications while MongoDB is unavailable', async () => {
    const response = await request(app).get('/api/notifications');
    expect(response.status).toBe(503);
    expect(response.body.message).toBe('Service is temporarily unavailable');
  });

  test('does not modify the waitlist while MongoDB is unavailable', async () => {
    const response = await request(app).post('/api/waitlist').send({});
    expect(response.status).toBe(503);
    expect(response.body.message).toBe('Service is temporarily unavailable');
  });

  test('requires authentication before entering admin APIs', async () => {
    const original = app.locals.dependencies;
    app.locals.dependencies = { database: 'connected', redis: 'disabled' };
    try {
      const responses = await Promise.all([
        request(app).get('/api/users'),
        request(app).get('/api/analytics/overview'),
        request(app).get('/api/bookings/admin'),
        request(app).get('/api/payments/admin'),
      ]);
      expect(responses.map((response) => response.status)).toEqual([401, 401, 401, 401]);
    } finally {
      app.locals.dependencies = original;
    }
  });

  test('returns a consistent not found response', async () => {
    const response = await request(app).get('/api/missing');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      status: 'error',
      message: 'Route not found: GET /api/missing',
    });
  });

  test('returns a client error for malformed JSON', async () => {
    const response = await request(app)
      .post('/api/example')
      .set('Content-Type', 'application/json')
      .send('{');

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Request body contains invalid JSON');
  });

  test('rejects disallowed browser origins', async () => {
    const response = await request(app)
      .get('/api/health/live')
      .set('Origin', 'https://example.com');

    expect(response.status).toBe(403);
  });
});
