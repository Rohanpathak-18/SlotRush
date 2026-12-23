const request = require('supertest');
const app = require('../src/app');

describe('Prometheus metrics endpoint', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalMetricsToken = process.env.METRICS_TOKEN;

  afterEach(() => {
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalMetricsToken === undefined) delete process.env.METRICS_TOKEN;
    else process.env.METRICS_TOKEN = originalMetricsToken;
  });

  test('exposes request and dependency metrics in local development', async () => {
    process.env.NODE_ENV = 'test';
    delete process.env.METRICS_TOKEN;
    app.locals.dependencies = { database: 'connected', redis: 'disabled', queue: 'disabled' };

    const response = await request(app).get('/metrics');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.text).toContain('slotrush_dependency_ready');
    expect(response.text).toContain('slotrush_http_requests_total');
  });

  test('hides production metrics unless a token is configured', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.METRICS_TOKEN;

    const response = await request(app).get('/metrics');

    expect(response.status).toBe(404);
  });

  test('requires the configured bearer token', async () => {
    process.env.NODE_ENV = 'production';
    process.env.METRICS_TOKEN = 'private-metrics-token';

    const unauthorized = await request(app).get('/metrics');
    const authorized = await request(app)
      .get('/metrics')
      .set('Authorization', 'Bearer private-metrics-token');

    expect(unauthorized.status).toBe(401);
    expect(authorized.status).toBe(200);
  });
});
