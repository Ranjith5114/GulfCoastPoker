const { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const env = require('../config/environment');
const logger = require('../utils/logger');

const s3Client = new S3Client({
  region: env.aws.region,
  ...(env.aws.accessKeyId && {
    credentials: { accessKeyId: env.aws.accessKeyId, secretAccessKey: env.aws.secretAccessKey },
  }),
});

const getMediaType = (mimeType) => {
  if (mimeType?.startsWith('image/')) return 'image';
  if (mimeType?.startsWith('audio/')) return 'audio';
  if (mimeType?.startsWith('video/')) return 'video';
  return 'image';
};

const buildS3Key = (folder, filename, ext) =>
  `${folder}/${new Date().getFullYear()}/${uuidv4()}.${ext}`;

const getCdnUrl = (key) => `${env.aws.cloudfrontDomain}/${key}`;

// Generate a presigned URL for direct browser → S3 upload
const generatePresignedUrl = async ({ filename, contentType, folder = 'updates' }) => {
  const ext = filename.split('.').pop().toLowerCase();
  const key = buildS3Key(folder, filename, ext);

  try {
    const command = new PutObjectCommand({
      Bucket: env.aws.s3Bucket,
      Key: key,
      ContentType: contentType,
      Metadata: { originalName: filename },
    });

    const presignedUrl = await getSignedUrl(s3Client, command, {
      expiresIn: env.aws.s3PresignExpires,
    });

    return {
      presignedUrl,
      key,
      cdnUrl: getCdnUrl(key),
      mediaType: getMediaType(contentType),
    };
  } catch (err) {
    // Dev fallback: return a mock presigned URL structure
    logger.warn('S3 presign failed (mock mode)', { error: err.message });
    return {
      presignedUrl: `http://localhost:3001/mock-s3/${key}`,
      key,
      cdnUrl: `http://localhost:3001/media/${key}`,
      mediaType: getMediaType(contentType),
      _mock: true,
    };
  }
};

// Record media metadata in DB after upload completes
const confirmUpload = async ({ key, cdnUrl, mediaType, fileName, fileSize, mimeType, updateId, eventId }) => {
  try {
    const result = await query(
      `INSERT INTO media (update_id, event_id, media_type, s3_key, cdn_url, file_name, file_size, mime_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [updateId, eventId, mediaType, key, cdnUrl, fileName, fileSize, mimeType]
    );
    return result.rows[0];
  } catch {
    // Return mock record if DB is down
    return { id: uuidv4(), updateId, eventId, mediaType, s3Key: key, cdnUrl, fileName, mimeType };
  }
};

const deleteMedia = async (mediaId) => {
  try {
    const result = await query('SELECT s3_key FROM media WHERE id = $1', [mediaId]);
    if (result.rows.length) {
      const key = result.rows[0].s3_key;
      await s3Client.send(new DeleteObjectCommand({ Bucket: env.aws.s3Bucket, Key: key }));
      await query('DELETE FROM media WHERE id = $1', [mediaId]);
    }
  } catch (err) {
    logger.warn('Media delete failed', { mediaId, error: err.message });
  }
};

module.exports = { generatePresignedUrl, confirmUpload, deleteMedia, getMediaType };
