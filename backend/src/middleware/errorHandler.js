const logger = require('../utils/logger');
const { error } = require('../utils/apiResponse');

// Catch-all for unhandled Express errors
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Internal Server Error';

  logger.error('Unhandled error', {
    statusCode,
    message,
    method: req.method,
    url: req.originalUrl,
    stack: err.stack,
  });

  // Don't leak internal details in production
  const responseMessage = statusCode === 500 && process.env.NODE_ENV === 'production'
    ? 'Internal Server Error'
    : message;

  return error(res, responseMessage, statusCode);
};

// 404 handler — place before errorHandler
const notFoundHandler = (req, res) => {
  return error(res, `Route not found: ${req.method} ${req.originalUrl}`, 404);
};

module.exports = { errorHandler, notFoundHandler };
