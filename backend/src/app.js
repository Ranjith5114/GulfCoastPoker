const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

const env = require('./config/environment');
const { requestLogger, attachStartTime } = require('./middleware/requestLogger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const logger = require('./utils/logger');

// Routes
const authRoutes    = require('./routes/auth');
const eventRoutes   = require('./routes/events');
const updateRoutes  = require('./routes/updates');
const mediaRoutes   = require('./routes/media');
const socialRoutes  = require('./routes/social');

const app = express();

// ── Security ──────────────────────────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // allow CDN media
}));

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || env.cors.origins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Rate limiting ─────────────────────────────────────────────────────────────
app.use(rateLimit({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { message: 'Too many requests, please try again later.' } },
  skip: (req) => req.path === '/health',
}));

// Stricter limit on auth endpoints
app.use('/api/v1/auth', rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 20,
  message: { success: false, error: { message: 'Too many auth attempts.' } },
}));

// ── Parsing & compression ─────────────────────────────────────────────────────
app.use(compression());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// ── Logging ───────────────────────────────────────────────────────────────────
app.use(attachStartTime);
app.use(requestLogger);

// ── Health ────────────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', env: env.nodeEnv, timestamp: new Date().toISOString() });
});

// ── API routes ────────────────────────────────────────────────────────────────
const API = `/api/${env.apiVersion}`;
app.use(`${API}/auth`,    authRoutes);
app.use(`${API}/events`,  eventRoutes);
app.use(`${API}/events/:eventId/updates`, updateRoutes);
app.use(`${API}/media`,   mediaRoutes);
app.use(`${API}/social`,  socialRoutes);

// ── 404 + error handlers ──────────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
