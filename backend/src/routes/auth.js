const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const authService        = require('../services/authService');
const facebookOAuthService = require('../services/facebookOAuthService');
const { authenticate, requireStaff } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const R      = require('../utils/apiResponse');
const env    = require('../config/environment');
const logger = require('../utils/logger');

// POST /api/v1/auth/register
router.post('/register', [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
], validate, async (req, res, next) => {
  try {
    const result = await authService.register(req.body);
    R.created(res, result);
  } catch (err) { next(err); }
});

// POST /api/v1/auth/login
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
], validate, async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    R.success(res, result);
  } catch (err) { next(err); }
});

// POST /api/v1/auth/refresh
router.post('/refresh', [
  body('refreshToken').notEmpty().withMessage('refreshToken required'),
], validate, async (req, res, next) => {
  try {
    const tokens = authService.refreshToken(req.body.refreshToken);
    R.success(res, tokens);
  } catch (err) { next(err); }
});

// GET /api/v1/auth/me
router.get('/me', authenticate, (req, res) => {
  R.success(res, { user: req.user });
});

// ── Facebook OAuth ────────────────────────────────────────────────────────────

// GET /api/v1/auth/facebook/url
// Returns the Facebook OAuth dialog URL as JSON.
// The frontend calls this via apiFetch (which sends the JWT), then redirects the browser.
router.get('/facebook/url', authenticate, requireStaff, (req, res, next) => {
  try {
    const url = facebookOAuthService.getAuthorizationUrl(req.user.id);
    R.success(res, { url });
  } catch (err) { next(err); }
});

// GET /api/v1/auth/facebook  (kept for direct server-side use / testing)
router.get('/facebook', authenticate, requireStaff, (req, res, next) => {
  try {
    const url = facebookOAuthService.getAuthorizationUrl(req.user.id);
    res.redirect(url);
  } catch (err) { next(err); }
});

// GET /api/v1/auth/facebook/callback
// Facebook redirects here after the user grants (or denies) permissions.
// This is a browser redirect — there is no Authorization header.
// The user's identity is carried in the signed `state` JWT.
router.get('/facebook/callback', async (req, res) => {
  const frontendBase = env.cors.origins[0];
  const { code, state, error: fbError } = req.query;

  if (fbError || !code || !state) {
    const reason = encodeURIComponent(fbError || 'cancelled');
    return res.redirect(`${frontendBase}/console?fb_error=${reason}`);
  }

  try {
    const userId                   = facebookOAuthService.verifyState(state);
    const { accessToken, expiresAt } = await facebookOAuthService.exchangeCodeForLongLivedToken(code);
    const fbUser                   = await facebookOAuthService.getFbUserInfo(accessToken);
    const pages                    = await facebookOAuthService.getUserPages(accessToken);
    await facebookOAuthService.saveConnection(userId, fbUser.id, accessToken, expiresAt, pages);

    logger.info('Facebook OAuth complete', { userId, fbUserId: fbUser.id, pages: pages.length });
    res.redirect(`${frontendBase}/console?fb_connected=1&pages=${pages.length}`);
  } catch (err) {
    logger.error('Facebook OAuth callback error', { error: err.message });
    res.redirect(`${frontendBase}/console?fb_error=${encodeURIComponent(err.message)}`);
  }
});

module.exports = router;
