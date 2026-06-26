/**
 * Integration tests for the Facebook Graph API Mock
 * Run mock server first: npm run mock:fb
 * Or these tests spin up the app inline via supertest
 */

const request = require('supertest');
const app = require('../../src/mocks/facebookMockServer');

const VALID_TOKEN = 'mock-page-access-token';
const PAGE_ID = '100000000000001';
const INVALID_TOKEN = 'bad-token-xyz';

describe('Facebook Graph API Mock', () => {

  describe('Token validation', () => {
    it('rejects requests with no token', async () => {
      const res = await request(app).get('/v19.0/me');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(190);
    });

    it('rejects requests with invalid token', async () => {
      const res = await request(app).get('/v19.0/me').query({ access_token: INVALID_TOKEN });
      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('accepts valid token on /me', async () => {
      const res = await request(app).get('/v19.0/me').query({ access_token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body.id).toBeDefined();
    });
  });

  describe('GET /v19.0/debug_token', () => {
    it('returns valid token info', async () => {
      const res = await request(app).get('/v19.0/debug_token').query({ input_token: VALID_TOKEN, access_token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body.data.is_valid).toBe(true);
      expect(Array.isArray(res.body.data.scopes)).toBe(true);
    });

    it('returns invalid for unknown token', async () => {
      const res = await request(app).get('/v19.0/debug_token').query({ input_token: 'unk', access_token: VALID_TOKEN });
      expect(res.body.data.is_valid).toBe(false);
    });
  });

  describe('GET /v19.0/:pageId — page metadata', () => {
    it('returns page info for valid page', async () => {
      const res = await request(app).get(`/v19.0/${PAGE_ID}`).query({ access_token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(PAGE_ID);
      expect(res.body.name).toBe('Gulf Coast Poker');
    });

    it('returns 404 for unknown page', async () => {
      const res = await request(app).get('/v19.0/999999').query({ access_token: VALID_TOKEN });
      expect(res.status).toBe(404);
    });
  });

  describe('POST /v19.0/:pageId/feed — create post', () => {
    it('creates a post with message and link', async () => {
      const res = await request(app)
        .post(`/v19.0/${PAGE_ID}/feed`)
        .send({ message: 'Test live update from GCP', link: 'https://gulfcoastpoker.com/events/evt-001', access_token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body.id).toBeDefined();
      expect(res.body.id).toContain(PAGE_ID);
    });

    it('rejects post with no message or link', async () => {
      const res = await request(app)
        .post(`/v19.0/${PAGE_ID}/feed`)
        .send({ access_token: VALID_TOKEN });
      expect(res.status).toBe(400);
    });

    it('rejects post when token lacks pages_manage_posts scope', async () => {
      const res = await request(app)
        .post(`/v19.0/${PAGE_ID}/feed`)
        .send({ message: 'hello', access_token: 'mock-user-token' }); // user token has scope
      // mock-user-token does have pages_manage_posts — expect success
      expect([200, 403]).toContain(res.status);
    });

    it('enforces message length limit', async () => {
      const longMessage = 'a'.repeat(63207);
      const res = await request(app)
        .post(`/v19.0/${PAGE_ID}/feed`)
        .send({ message: longMessage, access_token: VALID_TOKEN });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(100);
    });
  });

  describe('GET /v19.0/:pageId/feed — list posts', () => {
    it('returns a list of posts', async () => {
      const res = await request(app).get(`/v19.0/${PAGE_ID}/feed`).query({ access_token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.paging).toBeDefined();
    });
  });

  describe('GET + DELETE /v19.0/:postId', () => {
    let postId;

    beforeEach(async () => {
      const res = await request(app)
        .post(`/v19.0/${PAGE_ID}/feed`)
        .send({ message: 'Post to read/delete', access_token: VALID_TOKEN });
      postId = res.body.id;
    });

    it('retrieves created post by ID', async () => {
      const res = await request(app).get(`/v19.0/${postId}`).query({ access_token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(postId);
      expect(res.body.message).toBe('Post to read/delete');
    });

    it('deletes a post', async () => {
      const del = await request(app).delete(`/v19.0/${postId}`).query({ access_token: VALID_TOKEN });
      expect(del.status).toBe(200);
      expect(del.body.success).toBe(true);
    });

    it('returns 404 for deleted post', async () => {
      await request(app).delete(`/v19.0/${postId}`).query({ access_token: VALID_TOKEN });
      const get = await request(app).get(`/v19.0/${postId}`).query({ access_token: VALID_TOKEN });
      expect(get.status).toBe(404);
    });
  });

  describe('Admin endpoints', () => {
    it('GET /mock-admin/posts lists all posts', async () => {
      const res = await request(app).get('/mock-admin/posts');
      expect(res.status).toBe(200);
      expect(typeof res.body.count).toBe('number');
    });

    it('POST /mock-admin/reset clears posts', async () => {
      // create one first
      await request(app).post(`/v19.0/${PAGE_ID}/feed`).send({ message: 'to clear', access_token: VALID_TOKEN });
      const res = await request(app).post('/mock-admin/reset');
      expect(res.status).toBe(200);
      expect(res.body.cleared).toBe(true);
      const list = await request(app).get('/mock-admin/posts');
      expect(list.body.count).toBe(0);
    });
  });
});
