import { mediaApi, tokenStore } from './api';

export function getMediaType(file) {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  return 'file';
}

// Upload a file via backend-issued presigned URL, then return CDN url + key.
// Falls back to a local object URL when no auth token is present (preview/demo mode).
export async function uploadMedia(file, folder = 'updates') {
  if (!tokenStore.getAccess()) {
    return {
      key: `${folder}/preview-${Date.now()}`,
      url: URL.createObjectURL(file),
      cdnUrl: URL.createObjectURL(file),
      mediaType: getMediaType(file),
      name: file.name,
      size: file.size,
    };
  }

  const { key, cdnUrl, mediaType } = await mediaApi.upload(file, folder);
  return { key, cdnUrl, url: cdnUrl, mediaType, name: file.name, size: file.size };
}

export async function confirmMedia(key, cdnUrl, mediaType, updateId, eventId) {
  return mediaApi.confirm({ key, cdnUrl, mediaType, updateId, eventId });
}
