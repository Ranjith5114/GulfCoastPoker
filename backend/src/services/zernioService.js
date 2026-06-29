const axios  = require('axios');
const { v4: uuidv4 } = require('uuid');
const env    = require('../config/environment');
const logger = require('../utils/logger');

const isConfigured = () => !!env.zernio.apiKey;

const client = () => axios.create({
  baseURL: env.zernio.baseUrl,
  headers: {
    Authorization:  `Bearer ${env.zernio.apiKey}`,
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// GET /v1/accounts — list social accounts connected in Zernio workspace
const listAccounts = async (platform = null) => {
  const params = { status: 'connected' };
  if (platform) params.platform = platform;
  const res = await client().get('/v1/accounts', { params });
  return res.data.accounts || [];
};

// POST /v1/posts — create a cross-post through Zernio
// platforms: [{ platform: 'facebook'|'twitter', accountId: '<_id from listAccounts>' }]
// mediaItems: [{ type: 'image'|'video', url: string, title?: string }]
const createPost = async ({ content, title, platforms, mediaItems = [], publishNow = true }) => {
  if (!isConfigured()) {
    logger.warn('Zernio API key not configured — post skipped');
    return { skipped: true, reason: 'credentials_missing' };
  }

  const body = {
    content,
    ...(title     ? { title }      : {}),
    ...(mediaItems.length ? { mediaItems } : {}),
    platforms,
    publishNow,
    crosspostingEnabled: true,
  };

  logger.info('Zernio createPost', { platforms: platforms.map(p => p.platform), publishNow });

  const res = await client().post('/v1/posts', body, {
    headers: { 'x-request-id': uuidv4() },
  });
  return res.data;
};

module.exports = { isConfigured, listAccounts, createPost };
