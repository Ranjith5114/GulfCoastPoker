const BASE = import.meta.env.VITE_API_BASE || 'https://dev.gcp.net:3001';
const API  = `${BASE}/api/v1`;

// ── Token storage ────────────────────────────────────────────
export const tokenStore = {
  getAccess:   () => localStorage.getItem('gcp_access_token'),
  getRefresh:  () => localStorage.getItem('gcp_refresh_token'),
  setTokens:   (a, r) => { localStorage.setItem('gcp_access_token', a); localStorage.setItem('gcp_refresh_token', r); },
  clear:       () => { localStorage.removeItem('gcp_access_token'); localStorage.removeItem('gcp_refresh_token'); },
};

// ── Core fetch wrapper ───────────────────────────────────────
let refreshPromise = null;

async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const token = tokenStore.getAccess();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let res = await fetch(`${API}${path}`, { ...options, headers });

  if (res.status === 401 && tokenStore.getRefresh()) {
    // Single refresh flight
    if (!refreshPromise) {
      refreshPromise = refreshTokens().finally(() => { refreshPromise = null; });
    }
    const ok = await refreshPromise;
    if (ok) {
      headers['Authorization'] = `Bearer ${tokenStore.getAccess()}`;
      res = await fetch(`${API}${path}`, { ...options, headers });
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.data   = data;
    throw err;
  }
  return data;
}

async function refreshTokens() {
  const rt = tokenStore.getRefresh();
  if (!rt) return false;
  try {
    const res = await fetch(`${API}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
    });
    if (!res.ok) { tokenStore.clear(); return false; }
    const d = await res.json();
    tokenStore.setTokens(d.data.accessToken, d.data.refreshToken);
    return true;
  } catch {
    tokenStore.clear();
    return false;
  }
}

// ── Auth ─────────────────────────────────────────────────────
export const authApi = {
  login:    (email, password) => apiFetch('/auth/login',    { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (name, email, password) => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) }),
  me:       () => apiFetch('/auth/me'),
  logout:   () => tokenStore.clear(),
};

// ── Events ───────────────────────────────────────────────────
export const eventsApi = {
  list:   (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([,v]) => v != null)).toString();
    return apiFetch(`/events${qs ? `?${qs}` : ''}`);
  },
  get:    (id) => apiFetch(`/events/${id}`),
  create: (payload) => apiFetch('/events',      { method: 'POST',  body: JSON.stringify(payload) }),
  update: (id, payload) => apiFetch(`/events/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
};

// ── Updates ──────────────────────────────────────────────────
export const updatesApi = {
  list:   (eventId, params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([,v]) => v != null)).toString();
    return apiFetch(`/events/${eventId}/updates${qs ? `?${qs}` : ''}`);
  },
  create:       (eventId, payload)      => apiFetch(`/events/${eventId}/updates`,              { method: 'POST',   body: JSON.stringify(payload) }),
  patch:        (eventId, id, payload)  => apiFetch(`/events/${eventId}/updates/${id}`,        { method: 'PATCH',  body: JSON.stringify(payload) }),
  remove:       (eventId, id)           => apiFetch(`/events/${eventId}/updates/${id}`,        { method: 'DELETE' }),
  // Write social post results back to the update record (called after explicit FB/X posting)
  recordSocial: (eventId, id, payload)  => apiFetch(`/events/${eventId}/updates/${id}/social`, { method: 'PATCH',  body: JSON.stringify(payload) }),
};

// ── Media ────────────────────────────────────────────────────
export const mediaApi = {
  presign:  (filename, contentType, folder = 'updates') =>
    apiFetch('/media/presign', { method: 'POST', body: JSON.stringify({ filename, contentType, folder }) }),
  confirm:  (payload) =>
    apiFetch('/media/confirm',  { method: 'POST', body: JSON.stringify(payload) }),
  upload:   async (file, folder = 'updates') => {
    const { data } = await mediaApi.presign(file.name, file.type, folder);
    await fetch(data.presignedUrl, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': file.type },
    });
    return { key: data.key, cdnUrl: data.cdnUrl, mediaType: data.mediaType };
  },
};

// ── Social ───────────────────────────────────────────────────
export const socialApi = {
  repost:  (payload)  => apiFetch('/social/repost',          { method: 'POST', body: JSON.stringify(payload) }),
  log:     (updateId) => apiFetch(`/social/log/${updateId}`),
  test:    ()         => apiFetch('/social/test',             { method: 'POST', body: '{}' }),
};

// ── Facebook Graph API (via backend proxy) ────────────────────
export const facebookApi = {
  // OAuth — fetch the dialog URL (sends JWT), then caller does window.location.href
  getConnectUrl: () => apiFetch('/auth/facebook/url'),
  getStatus:     ()            => apiFetch('/social/facebook/status'),
  getPages:      ()            => apiFetch('/social/facebook/pages'),
  disconnect:    ()            => apiFetch('/social/facebook/disconnect', { method: 'DELETE' }),

  // Posting — pageId is optional; if supplied the backend uses the stored page token
  post:    (message, link, pageId) =>
    apiFetch('/social/facebook/post', {
      method: 'POST',
      body: JSON.stringify({ message, ...(link ? { link } : {}), ...(pageId ? { pageId } : {}) }),
    }),

  // Reading
  getFeed: (limit = 10) => apiFetch(`/social/facebook/feed?limit=${limit}`),
};

// ── X / Twitter API v2 (via backend proxy) ────────────────────
// POST  → api.twitter.com/2/tweets               (post a tweet, OAuth 1.0a)
// GET   → api.twitter.com/2/users/:id/tweets     (read timeline, Bearer token)
export const xApi = {
  tweet:       (text) =>
    apiFetch('/social/x/tweet', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  getTimeline: (limit = 10) =>
    apiFetch(`/social/x/timeline?limit=${limit}`),
};

// ── Buffer cross-posting API ──────────────────────────────────────────────────
// Wraps GET /social/buffer/channels and POST /social/buffer/post via backend proxy.
export const bufferApi = {
  // List connected Buffer channels; platform: 'facebook' | 'twitter' | null (all)
  getChannels: (platform = null) => {
    const qs = platform ? `?platform=${platform}` : '';
    return apiFetch(`/social/buffer/channels${qs}`);
  },
  // Publish a post via Buffer
  // channels: [{ id, service }], assets: [{ url, type }]
  post: ({ channels, text, assets = [], publishNow = true }) =>
    apiFetch('/social/buffer/post', {
      method: 'POST',
      body: JSON.stringify({ channels, text, assets, publishNow }),
    }),
};

// ── Zernio cross-posting API ──────────────────────────────────────────────────
// Wraps POST /v1/posts (Zernio) via backend proxy so the API key stays server-side.
export const zernioApi = {
  // List connected accounts; platform: 'facebook' | 'twitter' | null (all)
  getAccounts: (platform = null) => {
    const qs = platform ? `?platform=${platform}` : '';
    return apiFetch(`/social/zernio/accounts${qs}`);
  },
  // Publish a post to one or more platforms via Zernio
  // platforms: [{ platform: 'facebook'|'twitter', accountId: string }]
  // mediaItems: [{ type: 'image'|'video', url: string, title?: string }]
  post: ({ content, title, platforms, mediaItems = [], publishNow = true }) =>
    apiFetch('/social/zernio/post', {
      method: 'POST',
      body: JSON.stringify({ content, title, platforms, mediaItems, publishNow }),
    }),
};

export default apiFetch;
