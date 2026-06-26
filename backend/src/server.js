require('dotenv').config();
const http = require('http');
const app = require('./app');
const env = require('./config/environment');
const redis = require('./config/redis');
const { testConnection } = require('./config/database');
const { setupWebSocket } = require('./websocket/wsServer');
const logger = require('./utils/logger');

const server = http.createServer(app);

// WebSocket for real-time live update push
setupWebSocket(server);

const start = async () => {
  // Non-fatal startup checks
  const [dbOk] = await Promise.allSettled([
    testConnection(),
    redis.connect(),
  ]);

  if (dbOk.status === 'rejected' || dbOk.value === false) {
    logger.warn('⚠️  Database unavailable — running in mock/fixture mode');
  }

  server.listen(env.port, () => {
    logger.info(`🚀 Gulf Coast Poker API running`, {
      port: env.port,
      env: env.nodeEnv,
      api: `http://localhost:${env.port}/api/${env.apiVersion}`,
    });
    logger.info(`📋 Health: http://localhost:${env.port}/health`);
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
