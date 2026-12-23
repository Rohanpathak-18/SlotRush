function notFoundHandler(request, _response, next) {
  const error = new Error(`Route not found: ${request.method} ${request.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

function errorHandler(error, _request, response, _next) {
  let statusCode = Number(error.statusCode || error.status) || 500;
  let message = error.message || 'Internal server error';

  if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Request body contains invalid JSON';
  } else if (error.code === 11000) {
    statusCode = 409;
    message = 'A record with these details already exists';
  } else if (error.name === 'ValidationError' || error.name === 'CastError') {
    statusCode = 400;
  }

  if (statusCode >= 500 && statusCode !== 503) {
    console.error(error);
  }

  response.status(statusCode).json({
    status: 'error',
    message:
      statusCode >= 500 && process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : message,
  });
}

module.exports = { errorHandler, notFoundHandler };
