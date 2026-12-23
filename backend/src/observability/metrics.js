const {
  Counter,
  Gauge,
  Histogram,
  Registry,
  collectDefaultMetrics,
} = require('@prometheus-io/client');

const registry = new Registry();
collectDefaultMetrics({ register: registry, prefix: 'slotrush_' });

const httpRequests = new Counter({
  name: 'slotrush_http_requests_total',
  help: 'Completed HTTP requests by method, route, and status code.',
  labelNames: ['method', 'route', 'status_code'],
  registers: [registry],
});

const httpRequestDuration = new Histogram({
  name: 'slotrush_http_request_duration_seconds',
  help: 'HTTP request duration in seconds.',
  labelNames: ['method', 'route'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

const dependencyReady = new Gauge({
  name: 'slotrush_dependency_ready',
  help: 'Whether a named dependency is connected.',
  labelNames: ['dependency'],
  registers: [registry],
});

function metricsMiddleware(request, response, next) {
  if (request.path === '/metrics') return next();
  const startedAt = process.hrtime.bigint();
  response.once('finish', () => {
    const route = request.route ? `${request.baseUrl}${request.route.path}` : 'unmatched';
    const method = request.method;
    httpRequests.inc({ method, route, status_code: String(response.statusCode) });
    httpRequestDuration.observe(
      { method, route },
      Number(process.hrtime.bigint() - startedAt) / 1_000_000_000
    );
  });
  next();
}

function setDependencyMetrics(dependencies = {}) {
  for (const dependency of ['database', 'redis', 'queue']) {
    dependencyReady.set({ dependency }, dependencies[dependency] === 'connected' ? 1 : 0);
  }
}

async function renderMetrics() {
  return registry.metrics();
}

module.exports = {
  metricsContentType: registry.contentType,
  metricsMiddleware,
  renderMetrics,
  setDependencyMetrics,
};
