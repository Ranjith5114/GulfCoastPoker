const morgan = require('morgan');
const logger = require('../utils/logger');

const stream = {
  write: (message) => logger.http(message.trim()),
};

// Compact token: "GET /api/v1/events 200 12ms"
morgan.token('ms', (req, res) => `${Date.now() - req._startTime}ms`);

const requestLogger = morgan(
  ':method :url :status :ms',
  { stream, skip: (req) => req.url === '/health' }
);

const attachStartTime = (req, res, next) => {
  req._startTime = Date.now();
  next();
};

module.exports = { requestLogger, attachStartTime };
