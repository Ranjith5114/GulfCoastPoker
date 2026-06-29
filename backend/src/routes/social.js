const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const socialService        = require('../services/socialService');
const facebookOAuthService = require('../services/facebookOAuthService');
const zernioService        = require('../services/zernioService');
const updateService        = require('../services/updateService');
const eventService         = require('../services/eventService');
const { authenticate, requireStaff, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const R = require('../utils/apiResponse');

// POST /api/v1/social/repost
// Manually repost an existing update to social channels
router.post('/repost', authenticate, requireStaff, [
  body('updateId').isUUID().withMessage('updateId required'),
  body('channels').isArray({ min: 1 }),
  body('channels.*').isIn(['facebook', 'twitter']),
], validate, async (req, res, next) => {
  try {
    const { updateId, channels } = req.body;
    const update = await updateService.getUpdate(updateId);
    if (!update) return R.notFound(res, 'Update');

    const event = await eventService.getEvent(update.eventId);
    if (!event) return R.notFound(res, 'Event');

    const results = await socialService.crossPost(update, event, channels);
    R.success(res, results);
  } catch (err) { next(err); }
});

// GET /api/v1/social/log/:updateId — social post audit log
router.get('/log/:updateId', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { query } = require('../config/database');
    const result = await query(
      'SELECT * FROM social_post_log WHERE update_id = $1 ORDER BY created_at DESC',
      [req.params.updateId]
    );
    R.success(res, result.rows);
  } catch (err) {
    // DB not available in mock mode
    R.success(res, []);
  }
});

// GET /api/v1/social/facebook/status — check current user's FB connection status
router.get('/facebook/status', authenticate, requireStaff, async (req, res, next) => {
  try {
    const status = await facebookOAuthService.getUserFbStatus(req.user.id);
    const pages  = status.connected
      ? await facebookOAuthService.getUserConnectedPages(req.user.id)
      : [];
    R.success(res, { ...status, pages });
  } catch (err) { next(err); }
});

// GET /api/v1/social/facebook/pages — list pages the current user has connected
router.get('/facebook/pages', authenticate, requireStaff, async (req, res, next) => {
  try {
    const pages = await facebookOAuthService.getUserConnectedPages(req.user.id);
    R.success(res, { pages });
  } catch (err) { next(err); }
});

// DELETE /api/v1/social/facebook/disconnect — revoke FB connection for current user
router.delete('/facebook/disconnect', authenticate, requireStaff, async (req, res, next) => {
  try {
    await facebookOAuthService.disconnectUser(req.user.id);
    R.success(res, { disconnected: true });
  } catch (err) { next(err); }
});

// POST /api/v1/social/facebook/post — post to a specific connected Facebook page
// Accepts optional pageId; if omitted falls back to env FB_PAGE_ID / FB_ACCESS_TOKEN.
// Calls: https://graph.facebook.com/v25.0/{pageId}/feed  (POST)
router.post('/facebook/post', authenticate, requireStaff, [
  body('message').isString().notEmpty().withMessage('message is required'),
  body('link').optional().isURL().withMessage('link must be a valid URL'),
  body('pageId').optional().isString(),
], validate, async (req, res, next) => {
  try {
    const { message, link, pageId } = req.body;

    // Resolve page token: prefer OAuth-stored token, fall back to env
    let resolvedPageId    = pageId || null;
    let resolvedPageToken = null;

    if (pageId) {
      resolvedPageToken = await facebookOAuthService.getPageToken(req.user.id, pageId).catch(() => null);
    }

    const result = await socialService.postMessageToFacebook({
      message,
      link,
      pageId:    resolvedPageId,
      pageToken: resolvedPageToken,
    });
    R.success(res, result, 201);
  } catch (err) { next(err); }
});

// GET /api/v1/social/facebook/feed — read posts from Facebook page feed
// Calls: https://graph.facebook.com/v25.0/{pageId}/feed  (GET)
router.get('/facebook/feed', authenticate, requireStaff, async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '10', 10), 100);
    const result = await socialService.getFacebookFeed(limit);
    R.success(res, result);
  } catch (err) { next(err); }
});

// POST /api/v1/social/x/tweet — standalone tweet via X API v2
// Calls: https://api.twitter.com/2/tweets  (POST, OAuth 1.0a)
router.post('/x/tweet', authenticate, requireStaff, [
  body('text').isString().notEmpty().withMessage('text is required'),
], validate, async (req, res, next) => {
  try {
    const { text } = req.body;
    const result = await socialService.postTweetStandalone({ text });
    R.success(res, result, 201);
  } catch (err) { next(err); }
});

// GET /api/v1/social/x/timeline — read authenticated user's recent tweets via X API v2
// Calls: https://api.twitter.com/2/users/:id/tweets  (GET, Bearer token)
router.get('/x/timeline', authenticate, requireStaff, async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '10', 10), 100);
    const result = await socialService.getXTimeline(limit);
    R.success(res, result);
  } catch (err) { next(err); }
});

// ── Zernio cross-posting ──────────────────────────────────────────────────────

// GET /api/v1/social/zernio/accounts?platform=facebook|twitter
// Returns connected accounts from the Zernio workspace.
router.get('/zernio/accounts', authenticate, requireStaff, async (req, res, next) => {
  try {
    if (!zernioService.isConfigured()) {
      return R.success(res, { configured: false, accounts: [] });
    }
    const platform = req.query.platform || null;
    const accounts = await zernioService.listAccounts(platform);
    R.success(res, { configured: true, accounts });
  } catch (err) { next(err); }
});

// POST /api/v1/social/zernio/post — publish a post via Zernio to one or more platforms
// Body: { content, title?, platforms: [{platform, accountId}], mediaItems?, publishNow? }
router.post('/zernio/post', authenticate, requireStaff, [
  body('content').isString().notEmpty().withMessage('content is required'),
  body('platforms').isArray({ min: 1 }).withMessage('platforms array is required'),
  body('platforms.*.platform').isIn(['facebook', 'twitter', 'instagram', 'linkedin', 'tiktok'])
    .withMessage('Invalid platform'),
  body('platforms.*.accountId').isString().notEmpty().withMessage('accountId required per platform'),
], validate, async (req, res, next) => {
  try {
    if (!zernioService.isConfigured()) {
      return R.error(res, 'Zernio API key is not configured', 503);
    }
    const { content, title, platforms, mediaItems, publishNow = true } = req.body;
    const result = await zernioService.createPost({ content, title, platforms, mediaItems, publishNow });
    R.success(res, result, 201);
  } catch (err) { next(err); }
});

// POST /api/v1/social/test — test connectivity to social APIs
router.post('/test', authenticate, requireAdmin, [
  body('platform').isIn(['facebook', 'twitter']).withMessage('platform must be facebook or twitter'),
], validate, async (req, res, next) => {
  try {
    const { platform } = req.body;
    const env = require('../config/environment');

    if (platform === 'facebook') {
      const axios = require('axios');
      const url = `${env.facebook.apiBaseUrl}/${env.facebook.apiVersion}/me`;
      const resp = await axios.get(url, { params: { access_token: env.facebook.accessToken } });
      return R.success(res, { platform: 'facebook', connected: true, account: resp.data });
    }

    if (platform === 'twitter') {
      const axios = require('axios');
      const url = `${env.twitter.apiBaseUrl}/2/users/me`;
      const resp = await axios.get(url, { headers: { Authorization: `Bearer ${env.twitter.bearerToken}` } });
      return R.success(res, { platform: 'twitter', connected: true, account: resp.data });
    }
  } catch (err) {
    console.log('Social API failed:', err.message);      
    R.error(res, `Social API test failed: ${err.message}`, 502);
  }
});

module.exports = router;
