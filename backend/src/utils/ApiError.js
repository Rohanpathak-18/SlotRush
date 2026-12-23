class ApiError extends Error {
  constructor(statusCode, message, options = {}) {
    super(message, { cause: options.cause });
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = options.details;
    Error.captureStackTrace?.(this, ApiError);
  }
}

module.exports = ApiError;
