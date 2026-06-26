const jwt = require('jsonwebtoken');
const env = require('../config/environment');
const { unauthorized, forbidden } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const verifyToken = (token) => {
  try {
    return jwt.verify(token, env.jwt.secret);
  } catch (err) {
    return null;
  }
};

// Attach user to req.user — returns 401 if token missing/invalid
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return unauthorized(res, 'Missing or malformed Authorization header');
  }

  const token = authHeader.slice(7);
  const payload = verifyToken(token);
  if (!payload) {
    return unauthorized(res, 'Invalid or expired token');
  }

  req.user = payload;
  next();
};

// Optional auth — attaches user if token present, proceeds either way
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const payload = verifyToken(authHeader.slice(7));
    if (payload) req.user = payload;
  }
  next();
};

// Role-based access — must be used after authenticate
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return unauthorized(res);
  if (!roles.includes(req.user.role)) {
    logger.warn('Forbidden access attempt', { userId: req.user.id, required: roles, actual: req.user.role });
    return forbidden(res, `Requires one of: ${roles.join(', ')}`);
  }
  next();
};

const requireStaff = requireRole('admin', 'reporter');
const requireAdmin = requireRole('admin');

module.exports = { authenticate, optionalAuth, requireRole, requireStaff, requireAdmin };
