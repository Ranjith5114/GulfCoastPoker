const axios  = require('axios');
const jwt    = require('jsonwebtoken');
const { query } = require('../config/database');
const env    = require('../config/environment');
const logger = require('../utils/logger');

const GRAPH = env.facebook.apiBaseUrl; // https://graph.facebook.com

// ── State token (ties OAuth callback back to the logged-in user) ──────────────

const createState = (userId) =>
  jwt.sign({ userId }, env.jwt.secret, { expiresIn: '15m' });

const verifyState = (state) => {
  const payload = jwt.verify(state, env.jwt.secret);
  if (!payload.userId) throw new Error('Invalid state token');
  console.log('Verified state token for userId:', payload.userId);
  return payload.userId;
};

// ── Step 1: build the Facebook dialog URL ────────────────────────────────────

const getAuthorizationUrl = (userId) => {
  if (!env.facebook.appId) throw new Error('FB_APP_ID is not configured');

  const state  = createState(userId);
  const params = new URLSearchParams({
    client_id:     env.facebook.appId,
    redirect_uri:  env.facebook.callbackUrl,
    scope:         'pages_manage_posts,pages_read_engagement,pages_show_list',
    state,
    response_type: 'code',
  });
  return `https://www.facebook.com/${env.facebook.apiVersion}/dialog/oauth?${params}`;
};

// ── Step 2: code → short-lived token → long-lived token (60 days) ────────────

const exchangeCodeForLongLivedToken = async (code) => {
  // 2a: exchange auth code for short-lived user access token
  const shortRes = await axios.get(`${GRAPH}/${env.facebook.apiVersion}/oauth/access_token`, {
    params: {
      client_id:     env.facebook.appId,
      client_secret: env.facebook.appSecret,
      redirect_uri:  env.facebook.callbackUrl,
      code,
    },
    timeout: 10000,
  });
  const shortToken = shortRes.data.access_token;

  // 2b: exchange short-lived for long-lived user access token
  const longRes = await axios.get(`${GRAPH}/${env.facebook.apiVersion}/oauth/access_token`, {
    params: {
      grant_type:        'fb_exchange_token',
      client_id:         env.facebook.appId,
      client_secret:     env.facebook.appSecret,
      fb_exchange_token: shortToken,
    },
    timeout: 10000,
  });

  const expiresIn = longRes.data.expires_in || 5184000; // default 60 days
  return {
    accessToken: longRes.data.access_token,
    expiresAt:   new Date(Date.now() + expiresIn * 1000),
  };
};

// ── Step 3: get the FB user's id and name ────────────────────────────────────

const getFbUserInfo = async (accessToken) => {
  const res = await axios.get(`${GRAPH}/${env.facebook.apiVersion}/me`, {
    params: { access_token: accessToken, fields: 'id,name' },
    timeout: 10000,
  });
  return res.data; // { id, name }
};

// ── Step 4: list pages the user manages ──────────────────────────────────────
// Each page comes with its own page access token (never expires when generated
// from a long-lived user token).

const getUserPages = async (userAccessToken) => {
  const res = await axios.get(`${GRAPH}/${env.facebook.apiVersion}/me/accounts`, {
    params: {
      access_token: userAccessToken,
      fields:       'id,name,category,access_token,picture',
    },
    timeout: 10000,
  });
  return res.data.data || [];
};

// ── Step 5: persist everything to the database ───────────────────────────────

const saveConnection = async (userId, fbUserId, accessToken, expiresAt, pages) => {
  await query(
    `UPDATE users
     SET fb_user_id = $1, fb_access_token = $2, fb_token_expires = $3
     WHERE id = $4`,
    [fbUserId, accessToken, expiresAt, userId]
  );

  for (const page of pages) {
    await query(
      `INSERT INTO facebook_pages (user_id, page_id, page_name, page_category, page_token)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, page_id)
       DO UPDATE SET page_name     = EXCLUDED.page_name,
                     page_category = EXCLUDED.page_category,
                     page_token    = EXCLUDED.page_token,
                     updated_at    = NOW()`,
      [userId, page.id, page.name, page.category || null, page.access_token]
    );
  }

  logger.info('Facebook OAuth connection saved', { userId, fbUserId, pageCount: pages.length });
};

// ── Read helpers ──────────────────────────────────────────────────────────────

const getUserConnectedPages = async (userId) => {
  const res = await query(
    `SELECT page_id, page_name, page_category, created_at
     FROM facebook_pages WHERE user_id = $1 ORDER BY page_name`,
    [userId]
  );
  return res.rows;
};

const getPageToken = async (userId, pageId) => {
  const res = await query(
    `SELECT page_token FROM facebook_pages WHERE user_id = $1 AND page_id = $2`,
    [userId, pageId]
  );
  return res.rows[0]?.page_token || null;
};

const getUserFbStatus = async (userId) => {
  const res = await query(
    `SELECT fb_user_id, fb_token_expires FROM users WHERE id = $1`,
    [userId]
  );
  const row = res.rows[0];
  if (!row?.fb_user_id) return { connected: false };
  const expired = row.fb_token_expires && new Date(row.fb_token_expires) < new Date();
  return { connected: true, tokenExpired: expired, expiresAt: row.fb_token_expires };
};

// ── Disconnect ────────────────────────────────────────────────────────────────

const disconnectUser = async (userId) => {
  await query(`DELETE FROM facebook_pages WHERE user_id = $1`, [userId]);
  await query(
    `UPDATE users SET fb_user_id = NULL, fb_access_token = NULL, fb_token_expires = NULL
     WHERE id = $1`,
    [userId]
  );
  logger.info('Facebook OAuth disconnected', { userId });
};

module.exports = {
  getAuthorizationUrl,
  exchangeCodeForLongLivedToken,
  getFbUserInfo,
  getUserPages,
  verifyState,
  saveConnection,
  getUserConnectedPages,
  getPageToken,
  getUserFbStatus,
  disconnectUser,
};
