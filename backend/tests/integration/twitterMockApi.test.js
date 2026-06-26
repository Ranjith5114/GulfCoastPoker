/**
 * Integration tests for the X / Twitter API v2 Mock
 */

const request = require('supertest');
const app = require('../../src/mocks/twitterMockServer');

const BEARER = 'mock-x-bearer-token';
const OAUTH_HEADER = 'OAuth oauth_consumer_key="mock-x-api-key", oauth_token="mock-x-access-token", oauth_signature_method="HMAC-SHA1", oauth_signature="mock", oauth_timestamp="1234567890", oauth_nonce="mock_nonce", oauth_version="1.0"';

const authBearerHeaders = () => ({ Authorization: `Bearer ${BEARER}` });
const authOAuthHeaders = () => ({ Authorization: OAUTH_HEADER });

describe('X / Twitter API v2 Mock', () => {

  describe('Authentication', () => {
    it('rejects requests with no auth', async () => {
      const res = await request(app).post('/2/tweets').send({ text: 'hello' });
      expect(res.status).toBe(401);
    });

    it('accepts Bearer token', async () => {
      const res = await request(app).get('/2/users/me').set(authBearerHeaders());
      expect(res.status).toBe(200);
    });

    it('accepts OAuth 1.0a header', async () => {
      const res = await request(app).get('/2/users/me').set(authOAuthHeaders());
      expect(res.status).toBe(200);
    });

    it('rejects invalid Bearer token', async () => {
      const res = await request(app).get('/2/users/me').set({ Authorization: 'Bearer invalid-xyz' });
      expect(res.status).toBe(401);
    });
  });

  describe('POST /2/oauth2/token', () => {
    it('exchanges auth code for bearer token', async () => {
      const res = await request(app).post('/2/oauth2/token').send({ grant_type: 'authorization_code', code: 'mock-auth-code' });
      expect(res.status).toBe(200);
      expect(res.body.access_token).toBeDefined();
      expect(res.body.token_type).toBe('bearer');
    });

    it('rejects invalid grant_type', async () => {
      const res = await request(app).post('/2/oauth2/token').send({ grant_type: 'client_credentials' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /2/users/me', () => {
    it('returns authenticated user profile', async () => {
      const res = await request(app).get('/2/users/me').set(authBearerHeaders());
      expect(res.status).toBe(200);
      expect(res.body.data.username).toBe('GulfCoastPoker');
      expect(res.body.data.id).toBeDefined();
    });

    it('returns requested user.fields', async () => {
      const res = await request(app).get('/2/users/me').set(authBearerHeaders())
        .query({ 'user.fields': 'description,public_metrics' });
      expect(res.status).toBe(200);
      expect(res.body.data.description).toBeDefined();
    });
  });

  describe('POST /2/tweets — create tweet', () => {
    it('creates a tweet with valid text', async () => {
      const res = await request(app)
        .post('/2/tweets')
        .set(authOAuthHeaders())
        .send({ text: '🃏 Gulf Coast Poker Championship is LIVE! #GolfCoastPoker https://gulfcoastpoker.com/events/evt-001' });
      expect(res.status).toBe(201);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.text).toContain('Gulf Coast Poker');
    });

    it('rejects empty tweet', async () => {
      const res = await request(app).post('/2/tweets').set(authOAuthHeaders()).send({});
      expect(res.status).toBe(400);
    });

    it('rejects tweet over 280 characters', async () => {
      const res = await request(app)
        .post('/2/tweets')
        .set(authOAuthHeaders())
        .send({ text: 'x'.repeat(281) });
      expect(res.status).toBe(400);
      expect(res.body.detail).toContain('too long');
    });

    it('accepts exactly 280 characters', async () => {
      const res = await request(app)
        .post('/2/tweets')
        .set(authOAuthHeaders())
        .send({ text: 'x'.repeat(280) });
      expect(res.status).toBe(201);
    });

    it('extracts hashtags from tweet text', async () => {
      const res = await request(app)
        .post('/2/tweets')
        .set(authOAuthHeaders())
        .send({ text: 'Live from Biloxi! #GulfCoastPoker #Poker #NLH' });
      expect(res.status).toBe(201);
      // Tweet is stored — verify via GET
      const id = res.body.data.id;
      const get = await request(app).get(`/2/tweets/${id}`).set(authBearerHeaders());
      expect(get.body.data.entities?.hashtags?.length).toBeGreaterThan(0);
    });
  });

  describe('GET /2/tweets/:id — get tweet', () => {
    let tweetId;

    beforeEach(async () => {
      const res = await request(app)
        .post('/2/tweets').set(authOAuthHeaders())
        .send({ text: 'Lookup test tweet #GulfCoastPoker' });
      tweetId = res.body.data.id;
    });

    it('retrieves tweet by ID', async () => {
      const res = await request(app).get(`/2/tweets/${tweetId}`).set(authBearerHeaders());
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(tweetId);
    });

    it('returns error for non-existent tweet', async () => {
      const res = await request(app).get('/2/tweets/9999999999999999999').set(authBearerHeaders());
      expect(res.status).toBe(200);
      expect(res.body.errors).toBeDefined();
    });

    it('expands author when requested', async () => {
      const res = await request(app).get(`/2/tweets/${tweetId}`).set(authBearerHeaders())
        .query({ expansions: 'author_id' });
      expect(res.body.includes?.users).toBeDefined();
    });
  });

  describe('DELETE /2/tweets/:id', () => {
    it('deletes a tweet', async () => {
      const create = await request(app).post('/2/tweets').set(authOAuthHeaders()).send({ text: 'to delete' });
      const id = create.body.data.id;
      const del = await request(app).delete(`/2/tweets/${id}`).set(authOAuthHeaders());
      expect(del.status).toBe(200);
      expect(del.body.data.deleted).toBe(true);
    });

    it('returns 404 for already-deleted tweet', async () => {
      const create = await request(app).post('/2/tweets').set(authOAuthHeaders()).send({ text: 'to delete twice' });
      const id = create.body.data.id;
      await request(app).delete(`/2/tweets/${id}`).set(authOAuthHeaders());
      const del2 = await request(app).delete(`/2/tweets/${id}`).set(authOAuthHeaders());
      expect(del2.status).toBe(404);
    });
  });

  describe('GET /2/tweets/search/recent', () => {
    beforeAll(async () => {
      await request(app).post('/2/tweets').set(authOAuthHeaders()).send({ text: 'searchable GCP tournament chip count' });
      await request(app).post('/2/tweets').set(authOAuthHeaders()).send({ text: 'another GCP update live coverage' });
    });

    it('searches tweets by keyword', async () => {
      const res = await request(app).get('/2/tweets/search/recent').set(authBearerHeaders()).query({ query: 'GCP' });
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.meta.result_count).toBeGreaterThan(0);
    });

    it('returns empty for non-matching query', async () => {
      const res = await request(app).get('/2/tweets/search/recent').set(authBearerHeaders()).query({ query: 'xyznotfound123' });
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(0);
    });

    it('requires query parameter', async () => {
      const res = await request(app).get('/2/tweets/search/recent').set(authBearerHeaders());
      expect(res.status).toBe(400);
    });
  });

  describe('GET /2/users/:id/tweets — user timeline', () => {
    it('returns user tweets', async () => {
      const res = await request(app).get('/2/users/1000000000000000001/tweets').set(authBearerHeaders());
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });

  describe('Admin endpoints', () => {
    it('GET /mock-admin/tweets lists all tweets', async () => {
      const res = await request(app).get('/mock-admin/tweets');
      expect(res.status).toBe(200);
      expect(typeof res.body.count).toBe('number');
    });

    it('GET /mock-admin/credentials returns test credentials', async () => {
      const res = await request(app).get('/mock-admin/credentials');
      expect(res.status).toBe(200);
      expect(res.body.bearer).toBe('mock-x-bearer-token');
    });

    it('POST /mock-admin/reset clears tweets', async () => {
      await request(app).post('/2/tweets').set(authOAuthHeaders()).send({ text: 'will be cleared' });
      const res = await request(app).post('/mock-admin/reset');
      expect(res.body.cleared).toBe(true);
      const list = await request(app).get('/mock-admin/tweets');
      expect(list.body.count).toBe(0);
    });
  });
});
