/**
 * Mock Facebook Graph API Server
 * Replicates graph.facebook.com/v19.0 behaviour for local development.
 * Runs on http://localhost:4001
 *
 * Supported endpoints:
 *   GET  /v19.0/me                          – token introspection
 *   GET  /v19.0/:pageId                     – page metadata
 *   POST /v19.0/:pageId/feed                – create feed post (link/message)
 *   GET  /v19.0/:postId                     – get post by ID
 *   DELETE /v19.0/:postId                   – delete post
 *   GET  /v19.0/:pageId/feed                – list page posts
 *   POST /v19.0/debug_token                 – token debug
 *   GET  /v19.0/oauth/access_token          – token exchange
 */

const express = require('express');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── In-memory store ────────────────────────────────────────────────────────────

const VALID_TOKENS = new Map([
  ['mock-page-access-token', {
    pageId: '100000000000001',
    pageName: 'Gulf Coast Poker',
    userId: '200000000000001',
    scopes: ['pages_manage_posts', 'pages_read_engagement', 'pages_show_list'],
    expiresAt: Date.now() + 60 * 24 * 3600 * 1000, // 60 days
  }],
  ['mock-user-token', {
    userId: '200000000000001',
    name: 'GCP Admin',
    scopes: ['pages_manage_posts'],
    expiresAt: Date.now() + 3600 * 1000,
  }],
]);

const PAGE_META = {
  '100000000000001': {
    id: '100000000000001',
    name: 'Gulf Coast Poker',
    category: 'Sports & Recreation',
    fan_count: 12847,
    verification_status: 'not_verified',
    about: 'Official page of Gulf Coast Poker tournaments',
    link: 'https://facebook.com/gulfcoastpoker',
    picture: { data: { url: 'https://example.com/gcp-logo.jpg', width: 320, height: 320 } },
  },
};

const posts = new Map(); // postId → postObject

// ── Helpers ────────────────────────────────────────────────────────────────────

const validateToken = (req) => {
  const token = req.query.access_token || req.body.access_token ||
    req.headers.authorization?.replace('Bearer ', '');

  if (!token) return { valid: false, code: 190, msg: 'An access token is required to request this resource.' };

  const data = VALID_TOKENS.get(token);
  if (!data) return { valid: false, code: 190, msg: 'Invalid OAuth access token - Cannot parse access token' };
  if (data.expiresAt < Date.now()) return { valid: false, code: 190, msg: 'Error validating access token: Session has expired' };

  return { valid: true, data };
};

const fbError = (res, code, message, type = 'OAuthException', status = 400) =>
  res.status(status).json({ error: { message, type, code, fbtrace_id: `Ax${uuidv4().replace(/-/g,'').slice(0,16)}` } });

const requireToken = (req, res) => {
  const check = validateToken(req);
  if (!check.valid) { fbError(res, check.code, check.msg); return null; }
  return check.data;
};

const requireScope = (tokenData, res, scope) => {
  if (!tokenData.scopes.includes(scope)) {
    fbError(res, 200, `(#200) The user hasn't authorized the application to perform this action`, 'OAuthException', 403);
    return false;
  }
  return true;
};

const makePostId = (pageId) => `${pageId}_${Date.now()}${Math.floor(Math.random() * 1000)}`;

// ── Request logging ────────────────────────────────────────────────────────────

app.use((req, res, next) => {
  const ts = new Date().toISOString().slice(11, 23);
  console.log(`[FB Mock ${ts}] ${req.method} ${req.path}`, req.query.access_token ? '(token present)' : '(no token)');
  next();
});

// ── Routes ─────────────────────────────────────────────────────────────────────

// GET /v19.0/me – token holder info
app.get('/:version/me', (req, res) => {
  const tokenData = requireToken(req, res);
  if (!tokenData) return;
  res.json({
    id: tokenData.userId || tokenData.pageId,
    name: tokenData.name || tokenData.pageName || 'Unknown',
    email: tokenData.email || undefined,
  });
});

// POST /v19.0/debug_token – inspect a token
app.get('/:version/debug_token', (req, res) => {
  const { input_token } = req.query;
  if (!input_token) return fbError(res, 100, 'Missing required parameter: input_token');
  const data = VALID_TOKENS.get(input_token);
  if (!data) {
    return res.json({ data: { is_valid: false, error: { code: 190, message: 'Invalid token' } } });
  }
  res.json({
    data: {
      is_valid: data.expiresAt > Date.now(),
      app_id: 'mock-app-123456',
      type: data.pageId ? 'PAGE' : 'USER',
      application: 'Gulf Coast Poker App',
      data_access_expires_at: Math.floor((data.expiresAt) / 1000),
      expires_at: Math.floor(data.expiresAt / 1000),
      issued_at: Math.floor(Date.now() / 1000 - 3600),
      scopes: data.scopes,
      user_id: data.userId || data.pageId,
    },
  });
});

// GET /v19.0/oauth/access_token – exchange short-lived for long-lived token
app.get('/:version/oauth/access_token', (req, res) => {
  const { grant_type, fb_exchange_token } = req.query;
  if (grant_type !== 'fb_exchange_token') return fbError(res, 100, 'Invalid grant_type');
  const data = VALID_TOKENS.get(fb_exchange_token);
  if (!data) return fbError(res, 190, 'Invalid token to exchange');

  const longLivedToken = `long-lived-${uuidv4()}`;
  const newData = { ...data, expiresAt: Date.now() + 60 * 24 * 3600 * 1000 };
  VALID_TOKENS.set(longLivedToken, newData);

  res.json({
    access_token: longLivedToken,
    token_type: 'bearer',
    expires_in: 60 * 24 * 3600,
  });
});

// ── Admin / debug endpoints — MUST be before wildcard routes ──────────────────

// GET /mock-admin/posts – list all stored posts (not a real FB endpoint)
app.get('/mock-admin/posts', (req, res) => {
  res.json({ count: posts.size, posts: [...posts.values()] });
});

// POST /mock-admin/reset – clear all posts
app.post('/mock-admin/reset', (req, res) => {
  posts.clear();
  res.json({ cleared: true });
});

// GET /v19.0/:pageId/feed – list posts
app.get('/:version/:pageId/feed', (req, res) => {
  const tokenData = requireToken(req, res);
  if (!tokenData) return;

  const pagePosts = [...posts.values()]
    .filter(p => p.page_id === req.params.pageId)
    .sort((a, b) => new Date(b.created_time) - new Date(a.created_time));

  const limit = parseInt(req.query.limit || '10');
  const after = req.query.after;
  let startIdx = after ? pagePosts.findIndex(p => p.id === after) + 1 : 0;
  const page = pagePosts.slice(startIdx, startIdx + limit);

  res.json({
    data: page.map(p => ({
      id: p.id,
      message: p.message,
      story: p.story,
      created_time: p.created_time,
      full_picture: p.full_picture,
    })),
    paging: {
      cursors: {
        before: page[0]?.id || null,
        after: page[page.length - 1]?.id || null,
      },
      next: startIdx + limit < pagePosts.length
        ? `http://localhost:4001/${req.params.version}/${req.params.pageId}/feed?after=${page[page.length - 1]?.id}&limit=${limit}`
        : undefined,
    },
  });
});

// POST /v19.0/:pageId/feed – create a post
app.post('/:version/:pageId/feed', (req, res) => {
  const tokenData = requireToken(req, res);
  if (!tokenData) return;

  if (!requireScope(tokenData, res, 'pages_manage_posts')) return;

  const { message, link, published = true } = req.body;

  if (!message && !link) {
    return fbError(res, 100, 'message or link is required');
  }

  if (message && message.length > 63206) {
    return fbError(res, 100, '(#100) The message field is too long');
  }

  const postId = makePostId(req.params.pageId);
  const post = {
    id: postId,
    page_id: req.params.pageId,
    message: message || '',
    link: link || null,
    story: link ? `Gulf Coast Poker shared a link.` : undefined,
    full_picture: null,
    permalink_url: `https://www.facebook.com/permalink.php?story_fbid=${postId.split('_')[1]}&id=${req.params.pageId}`,
    is_published: published,
    created_time: new Date().toISOString(),
  };

  posts.set(postId, post);
  console.log(`[FB Mock] Post created: ${postId}  message="${(message || '').slice(0, 80)}"`);

  res.status(200).json({ id: postId });
});

// GET /v19.0/:objectId – page metadata OR single post (branches on ID shape)
app.get('/:version/:objectId', (req, res) => {
  const tokenData = requireToken(req, res);
  if (!tokenData) return;

  const { objectId } = req.params;

  // Post IDs contain an underscore: <pageId>_<postTimestamp>
  if (objectId.includes('_')) {
    const post = posts.get(objectId);
    if (!post) return fbError(res, 100, `Post ${objectId} not found`, 'GraphMethodException', 404);
    return res.json({
      id: post.id,
      message: post.message,
      story: post.story,
      created_time: post.created_time,
      permalink_url: post.permalink_url,
      full_picture: post.full_picture,
    });
  }

  // Otherwise treat as a page ID
  const page = PAGE_META[objectId];
  if (!page) return fbError(res, 100, `(#100) Object does not exist`, 'GraphMethodException', 404);

  const fields = req.query.fields?.split(',') || ['id', 'name', 'fan_count'];
  const result = {};
  fields.forEach(f => { if (page[f] !== undefined) result[f] = page[f]; });
  result.id = page.id;
  res.json(result);
});

// DELETE /v19.0/:postId – delete a post
app.delete('/:version/:postId', (req, res) => {
  const tokenData = requireToken(req, res);
  if (!tokenData) return;
  if (!requireScope(tokenData, res, 'pages_manage_posts')) return;

  if (!posts.has(req.params.postId)) {
    return fbError(res, 100, `Post ${req.params.postId} not found`, 'GraphMethodException', 404);
  }

  posts.delete(req.params.postId);
  res.json({ success: true });
});

// ── Start (only when run directly, not when imported by tests) ────────────────

const PORT = parseInt(process.env.FB_MOCK_PORT || '4001', 10);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\n🔵 Facebook Graph API Mock running on http://localhost:${PORT}`);
    console.log(`   Test token: mock-page-access-token`);
    console.log(`   Test page ID: 100000000000001`);
    console.log(`   Admin dashboard: http://localhost:${PORT}/mock-admin/posts\n`);
  });
}

module.exports = app;
