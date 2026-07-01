const { query, transaction } = require('../config/database');
const redis = require('../config/redis');
const { v4: uuidv4 } = require('uuid');
const { parsePagination } = require('../utils/pagination');
const logger = require('../utils/logger');

// ── Mock data store (used when DB unavailable) ─────────────────────────────
const MOCK_EVENTS = require('../../tests/fixtures/events.fixture');
let mockStore = [...MOCK_EVENTS];

let dbAvailable = null;
async function isDbUp() {
  if (dbAvailable !== null) return dbAvailable;
  try { await query('SELECT 1'); dbAvailable = true; }
  catch { dbAvailable = false; }
  return dbAvailable;
}

const CACHE_TTL = 60; // seconds
const cacheKey = (id) => `event:${id}`;
const listCacheKey = (status) => `events:list:${status || 'all'}`;

const formatEvent = (row) => ({
  id: row.id,
  title: row.title,
  shortTitle: row.short_title,
  status: row.status,
  featured: row.featured,
  startDate: row.start_date,
  endDate: row.end_date,
  venue: { name: row.venue_name, address: row.venue_address, room: row.venue_room },
  buyIn: row.buy_in,
  guarantee: row.guarantee,
  totalEntries: row.total_entries,
  prizePool: row.prize_pool,
  playersRemaining: row.players_remaining,
  winner: row.winner_name,
  winnerPrize: row.winner_prize,
  structure: row.structure || {},
  schedule: row.schedule || [],
  thumbnailUrl: row.thumbnail_url,
  description: row.description,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// ── List events ───────────────────────────────────────────────────────────
const listEvents = async ({ status, featured, page = 1, limit = 20 } = {}) => {
  if (await isDbUp()) {
    const cached = await redis.getJson(listCacheKey(status));
    if (cached) return cached;

    const conditions = [];
    const params = [];
    if (status) { params.push(status); conditions.push(`e.status = $${params.length}`); }
    if (featured) conditions.push('e.featured = TRUE');

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { offset } = parsePagination({ page, limit });

    const [dataRes, countRes] = await Promise.all([
      query(`SELECT * FROM events e ${where} ORDER BY e.start_date DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]),
      query(`SELECT COUNT(*) FROM events e ${where}`, params),
    ]);

    const result = {
      events: dataRes.rows.map(formatEvent),
      total: parseInt(countRes.rows[0].count, 10),
    };
    await redis.setJson(listCacheKey(status), result, CACHE_TTL);
    return result;
  }

  // Mock mode
  let events = [...mockStore];
  if (status) events = events.filter(e => e.status === status);
  if (featured) events = events.filter(e => e.featured);
  events.sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
  return { events, total: events.length };
};

// ── Get single event ─────────────────────────────────────────────────────
const getEvent = async (id) => {
  if (await isDbUp()) {
    const cached = await redis.getJson(cacheKey(id));
    if (cached) return cached;
    const result = await query('SELECT * FROM events WHERE id = $1', [id]);
    if (!result.rows.length) return null;
    const event = formatEvent(result.rows[0]);
    await redis.setJson(cacheKey(id), event, CACHE_TTL);
    return event;
  }
  return mockStore.find(e => e.id === id) || null;
};

// ── Create event ─────────────────────────────────────────────────────────
const createEvent = async (data, userId) => {
  if (await isDbUp()) {
    const result = await query(
      `INSERT INTO events
         (title, short_title, status, featured, start_date, end_date,
          venue_name, venue_address, venue_room, buy_in, guarantee,
          structure, schedule, thumbnail_url, description, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       RETURNING *`,
      [data.title, data.shortTitle, data.status || 'upcoming', data.featured || false,
       data.startDate, data.endDate, data.venue.name, data.venue.address, data.venue.room,
       data.buyIn, data.guarantee, JSON.stringify(data.structure || {}),
       JSON.stringify(data.schedule || []), data.thumbnailUrl || null,
       data.description || null, userId]
    );
    await redis.del(listCacheKey());
    return formatEvent(result.rows[0]);
  }

  const newEvent = { id: uuidv4(), ...data, status: data.status || 'upcoming', createdAt: new Date(), updatedAt: new Date() };
  mockStore.push(newEvent);
  return newEvent;
};

// ── Update event ─────────────────────────────────────────────────────────
const updateEvent = async (id, data) => {
  if (await isDbUp()) {
    const fields = [];
    const params = [];
    const map = {
      title: 'title', shortTitle: 'short_title', status: 'status', featured: 'featured',
      startDate: 'start_date', endDate: 'end_date', buyIn: 'buy_in', guarantee: 'guarantee',
      totalEntries: 'total_entries', prizePool: 'prize_pool', playersRemaining: 'players_remaining',
      winnerName: 'winner_name', winnerPrize: 'winner_prize', thumbnailUrl: 'thumbnail_url',
      description: 'description',
    };
    for (const [key, col] of Object.entries(map)) {
      if (data[key] !== undefined) { params.push(data[key]); fields.push(`${col} = $${params.length}`); }
    }
    if (data.structure) { params.push(JSON.stringify(data.structure)); fields.push(`structure = $${params.length}`); }
    if (data.schedule)  { params.push(JSON.stringify(data.schedule));  fields.push(`schedule = $${params.length}`);  }
    if (data.venue)     {
      if (data.venue.name)    { params.push(data.venue.name);    fields.push(`venue_name = $${params.length}`);    }
      if (data.venue.address) { params.push(data.venue.address); fields.push(`venue_address = $${params.length}`); }
      if (data.venue.room)    { params.push(data.venue.room);    fields.push(`venue_room = $${params.length}`);    }
    }
    if (!fields.length) throw new Error('No fields to update');
    params.push(id);
    const result = await query(
      `UPDATE events SET ${fields.join(', ')} WHERE id = $${params.length} RETURNING *`, params
    );
    if (!result.rows.length) return null;
    await Promise.all([redis.del(cacheKey(id)), redis.del(listCacheKey())]);
    return formatEvent(result.rows[0]);
  }

  const idx = mockStore.findIndex(e => e.id === id);
  if (idx < 0) return null;
  mockStore[idx] = { ...mockStore[idx], ...data, updatedAt: new Date() };
  return mockStore[idx];
};

module.exports = { listEvents, getEvent, createEvent, updateEvent };
