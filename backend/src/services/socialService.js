const axios = require('axios');
const crypto = require('crypto');
const OAuth = require('oauth-1.0a');
const { query } = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/environment');
const logger = require('../utils/logger');

// ── Helpers ──────────────────────────────────────────────────────────────────

const buildEventUrl = (eventId, updateId) =>
  `${env.siteUrl}/events/${eventId}${updateId ? `#${updateId}` : ''}`;

const truncate = (str, max) => str.length > max ? str.slice(0, max - 1) + '…' : str;

const buildFbMessage = (update, event) => [
  `🃏 ${event.shortTitle || event.title}`,
  '',
  `📢 ${update.title}`,
  '',
  truncate(update.content, 500),
  '',
  `🔗 Live coverage: ${buildEventUrl(update.eventId, update.id)}`,
  '',
  '#GulfCoastPoker #PokerTournament #LivePoker',
].join('\n');

const buildXTweet = (update, event) => {
  const url = buildEventUrl(update.eventId, update.id);
  const header = `🃏 ${event.shortTitle || event.title}`;
  const body = truncate(update.content, 200);
  const tags = '#GulfCoastPoker #Poker';
  // X limit: 280 chars (URL counts as ~23)
  const tweet = `${header}\n\n${update.title}\n\n${body}\n\n${url}\n\n${tags}`;
  return truncate(tweet, 280);
};

// ── Social post log ───────────────────────────────────────────────────────────

const logPost = async ({ updateId, platform, status, externalId, payload, response, errorMsg }) => {
  try {
    await query(
      `INSERT INTO social_post_log (update_id, platform, status, external_id, payload, response, error_msg, posted_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [updateId, platform, status, externalId || null,
       JSON.stringify(payload), JSON.stringify(response),
       errorMsg || null, status === 'success' ? new Date() : null]
    );
  } catch { /* log table unavailable — skip */ }
};

// ── Facebook Graph API client ─────────────────────────────────────────────────

const postToFacebook = async (update, event) => {
  const baseUrl = env.facebook.apiBaseUrl;
  const pageId = env.facebook.pageId;
  const token = env.facebook.accessToken;

  if (!pageId || !token) {
    logger.warn('Facebook credentials not configured — skipping');
    return { skipped: true, reason: 'credentials_missing' };
  }

  const message = buildFbMessage(update, event);
  const link = buildEventUrl(update.eventId, update.id);

  const payload = { message, link, access_token: token };

  try {
    const response = await axios.post(
      `${baseUrl}/${env.facebook.apiVersion}/${pageId}/feed`,
      payload,
      { timeout: 10000 }
    );

    const postId = response.data.id;
    logger.info('Facebook post published', { postId, updateId: update.id });

    await logPost({
      updateId: update.id, platform: 'facebook', status: 'success',
      externalId: postId, payload, response: response.data,
    });

    return { id: postId, url: `https://facebook.com/${postId}`, platform: 'facebook' };
  } catch (err) {
    const errData = err.response?.data || { message: err.message };
    logger.error('Facebook post failed', { updateId: update.id, error: errData });

    await logPost({
      updateId: update.id, platform: 'facebook', status: 'failed',
      payload, errorMsg: JSON.stringify(errData),
    });

    throw Object.assign(new Error(`Facebook API error: ${errData.error?.message || err.message}`), {
      platform: 'facebook', details: errData,
    });
  }
};

// ── Facebook Graph API — read feed ───────────────────────────────────────────

const getFacebookFeed = async (limit = 10) => {
  const baseUrl = env.facebook.apiBaseUrl;
  const pageId  = env.facebook.pageId;
  const token   = env.facebook.accessToken;
  const version = env.facebook.apiVersion;

  if (!pageId || !token) {
    logger.warn('Facebook credentials not configured — cannot read feed');
    return { skipped: true, reason: 'credentials_missing', data: [] };
  }

  try {
    const response = await axios.get(
      `${baseUrl}/${version}/${pageId}/feed`,
      {
        params: {
          access_token: token,
          fields: 'id,message,story,created_time,permalink_url',
          limit,
        },
        timeout: 10000,
      }
    );

    return { data: response.data.data || [], paging: response.data.paging };
  } catch (err) {
    const errData = err.response?.data || { message: err.message };
    logger.error('Facebook feed fetch failed', { error: errData });
    throw Object.assign(new Error(`Facebook API error: ${errData.error?.message || err.message}`), {
      platform: 'facebook', details: errData,
    });
  }
};

// ── Facebook Graph API — standalone post ─────────────────────────────────────
// Accepts optional pageId + pageToken (from OAuth-stored per-user tokens).
// Falls back to env FB_PAGE_ID / FB_ACCESS_TOKEN when not provided.

const postMessageToFacebook = async ({ message, link, pageId, pageToken }) => {
  const baseUrl       = env.facebook.apiBaseUrl;
  const version       = env.facebook.apiVersion;
  const resolvedPageId    = pageId    || env.facebook.pageId;
  const resolvedPageToken = pageToken || env.facebook.accessToken;

  if (!resolvedPageId || !resolvedPageToken) {
    logger.warn('Facebook credentials not configured — skipping standalone post');
    return { skipped: true, reason: 'credentials_missing' };
  }

  const payload = { message, access_token: resolvedPageToken };
  if (link) payload.link = link;

  try {
    const response = await axios.post(
      `${baseUrl}/${version}/${resolvedPageId}/feed`,
      payload,
      { timeout: 10000 }
    );

    const postId  = response.data.id;
    const postUrl = `https://facebook.com/${postId}`;
    logger.info('Facebook post published', { postId, pageId: resolvedPageId });

    await logPost({
      updateId: null, platform: 'facebook', status: 'success',
      externalId: postId,
      payload: { message: payload.message, link: payload.link, pageId: resolvedPageId },
      response: response.data,
    });

    return { id: postId, url: postUrl, platform: 'facebook' };
  } catch (err) {
    const errData = err.response?.data || { message: err.message };
    logger.error('Facebook post failed', { error: errData });

    await logPost({
      updateId: null, platform: 'facebook', status: 'failed',
      payload: { message: payload.message, pageId: resolvedPageId },
      errorMsg: JSON.stringify(errData),
    });

    throw Object.assign(new Error(`Facebook API error: ${errData.error?.message || err.message}`), {
      platform: 'facebook', details: errData,
    });
  }
};

// ── X / Twitter API v2 client ─────────────────────────────────────────────────

const buildOAuthHeader = (url, method) => {
  const oauth = OAuth({
    consumer: { key: env.twitter.apiKey, secret: env.twitter.apiSecret },
    signature_method: 'HMAC-SHA1',
    hash_function: (base, key) =>
      crypto.createHmac('sha1', key).update(base).digest('base64'),
  });

  const token = { key: env.twitter.accessToken, secret: env.twitter.accessSecret };
  const header = oauth.toHeader(oauth.authorize({ url, method }, token));
  return header.Authorization;
};

const postToTwitter = async (update, event) => {
  const baseUrl = env.twitter.apiBaseUrl;
  const hasCredentials = env.twitter.apiKey && env.twitter.accessToken;

  if (!hasCredentials) {
    logger.warn('X/Twitter credentials not configured — skipping');
    return { skipped: true, reason: 'credentials_missing' };
  }

  const text = buildXTweet(update, event);
  const url = `${baseUrl}/2/tweets`;
  const payload = { text };

  const authHeader = buildOAuthHeader(url, 'POST');

  try {
    const response = await axios.post(url, payload, {
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    });

    const tweetId = response.data.data.id;
    const tweetUrl = `https://twitter.com/i/web/status/${tweetId}`;
    logger.info('X tweet published', { tweetId, updateId: update.id });

    await logPost({
      updateId: update.id, platform: 'twitter', status: 'success',
      externalId: tweetId, payload, response: response.data,
    });

    return { id: tweetId, url: tweetUrl, platform: 'twitter' };
  } catch (err) {
    const errData = err.response?.data || { message: err.message };
    logger.error('X post failed', { updateId: update.id, error: errData });

    await logPost({
      updateId: update.id, platform: 'twitter', status: 'failed',
      payload, errorMsg: JSON.stringify(errData),
    });

    throw Object.assign(new Error(`X API error: ${errData.detail || err.message}`), {
      platform: 'twitter', details: errData,
    });
  }
};

// ── X / Twitter API v2 — standalone post ─────────────────────────────────────

const postTweetStandalone = async ({ text }) => {
  const baseUrl = env.twitter.apiBaseUrl;
  const hasCredentials = env.twitter.apiKey && env.twitter.accessToken;

  if (!hasCredentials) {
    logger.warn('X/Twitter credentials not configured — skipping standalone tweet');
    return { skipped: true, reason: 'credentials_missing' };
  }

  const url = `${baseUrl}/2/tweets`;
  const payload = { text: truncate(text, 280) };
  const authHeader = buildOAuthHeader(url, 'POST');

  try {
    const response = await axios.post(url, payload, {
      headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      timeout: 10000,
    });

    const tweetId  = response.data.data.id;
    const tweetUrl = `https://twitter.com/i/web/status/${tweetId}`;
    logger.info('X standalone tweet published', { tweetId });

    await logPost({
      updateId: null, platform: 'twitter', status: 'success',
      externalId: tweetId, payload, response: response.data,
    });

    return { id: tweetId, url: tweetUrl, platform: 'twitter' };
  } catch (err) {
    const errData = err.response?.data || { message: err.message };
    logger.error('X standalone tweet failed', { error: errData });

    await logPost({
      updateId: null, platform: 'twitter', status: 'failed',
      payload, errorMsg: JSON.stringify(errData),
    });

    throw Object.assign(new Error(`X API error: ${errData.detail || errData.title || err.message}`), {
      platform: 'twitter', details: errData,
    });
  }
};

// ── X / Twitter API v2 — read user timeline ──────────────────────────────────

const getXTimeline = async (limit = 10) => {
  const baseUrl = env.twitter.apiBaseUrl;
  const bearerToken = env.twitter.bearerToken;
  const apiKey = env.twitter.apiKey;
  const accessToken = env.twitter.accessToken;

  if (!bearerToken && !(apiKey && accessToken)) {
    logger.warn('X/Twitter credentials not configured — cannot read timeline');
    return { skipped: true, reason: 'credentials_missing', data: [] };
  }

  try {
    // Resolve the authenticated user's ID first
    const meRes = await axios.get(`${baseUrl}/2/users/me`, {
      params: { 'user.fields': 'id,username,name' },
      headers: { Authorization: `Bearer ${bearerToken}` },
      timeout: 10000,
    });

    const userId = meRes.data.data.id;
    const username = meRes.data.data.username;

    // Fetch that user's recent tweets
    const tweetsRes = await axios.get(`${baseUrl}/2/users/${userId}/tweets`, {
      params: {
        max_results: Math.min(limit, 100),
        'tweet.fields': 'id,text,created_at,public_metrics',
        expansions: 'author_id',
      },
      headers: { Authorization: `Bearer ${bearerToken}` },
      timeout: 10000,
    });

    const tweets = (tweetsRes.data.data || []).map(t => ({
      ...t,
      url: `https://twitter.com/${username}/status/${t.id}`,
    }));

    return { data: tweets, meta: tweetsRes.data.meta, username };
  } catch (err) {
    const errData = err.response?.data || { message: err.message };
    logger.error('X timeline fetch failed', { error: errData });
    throw Object.assign(new Error(`X API error: ${errData.detail || errData.title || err.message}`), {
      platform: 'twitter', details: errData,
    });
  }
};

// ── Cross-post orchestrator ───────────────────────────────────────────────────

const crossPost = async (update, event, channels) => {
  const results = { website: true, facebook: null, twitter: null, errors: [] };

  const tasks = [];

  if (channels.includes('facebook')) {
    tasks.push(
      postToFacebook(update, event)
        .then(r => { results.facebook = r; })
        .catch(err => { results.errors.push({ platform: 'facebook', message: err.message }); })
    );
  }

  if (channels.includes('twitter') || channels.includes('x')) {
    tasks.push(
      postToTwitter(update, event)
        .then(r => { results.twitter = r; })
        .catch(err => { results.errors.push({ platform: 'twitter', message: err.message }); })
    );
  }

  await Promise.allSettled(tasks);
  return results;
};

module.exports = {
  crossPost,
  postToFacebook,
  postToTwitter,
  postMessageToFacebook,
  getFacebookFeed,
  postTweetStandalone,
  getXTimeline,
  buildFbMessage,
  buildXTweet,
  buildEventUrl,
};
