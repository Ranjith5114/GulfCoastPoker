const logger = require('./logger');

// Transient errors worth retrying — auth/client errors are never retried
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Retry an async function with exponential backoff.
 *
 * Retries on: network failures, 429 Too Many Requests, 5xx server errors.
 * Fails fast on: 400 Bad Request, 401/403 Auth errors, 404 Not Found.
 *
 * @param {() => Promise<any>} fn
 * @param {{ attempts?, baseDelay?, factor?, label? }} opts
 * @returns {{ result: any, attempts: number }}
 * @throws  Error — with .attempts (how many were made) and .status attached
 */
async function withRetry(fn, { attempts = 3, baseDelay = 1000, factor = 2, label = 'op' } = {}) {
  let lastErr;

  for (let i = 1; i <= attempts; i++) {
    try {
      const result = await fn();
      if (i > 1) logger.info(`[retry] ${label} succeeded on attempt ${i}/${attempts}`);
      return { result, attempts: i };
    } catch (err) {
      lastErr = err;
      const status = err.status ?? err.response?.status;
      const isRetryable = !status || RETRYABLE_STATUS.has(status);

      if (!isRetryable) {
        logger.warn(`[retry] ${label} — non-retryable HTTP ${status}, giving up`, { error: err.message });
        break;
      }
      if (i === attempts) {
        logger.warn(`[retry] ${label} — exhausted all ${attempts} attempts`, { error: err.message });
        break;
      }

      const delay = baseDelay * Math.pow(factor, i - 1);
      logger.warn(`[retry] ${label} — attempt ${i}/${attempts} failed, retrying in ${delay}ms`, {
        error: err.message, status,
      });
      await new Promise(r => setTimeout(r, delay));
    }
  }

  lastErr.attempts = attempts;
  throw lastErr;
}

module.exports = { withRetry };
