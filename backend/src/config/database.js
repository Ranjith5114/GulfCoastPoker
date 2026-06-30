const { Pool } = require('pg');
const env = require('./environment');
const logger = require('../utils/logger');

const poolConfig = {
  // host: env.db.host,
  // port: env.db.port,
  // database: env.db.name,
  // user: env.db.user,
  // password: env.db.password,
  // min: env.db.poolMin,
  // max: env.db.poolMax,
  // idleTimeoutMillis: 30000,
  // connectionTimeoutMillis: 5000,
  connectionString: env.db.database_url || undefined,
   ssl: {
    rejectUnauthorized: false, // ✅ required for most cloud DBs
  }
};

// if (env.db.ssl) {
//   poolConfig.ssl = { rejectUnauthorized: true };
// }

const pool = new Pool(poolConfig);

pool.on('connect', () => logger.debug('PostgreSQL client connected'));
pool.on('error', (err) => logger.error('PostgreSQL pool error', { error: err.message }));

const query = async (text, params) => {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    logger.debug('DB query executed', { text: text.slice(0, 80), duration, rows: result.rowCount });
    return result;
  } catch (err) {
    logger.error('DB query error', { text: text.slice(0, 80), error: err.message });
    throw err;
  }
};

const transaction = async (callback) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const testConnection = async () => {
  try {
    const result = await query('SELECT NOW() AS now');
    logger.info('Database connected', { time: result.rows[0].now });
    return true;
  } catch (err) {
    logger.warn('Database unavailable (running in mock mode)', { error: err.message });
    return false;
  }
};

module.exports = { pool, query, transaction, testConnection };
