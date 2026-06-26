/**
 * Mock X / Twitter API v2 Server
 * Replicates api.twitter.com/2 behaviour for local development.
 * Runs on http://localhost:4002
 *
 * Supported endpoints:
 *   POST /2/tweets                          – create tweet
 *   GET  /2/tweets/:id                      – get tweet by ID
 *   DELETE /2/tweets/:id                    – delete tweet
 *   GET  /2/users/me                        – authenticated user lookup
 *   GET  /2/users/:id                       – user by ID
 *   GET  /2/users/:id/tweets                – user timeline
 *   POST /2/oauth2/token                    – OAuth2 token exchange
 *   GET  /2/tweets/search/recent            – recent search
 */

const express = require('express');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── In-memory store ────────────────────────────────────────────────────────────

// Valid OAuth 1.0a credentials
const VALID_CREDENTIALS = {
  apiKey: 'mock-x-api-key',
  apiSecret: 'mock-x-api-secret',
  accessToken: 'mock-x-access-token',
  accessSecret: 'mock-x-access-secret',
};

const VALID_BEARER_TOKENS = new Set(['mock-x-bearer-token']);

const OAUTH2_TOKENS = new Map();

const MOCK_USERS = new Map([
  ['1000000000000000001', {
    id: '1000000000000000001',
    name: 'Gulf Coast Poker',
    username: 'GulfCoastPoker',
    description: 'Official X account for Gulf Coast Poker tournaments 🃏',
    public_metrics: { followers_count: 4821, following_count: 312, tweet_count: 1847, listed_count: 23 },
    verified: false,
    profile_image_url: 'https://example.com/gcp-avatar.jpg',
    created_at: '2019-03-15T14:00:00.000Z',
  }],
]);

const tweets = new Map(); // tweetId → tweetObject
let tweetCounter = 1750000000000000000n;

// ── Helpers ────────────────────────────────────────────────────────────────────

const nextTweetId = () => String(++tweetCounter);

// Parse Authorization header — supports Bearer and OAuth 1.0a
const getAuthType = (req) => {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return { type: 'bearer', token: auth.slice(7) };
  if (auth.startsWith('OAuth ')) return { type: 'oauth1', header: auth };
  return { type: 'none' };
};

const validateAuth = (req) => {
  const auth = getAuthType(req);

  if (auth.type === 'bearer') {
    if (VALID_BEARER_TOKENS.has(auth.token) || OAUTH2_TOKENS.has(auth.token)) {
      return { valid: true, userId: '1000000000000000001', authType: 'bearer' };
    }
    return { valid: false };
  }

  if (auth.type === 'oauth1') {
    // In dev, accept any OAuth 1.0a header that contains our mock api key
    if (auth.header.includes('mock-x-api-key') || auth.header.includes(VALID_CREDENTIALS.apiKey)) {
      return { valid: true, userId: '1000000000000000001', authType: 'oauth1' };
    }
    return { valid: false };
  }

  return { valid: false };
};

const xError = (res, title, detail, type, status = 401) =>
  res.status(status).json({
    title,
    detail,
    type: type || `https://api.twitter.com/2/problems/${title.toLowerCase().replace(/\s+/g, '-')}`,
    status,
  });

const requireAuth = (req, res) => {
  const auth = validateAuth(req);
  if (!auth.valid) {
    xError(res, 'Unauthorized', 'Unauthorized', 'about:blank', 401);
    return null;
  }
  return auth;
};

// Build a tweet object matching X API v2 response shape
const makeTweet = (id, text, authorId, opts = {}) => ({
  id,
  text,
  author_id: authorId,
  created_at: new Date().toISOString(),
  edit_history_tweet_ids: [id],
  public_metrics: { retweet_count: 0, reply_count: 0, like_count: 0, quote_count: 0, impression_count: 0 },
  entities: extractEntities(text),
  ...opts,
});

const extractEntities = (text) => {
  const urls = [];
  const hashtags = [];
  const mentions = [];

  const urlRe = /https?:\/\/[^\s]+/g;
  const tagRe = /#(\w+)/g;
  const mentionRe = /@(\w+)/g;

  let m;
  while ((m = urlRe.exec(text)) !== null)
    urls.push({ start: m.index, end: m.index + m[0].length, url: m[0], expanded_url: m[0], display_url: m[0].slice(8, 40) });
  while ((m = tagRe.exec(text)) !== null)
    hashtags.push({ start: m.index, end: m.index + m[0].length, tag: m[1] });
  while ((m = mentionRe.exec(text)) !== null)
    mentions.push({ start: m.index, end: m.index + m[0].length, username: m[1] });

  return { urls: urls.length ? urls : undefined, hashtags: hashtags.length ? hashtags : undefined, mentions: mentions.length ? mentions : undefined };
};

// ── Request logging ────────────────────────────────────────────────────────────

app.use((req, res, next) => {
  const ts = new Date().toISOString().slice(11, 23);
  const auth = req.headers.authorization ? '(auth)' : '(no auth)';
  console.log(`[X Mock ${ts}] ${req.method} ${req.path} ${auth}`);
  next();
});

// ── OAuth2 token endpoint ──────────────────────────────────────────────────────

app.post('/2/oauth2/token', (req, res) => {
  const { grant_type, code, refresh_token } = req.body;

  if (grant_type === 'authorization_code' && code === 'mock-auth-code') {
    const token = `bearer-${uuidv4()}`;
    OAUTH2_TOKENS.set(token, { userId: '1000000000000000001', scopes: ['tweet.read', 'tweet.write', 'users.read'] });
    return res.json({ token_type: 'bearer', access_token: token, expires_in: 7200, scope: 'tweet.read tweet.write users.read' });
  }

  if (grant_type === 'refresh_token' && OAUTH2_TOKENS.has(refresh_token)) {
    const token = `bearer-${uuidv4()}`;
    OAUTH2_TOKENS.set(token, OAUTH2_TOKENS.get(refresh_token));
    return res.json({ token_type: 'bearer', access_token: token, expires_in: 7200 });
  }

  res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid grant_type or code' });
});

// ── Users ──────────────────────────────────────────────────────────────────────

app.get('/2/users/me', (req, res) => {
  const auth = requireAuth(req, res);
  if (!auth) return;
  const user = MOCK_USERS.get(auth.userId);
  const fields = (req.query['user.fields'] || '').split(',').filter(Boolean);
  const result = { id: user.id, name: user.name, username: user.username };
  fields.forEach(f => { if (user[f]) result[f] = user[f]; });
  res.json({ data: result });
});

app.get('/2/users/:id', (req, res) => {
  const auth = requireAuth(req, res);
  if (!auth) return;
  const user = MOCK_USERS.get(req.params.id);
  if (!user) return xError(res, 'Not Found', `No user found with id: ${req.params.id}`, null, 404);
  res.json({ data: user });
});

// GET user timeline
app.get('/2/users/:id/tweets', (req, res) => {
  const auth = requireAuth(req, res);
  if (!auth) return;

  const userTweets = [...tweets.values()]
    .filter(t => t.author_id === req.params.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, parseInt(req.query.max_results || '10'));

  res.json({
    data: userTweets,
    meta: { result_count: userTweets.length, newest_id: userTweets[0]?.id, oldest_id: userTweets[userTweets.length - 1]?.id },
  });
});

// ── Tweets ─────────────────────────────────────────────────────────────────────

// POST /2/tweets – create tweet
app.post('/2/tweets', (req, res) => {
  const auth = requireAuth(req, res);
  if (!auth) return;

  const { text, reply, media, poll } = req.body;

  // Validation — mirrors real X API
  if (!text && !media) {
    return res.status(400).json({
      title: 'Invalid Request',
      detail: 'text is required if media is not provided',
      type: 'https://api.twitter.com/2/problems/invalid-request',
      status: 400,
    });
  }

  if (text && text.length > 280) {
    return res.status(400).json({
      title: 'Invalid Request',
      detail: `Your Tweet text is too long. The maximum Tweet length is 280 characters. You submitted a Tweet of ${text.length} characters.`,
      type: 'https://api.twitter.com/2/problems/invalid-request',
      status: 400,
    });
  }

  const id = nextTweetId();
  const tweet = makeTweet(id, text || '', auth.userId, {
    reply_settings: 'everyone',
    ...(reply && { in_reply_to_user_id: reply.in_reply_to_tweet_id }),
  });
  tweets.set(id, tweet);

  const user = MOCK_USERS.get(auth.userId);
  console.log(`[X Mock] Tweet created: ${id}  text="${(text || '').slice(0, 80)}"`);

  res.status(201).json({
    data: { id: tweet.id, text: tweet.text, edit_history_tweet_ids: tweet.edit_history_tweet_ids },
  });
});

// GET /2/tweets/:id – look up a tweet
app.get('/2/tweets/:id', (req, res) => {
  const auth = requireAuth(req, res);
  if (!auth) return;

  const tweet = tweets.get(req.params.id);
  if (!tweet) {
    return res.status(200).json({
      errors: [{ value: req.params.id, detail: `Could not find tweet with ids: [${req.params.id}].`, title: 'Not Found', resource_type: 'tweet', parameter: 'ids', resource_id: req.params.id, type: 'https://api.twitter.com/2/problems/resource-not-found' }],
    });
  }

  const expansions = (req.query.expansions || '').split(',');
  const result = { data: tweet };
  if (expansions.includes('author_id')) {
    result.includes = { users: [MOCK_USERS.get(tweet.author_id)] };
  }
  res.json(result);
});

// DELETE /2/tweets/:id – delete a tweet
app.delete('/2/tweets/:id', (req, res) => {
  const auth = requireAuth(req, res);
  if (!auth) return;

  if (!tweets.has(req.params.id)) {
    return res.status(404).json({ errors: [{ title: 'Not Found', detail: `Tweet ${req.params.id} not found` }] });
  }

  tweets.delete(req.params.id);
  res.json({ data: { deleted: true } });
});

// GET /2/tweets/search/recent – recent tweet search
app.get('/2/tweets/search/recent', (req, res) => {
  const auth = requireAuth(req, res);
  if (!auth) return;

  const { query: q, max_results = 10 } = req.query;
  if (!q) return res.status(400).json({ title: 'Invalid Request', detail: 'query is required' });

  const results = [...tweets.values()]
    .filter(t => !q || t.text.toLowerCase().includes(q.toLowerCase()))
    .slice(0, parseInt(max_results));

  res.json({
    data: results,
    meta: { newest_id: results[0]?.id, oldest_id: results[results.length - 1]?.id, result_count: results.length },
  });
});

// ── Admin / debug endpoints ────────────────────────────────────────────────────

// GET /mock-admin/tweets – list all stored tweets
app.get('/mock-admin/tweets', (req, res) => {
  res.json({ count: tweets.size, tweets: [...tweets.values()] });
});

// POST /mock-admin/reset – clear all tweets
app.post('/mock-admin/reset', (req, res) => {
  tweets.clear();
  res.json({ cleared: true });
});

// GET /mock-admin/credentials – show test credentials
app.get('/mock-admin/credentials', (req, res) => {
  res.json({
    oauth1: VALID_CREDENTIALS,
    bearer: 'mock-x-bearer-token',
    userId: '1000000000000000001',
    username: 'GulfCoastPoker',
  });
});

// ── Start (only when run directly, not when imported by tests) ────────────────

const PORT = parseInt(process.env.X_MOCK_PORT || '4002', 10);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\n🐦 X / Twitter API v2 Mock running on http://localhost:${PORT}`);
    console.log(`   Bearer token: mock-x-bearer-token`);
    console.log(`   OAuth1 API key: mock-x-api-key`);
    console.log(`   Admin dashboard: http://localhost:${PORT}/mock-admin/tweets\n`);
  });
}

module.exports = app;
