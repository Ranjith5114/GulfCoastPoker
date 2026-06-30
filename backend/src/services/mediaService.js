const { createClient } = require('@supabase/supabase-js');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const env = require('../config/environment');
const logger = require('../utils/logger');

// ── Supabase client (service-role — bypasses RLS for server-side operations) ──
let supabase = null;
const getClient = () => {
  if (!supabase) {
    if (!env.supabase.url || !env.supabase.serviceRoleKey) {
      throw new Error('Supabase credentials not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)');
    }
    supabase = createClient(env.supabase.url, env.supabase.serviceRoleKey, {
      auth: { persistSession: false },
    });
  }
  return supabase;
};

const BUCKET = () => env.supabase.storageBucket;

// ── Helpers ───────────────────────────────────────────────────────────────────

const getMediaType = (mimeType) => {
  if (mimeType?.startsWith('image/')) return 'image';
  if (mimeType?.startsWith('audio/')) return 'audio';
  if (mimeType?.startsWith('video/')) return 'video';
  return 'image';
};

const buildStorageKey = (folder, filename) => {
  const ext = filename.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '');
  const year = new Date().getFullYear();
  return `${folder}/${year}/${uuidv4()}.${ext}`;
};

const publicUrl = (key) =>
  `${env.supabase.url}/storage/v1/object/public/${BUCKET()}/${key}`;

// ── Core API ──────────────────────────────────────────────────────────────────

/**
 * Generate a signed upload URL.
 * The browser PUTs the file directly to Supabase Storage using this URL.
 * After upload the CDN URL is simply the public bucket URL (no extra confirm step needed for URL).
 */
const generatePresignedUrl = async ({ filename, contentType, folder = 'updates' }) => {
  const key = buildStorageKey(folder, filename);

  try {
    const sb = getClient();
    const { data, error } = await sb.storage
      .from(BUCKET())
      .createSignedUploadUrl(key);

    if (error) throw error;

    return {
      presignedUrl: data.signedUrl,
      key,
      cdnUrl:    publicUrl(key),
      mediaType: getMediaType(contentType),
    };
  } catch (err) {
    logger.warn('Supabase Storage presign failed (mock mode)', { error: err.message });
    // Dev fallback — lets the app run without storage credentials
    return {
      presignedUrl: `http://localhost:3001/mock-storage/${key}`,
      key,
      cdnUrl:    `http://localhost:3001/media/${key}`,
      mediaType: getMediaType(contentType),
      _mock: true,
    };
  }
};

/**
 * Record media metadata in DB after upload completes.
 * s3_key column stores the Supabase Storage path (same schema, different provider).
 */
const confirmUpload = async ({ key, cdnUrl, mediaType, fileName, fileSize, mimeType, updateId, eventId }) => {
  try {
    const result = await query(
      `INSERT INTO media (update_id, event_id, media_type, s3_key, cdn_url, file_name, file_size, mime_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [updateId, eventId, mediaType, key, cdnUrl, fileName, fileSize, mimeType]
    );
    return result.rows[0];
  } catch {
    return { id: uuidv4(), updateId, eventId, mediaType, storageKey: key, cdnUrl, fileName, mimeType };
  }
};

/**
 * Delete a media record and remove the file from Supabase Storage.
 */
const deleteMedia = async (mediaId) => {
  try {
    const result = await query('SELECT s3_key FROM media WHERE id = $1', [mediaId]);
    if (result.rows.length) {
      const key = result.rows[0].s3_key;
      const sb = getClient();
      const { error } = await sb.storage.from(BUCKET()).remove([key]);
      if (error) logger.warn('Supabase Storage delete failed', { key, error: error.message });
      await query('DELETE FROM media WHERE id = $1', [mediaId]);
    }
  } catch (err) {
    logger.warn('Media delete failed', { mediaId, error: err.message });
  }
};

/**
 * Generate a time-limited signed *download* URL (for private buckets).
 * Not needed for public buckets but exported for future use.
 */
const getSignedDownloadUrl = async (key, expiresIn = 3600) => {
  const sb = getClient();
  const { data, error } = await sb.storage
    .from(BUCKET())
    .createSignedUrl(key, expiresIn);
  if (error) throw error;
  return data.signedUrl;
};

module.exports = { generatePresignedUrl, confirmUpload, deleteMedia, getMediaType, getSignedDownloadUrl };
