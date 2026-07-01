const axios  = require('axios');
const env    = require('../config/environment');
const logger = require('../utils/logger');
const { withRetry } = require('../utils/withRetry');

const isConfigured = () => !!env.buffer.apiKey;

// ── Core GraphQL client ───────────────────────────────────────────────────────

const gql = async (query, variables = {}) => {
  let res;
  try {
    res = await axios.post(
      env.buffer.apiUrl,
      { query, variables },
      {
        headers: {
          Authorization:  `Bearer ${env.buffer.apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );
  } catch (axiosErr) {
    const body   = axiosErr.response?.data;
    const status = axiosErr.response?.status;
    logger.error('Buffer HTTP error', { status, body });
    const detail = body?.errors?.[0]?.message || body?.message || JSON.stringify(body) || axiosErr.message;
    const httpErr = new Error(`Buffer API ${status}: ${detail}`);
    httpErr.status = status; // preserve for withRetry — auth/4xx errors won't be retried
    throw httpErr;
  }

  if (res.data.errors?.length) {
    logger.error('Buffer GraphQL errors', { errors: res.data.errors });
    const msg = res.data.errors.map(e => e.message).join('; ');
    throw new Error(`Buffer GraphQL error: ${msg}`);
  }
  return res.data.data;
};

// ── Step 1: resolve the first organisation ID ─────────────────────────────────

let _cachedOrgId = null;

const getOrganizationId = async () => {
  if (_cachedOrgId) return _cachedOrgId;

  const data = await gql(`
    query GetOrg {
      account {
        id
        name
        organizations {
          id
          name
        }
      }
    }
  `);

  logger.info('Buffer account data', { account: data?.account });

  const orgs = data?.account?.organizations || [];
  if (!orgs.length) throw new Error('No Buffer organizations found on this account');

  _cachedOrgId = orgs[0].id;
  logger.info('Buffer org resolved', { orgId: _cachedOrgId, name: orgs[0].name });
  return _cachedOrgId;
};

// ── Step 2: list channels, optionally filtered by platform ────────────────────

const SERVICE_MAP = {
  facebook: ['facebook', 'facebook_page', 'facebook_group'],
  twitter:  ['twitter', 'x'],
};

const getChannels = async (platform = null) => {
  const orgId = await getOrganizationId();

  const data = await gql(`
    query GetChannels {
      channels(input: { organizationId: "${orgId}" }) {
        id
        name
        service
        avatar
      }
    }
  `);

  let channels = data?.channels || [];
  logger.info('Buffer raw channels', { count: channels.length, services: channels.map(c => c.service) });

  if (platform) {
    const allowed = SERVICE_MAP[platform] || [platform];
    channels = channels.filter(c => allowed.includes(c.service));
  }
  return channels;
};

// ── Facebook service name variants ────────────────────────────────────────────
const isFacebook = (service) =>
  ['facebook', 'facebook_page', 'facebook_group'].includes(service);

// ── Step 3: create a post on a single channel ─────────────────────────────────

const createPost = async ({ channelId, service = '', text, assets = [], publishNow = true }) => {
  const assetItems = assets.map(a =>
    a.type === 'video'
      ? { video: { url: a.url, ...(a.thumbnailUrl ? { thumbnailUrl: a.thumbnailUrl } : {}) } }
      : { image: { url: a.url } }
  );

  const input = {
    text,
    channelId,
    schedulingType: 'automatic',
    mode: publishNow ? 'customScheduled' : 'addToQueue',
    ...(publishNow ? { dueAt: new Date(Date.now() + 60_000).toISOString() } : {}),
    ...(assetItems.length ? { assets: assetItems } : {}),
    ...(isFacebook(service) ? { metadata: { facebook: { type: 'post' } } } : {}),
  };

  logger.info('Buffer createPost', { channelId, service, mode: input.mode, dueAt: input.dueAt });

  const data = await gql(`
    mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess {
          post {
            id
            text
            dueAt
            status
          }
        }
        ... on MutationError {
          message
        }
      }
    }
  `, { input });

  const result = data?.createPost;

  if (result?.message && !result?.post) {
    throw new Error(`Buffer createPost failed: ${result.message}`);
  }

  return result?.post ?? result;
};

// ── Cross-post to multiple channels with per-channel auto-retry ───────────────
// channels: [{ id: string, service: string }]
// Returns: [{ channelId, service, success, postId?, dueAt?, attempts, error? }]

const crossPost = async ({ channels, text, assets = [], publishNow = true }) => {
  if (!isConfigured()) {
    logger.warn('Buffer API key not configured — post skipped');
    return channels.map(ch => ({
      channelId: ch.id,
      service:   ch.service,
      success:   false,
      skipped:   true,
      error:     'Buffer API key not configured',
      attempts:  0,
    }));
  }

  logger.info('Buffer crossPost', { channelCount: channels.length, publishNow });

  const settled = await Promise.allSettled(
    channels.map(ch =>
      withRetry(
        () => createPost({ channelId: ch.id, service: ch.service, text, assets, publishNow }),
        { attempts: 3, baseDelay: 1000, label: `buffer:createPost[${ch.service}:${ch.id}]` }
      )
    )
  );

  return settled.map((r, i) => ({
    channelId: channels[i].id,
    service:   channels[i].service,
    ...(r.status === 'fulfilled'
      ? { success: true,  postId: r.value.result?.id, dueAt: r.value.result?.dueAt, attempts: r.value.attempts }
      : { success: false, error:  r.reason?.message,  attempts: r.reason?.attempts ?? 1 }),
  }));
};

module.exports = { isConfigured, getChannels, createPost, crossPost };
