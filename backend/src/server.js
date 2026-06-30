require('dotenv').config();
const fs   = require('fs');
const path = require('path');
const http  = require('http');
const https = require('https');
const app = require('./app');
const env = require('./config/environment');
const redis = require('./config/redis');
const { testConnection } = require('./config/database');
const { setupWebSocket } = require('./websocket/wsServer');
const logger = require('./utils/logger');

// Use HTTPS when certs/cert.pem and certs/key.pem are present (dev SSL)
const CERT_DIR  = path.join(__dirname, '..', 'certs');
const CERT_PATH = path.join(CERT_DIR, 'cert.pem');
const KEY_PATH  = path.join(CERT_DIR, 'key.pem');
const useHttps  = fs.existsSync(CERT_PATH) && fs.existsSync(KEY_PATH);

const server = useHttps
  ? https.createServer({ cert: fs.readFileSync(CERT_PATH), key: fs.readFileSync(KEY_PATH) }, app)
  : http.createServer(app);

// WebSocket for real-time live update push
setupWebSocket(server);

const start = async () => {
  // Non-fatal startup checks
  const [dbOk] = await Promise.allSettled([
    testConnection(),
    // redis.connect(),
  ]);

  if (dbOk.status === 'rejected' || dbOk.value === false) {
    logger.warn('⚠️  Database unavailable — running in mock/fixture mode');
  }

  const proto = useHttps ? 'https' : 'http';
  server.listen(env.port, () => {
    logger.info(`🚀 Gulf Coast Poker API running`, {
      port: env.port,
      env: env.nodeEnv,
      api: `${proto}://dev.gcp.net:${env.port}/api/${env.apiVersion}`,
    });
    logger.info(`📋 Health: ${proto}://dev.gcp.net:${env.port}/health`);
    if (useHttps) logger.info(`🔒 HTTPS enabled — cert: ${CERT_PATH}`);
  });
};

// Graceful shutdown
const shutdown = async (signal) => {
  logger.info(`${signal} received — shutting down`);
  server.close(async () => {
    const { pool } = require('./config/database');
    await pool.end().catch(() => {});
    logger.info('Server closed');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { error: err.message, stack: err.stack });
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', { reason: String(reason) });
});

start();
