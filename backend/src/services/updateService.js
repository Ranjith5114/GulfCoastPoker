const { query } = require('../config/database');
const redis = require('../config/redis');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

let MOCK_UPDATES = require('../../tests/fixtures/updates.fixture');

let dbAvailable = null;
async function isDbUp() {
  if (dbAvailable !== null) return dbAvailable;
  try { await query('SELECT 1'); dbAvailable = true; }
  catch { dbAvailable = false; }
  return dbAvailable;
}

const CACHE_TTL = 30;
const listKey = (eventId) => `updates:${eventId}`;

const formatUpdate = (row) => ({
  id: row.id,
  eventId: row.event_id,
  type: row.type,
  title: row.title,
  content: row.content,
  chipCounts: row.chip_counts || [],
  channels: row.channels || [],
  isPublished: row.is_published,
  fbPostId:  row.fb_post_id  || null,
  fbPageId:  row.fb_page_id  || null,
  fbPostUrl: row.fb_post_url || null,
  xPostId:   row.x_post_id  || null,
  xPostUrl:  row.x_post_url  || null,
  media: row.media || [],
  author: row.author_name ? { id: row.author_id, name: row.author_name, role: row.author_role } : null,
  timestamp: row.created_at,
  updatedAt: row.updated_at,
});

const listUpdates = async (eventId, { type, page = 1, limit = 50 } = {}) => {
  if (await isDbUp()) {
    const cached = await redis.getJson(listKey(eventId));
    if (cached && !type) return cached;

    const params = [eventId];
    let where = 'u.event_id = $1 AND u.is_published = TRUE';
    if (type) { params.push(type); where += ` AND u.type = $${params.length}`; }

    const result = await query(
      `SELECT u.*,
              usr.name AS author_name, usr.role AS author_role,
              COALESCE(
                json_agg(json_build_object(
                  'id', m.id, 'mediaType', m.media_type,
                  'cdnUrl', m.cdn_url, 'name', m.file_name
                )) FILTER (WHERE m.id IS NOT NULL), '[]'
              ) AS media
       FROM updates u
       LEFT JOIN users usr ON usr.id = u.author_id
       LEFT JOIN media m   ON m.update_id = u.id
       WHERE ${where}
       GROUP BY u.id, usr.name, usr.role
       ORDER BY u.created_at DESC
       LIMIT $${params.length + 1}`,
      [...params, limit]
    );

    const updates = result.rows.map(formatUpdate);
    if (!type) await redis.setJson(listKey(eventId), updates, CACHE_TTL);
    return updates;
  }

  let updates = MOCK_UPDATES.filter(u => u.eventId === eventId && u.isPublished !== false);
  if (type) updates = updates.filter(u => u.type === type);
  return updates.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
};

const getUpdate = async (id) => {
  if (await isDbUp()) {
    const result = await query(
      `SELECT u.*, usr.name AS author_name, usr.role AS author_role,
              COALESCE(json_agg(json_build_object('id', m.id,'mediaType',m.media_type,'cdnUrl',m.cdn_url,'name',m.file_name))
                FILTER (WHERE m.id IS NOT NULL), '[]') AS media
       FROM updates u
       LEFT JOIN users usr ON usr.id = u.author_id
       LEFT JOIN media m ON m.update_id = u.id
       WHERE u.id = $1 GROUP BY u.id, usr.name, usr.role`, [id]
    );
    return result.rows.length ? formatUpdate(result.rows[0]) : null;
  }
  return MOCK_UPDATES.find(u => u.id === id) || null;
};

const createUpdate = async (data, userId) => {
  if (await isDbUp()) {
    const result = await query(
      `INSERT INTO updates (event_id, author_id, type, title, content, chip_counts, channels)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [data.eventId, userId, data.type, data.title, data.content,
       JSON.stringify(data.chipCounts || []), data.channels || ['website']]
    );
    await redis.del(listKey(data.eventId));
    return formatUpdate(result.rows[0]);
  }

  const newUpdate = {
    id: uuidv4(), ...data, isPublished: true,
    timestamp: new Date().toISOString(), updatedAt: new Date().toISOString(),
    media: [],
    author: { id: userId, name: data.authorName || 'Staff', role: data.authorRole || 'reporter' },
  };
  MOCK_UPDATES.unshift(newUpdate);
  return newUpdate;
};

const editUpdate = async (id, data, requesterId, requesterRole) => {
  if (await isDbUp()) {
    // Reporters can only edit their own posts
    const existing = await getUpdate(id);
    if (!existing) return null;
    if (requesterRole !== 'admin' && existing.author?.id !== requesterId) {
      throw Object.assign(new Error('Cannot edit another staff member\'s update'), { statusCode: 403 });
    }

    const fields = []; const params = [];
    if (data.title)   { params.push(data.title);   fields.push(`title = $${params.length}`); }
    if (data.content) { params.push(data.content); fields.push(`content = $${params.length}`); }
    if (data.chipCounts !== undefined) { params.push(JSON.stringify(data.chipCounts)); fields.push(`chip_counts = $${params.length}`); }
    params.push(id);

    const result = await query(
      `UPDATE updates SET ${fields.join(', ')} WHERE id = $${params.length} RETURNING *`, params
    );
    await redis.del(listKey(result.rows[0].event_id));
    return formatUpdate(result.rows[0]);
  }

  const idx = MOCK_UPDATES.findIndex(u => u.id === id);
  if (idx < 0) return null;
  MOCK_UPDATES[idx] = { ...MOCK_UPDATES[idx], ...data, updatedAt: new Date().toISOString() };
  return MOCK_UPDATES[idx];
};

const deleteUpdate = async (id, requesterId, requesterRole) => {
  if (await isDbUp()) {
    const existing = await getUpdate(id);
    if (!existing) return false;
    if (requesterRole !== 'admin' && existing.author?.id !== requesterId) {
      throw Object.assign(new Error('Cannot delete another staff member\'s update'), { statusCode: 403 });
    }
    await query('DELETE FROM updates WHERE id = $1', [id]);
    await redis.del(listKey(existing.eventId));
    return true;
  }

  const idx = MOCK_UPDATES.findIndex(u => u.id === id);
  if (idx < 0) return false;
  MOCK_UPDATES.splice(idx, 1);
  return true;
};

// Record social post results back onto the update row.
// All params are optional — only non-null values overwrite existing ones.
const setSocialIds = async (id, { fbPostId, fbPageId, fbPostUrl, xPostId, xPostUrl, channels } = {}) => {
  if (!await isDbUp()) return;

  const sets   = [];
  const params = [];

  const maybe = (val, col) => {
    if (val != null) { params.push(val); sets.push(`${col} = $${params.length}`); }
  };

  maybe(fbPostId,  'fb_post_id');
  maybe(fbPageId,  'fb_page_id');
  maybe(fbPostUrl, 'fb_post_url');
  maybe(xPostId,   'x_post_id');
  maybe(xPostUrl,  'x_post_url');

  // Merge channels: union the incoming list with whatever is already stored
  if (channels?.length) {
    params.push(channels);
    sets.push(`channels = array(SELECT DISTINCT unnest(channels || $${params.length}::text[]))`);
  }

  if (!sets.length) return;

  params.push(id);
  await query(`UPDATE updates SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
};

module.exports = { listUpdates, getUpdate, createUpdate, editUpdate, deleteUpdate, setSocialIds };
