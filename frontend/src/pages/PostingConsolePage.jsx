import { useState, useRef, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Send, Upload, X, Globe, ImageIcon, Volume2,
  Video, AlertCircle, CheckCircle, Plus, Minus, ArrowLeft,
  RefreshCw, Loader2, ExternalLink
} from 'lucide-react';

const FbIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>
  </svg>
);
const XIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

import Layout from '../components/layout/Layout';
import ZernioAccountSelector from '../components/console/ZernioAccountSelector';
import BufferChannelSelector from '../components/console/BufferChannelSelector';
import RichTextEditor from '../components/editor/RichTextEditor';
import { useAuth } from '../context/AuthContext';
import { useEvents } from '../context/EventContext';
import { uploadMedia, getMediaType } from '../services/mediaService';
import { zernioApi, bufferApi, updatesApi } from '../services/api';

// ── Social provider toggle ────────────────────────────────────────────────────
// Priority: VITE_SOCIAL_PROVIDER env var → localStorage → 'zernio'
const ENV_PROVIDER = import.meta.env.VITE_SOCIAL_PROVIDER || null;
const STORAGE_KEY  = 'gcp_social_provider';

const readProvider  = () => ENV_PROVIDER || localStorage.getItem(STORAGE_KEY) || 'zernio';
const writeProvider = (p) => { if (!ENV_PROVIDER) localStorage.setItem(STORAGE_KEY, p); };

const UPDATE_TYPES = [
  { value: 'live_note',   label: 'Live Note / News' },
  { value: 'chip_count',  label: 'Chip Count' },
  { value: 'bustout',     label: 'Bust Out' },
  { value: 'result',      label: 'Result' },
  { value: 'schedule',    label: 'Schedule Update' },
];

const CHANNELS = [
  { id: 'website',  label: 'Website',    Icon: Globe,  activeClass: 'border-poker-blue  bg-poker-blue/10  text-poker-blue' },
  { id: 'facebook', label: 'Facebook',   Icon: FbIcon, activeClass: 'border-[#1877F2]   bg-[#1877F2]/10   text-[#1877F2]' },
  { id: 'twitter',  label: 'X / Twitter',Icon: XIcon,  activeClass: 'border-poker-teal  bg-poker-teal/10  text-poker-teal' },
];

// ── Social result banner with per-channel status + retry ─────────────────────
function SocialResultBanner({ result, onRetry, onDismiss, retrying }) {
  if (!result) return null;

  const channelDefs = [
    { key: 'website',  label: 'Website',     Icon: Globe,  color: '#3C8CB4' },
    { key: 'facebook', label: 'Facebook',    Icon: FbIcon, color: '#1877F2' },
    { key: 'twitter',  label: 'X / Twitter', Icon: XIcon,  color: '#1D9BF0' },
  ];

  const anyFailure = result.channels.some(ch => {
    if (ch === 'facebook') return !!result.social?.facebook?.error;
    if (ch === 'twitter')  return !!result.social?.twitter?.error;
    return false;
  });

  return (
    <div className="mb-6 rounded-xl overflow-hidden"
      style={{ border: `1px solid ${anyFailure ? 'rgba(144,72,36,0.4)' : 'rgba(140,240,220,0.3)'}` }}>

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3"
        style={{ backgroundColor: anyFailure ? 'rgba(144,72,36,0.12)' : 'rgba(140,240,220,0.08)' }}>
        <div className="flex items-center gap-2">
          {anyFailure
            ? <AlertCircle className="w-4 h-4" style={{ color: 'var(--color-15)' }} />
            : <CheckCircle className="w-4 h-4" style={{ color: 'var(--color-3)' }} />}
          <span className="font-semibold text-sm" style={{ color: anyFailure ? 'var(--color-15)' : 'var(--color-3)' }}>
            {anyFailure ? 'Posted — some channels need attention' : 'Update posted successfully!'}
          </span>
        </div>
        <button onClick={onDismiss} className="opacity-50 hover:opacity-100 transition-opacity">
          <X className="w-4 h-4" style={{ color: 'var(--color-10)' }} />
        </button>
      </div>

      {/* Per-channel rows */}
      <div style={{ backgroundColor: 'var(--color-9)' }}>
        {result.channels.map(ch => {
          const def  = channelDefs.find(d => d.key === ch);
          if (!def) return null;
          const { Icon, label, color } = def;
          const s = result.social?.[ch === 'twitter' ? 'twitter' : ch]; // website has no social entry
          const isRetrying = retrying?.[ch];

          if (ch === 'website') {
            return (
              <div key={ch} className="flex items-center gap-3 px-4 py-3 border-b"
                style={{ borderColor: 'var(--color-border)' }}>
                <Icon className="w-4 h-4 flex-shrink-0" style={{ color }} />
                <span className="text-sm flex-1" style={{ color: 'var(--color-20)' }}>{label}</span>
                <span className="text-xs font-semibold" style={{ color: 'var(--color-3)' }}>✓ Published</span>
                <Link to={`/events/${result.eventId}#${result.updateId}`}
                  className="text-xs flex items-center gap-1 hover:opacity-80"
                  style={{ color: 'var(--color-7)' }}>
                  View <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            );
          }

          if (!s) return null; // channel wasn't attempted

          return (
            <div key={ch} className="flex items-center gap-3 px-4 py-3 border-b last:border-0"
              style={{ borderColor: 'var(--color-border)' }}>
              <Icon className="w-4 h-4 flex-shrink-0" style={{ color }} />
              <span className="text-sm font-medium" style={{ color: 'var(--color-20)' }}>{label}</span>

              {s.success ? (
                <>
                  <span className="text-xs font-semibold ml-auto" style={{ color: 'var(--color-3)' }}>
                    ✓ Published{s.attempts > 1 ? ` (attempt ${s.attempts})` : ''}
                  </span>
                  {s.url && (
                    <a href={s.url} target="_blank" rel="noopener noreferrer"
                      className="text-xs flex items-center gap-1 hover:opacity-80"
                      style={{ color }}>
                      View <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </>
              ) : isRetrying ? (
                <span className="text-xs ml-auto flex items-center gap-1.5" style={{ color: 'var(--color-5)' }}>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Retrying…
                </span>
              ) : (
                <>
                  <div className="flex-1 ml-2 min-w-0">
                    <p className="text-xs" style={{ color: '#f87171' }}>
                      ✗ Failed{s.attempts > 1 ? ` after ${s.attempts} attempts` : ''} — {s.error}
                    </p>
                  </div>
                  <button
                    onClick={() => onRetry(ch)}
                    className="flex-shrink-0 flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-lg transition-all"
                    style={{
                      backgroundColor: 'rgba(240,160,20,0.12)',
                      border: '1px solid rgba(240,160,20,0.3)',
                      color: 'var(--color-18)',
                    }}>
                    <RefreshCw className="w-3 h-3" /> Retry
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChipCountEditor({ rows, onChange }) {
  const addRow    = () => onChange([...rows, { player: '', chips: '', seat: '' }]);
  const removeRow = (i) => onChange(rows.filter((_, idx) => idx !== i));
  const updateRow = (i, field, val) => onChange(rows.map((r, idx) => idx === i ? { ...r, [field]: val } : r));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[var(--color-10)]">Chip Counts</p>
        <button type="button" onClick={addRow}
          className="flex items-center gap-1 text-xs text-poker-gold hover:text-poker-amber transition-colors">
          <Plus className="w-3 h-3" /> Add Row
        </button>
      </div>
      {rows.map((row, i) => (
        <div key={i} className="flex gap-2 items-center">
          <input value={row.player} onChange={e => updateRow(i, 'player', e.target.value)}
            placeholder="Player name" className="input text-sm flex-1" />
          <input value={row.chips} onChange={e => updateRow(i, 'chips', e.target.value)}
            placeholder="Chips" type="number" className="input text-sm w-28" />
          <input value={row.seat} onChange={e => updateRow(i, 'seat', e.target.value)}
            placeholder="Seat" className="input text-sm w-20" />
          <button type="button" onClick={() => removeRow(i)}
            className="p-1.5 text-poker-muted hover:text-poker-red transition-colors">
            <Minus className="w-4 h-4" />
          </button>
        </div>
      ))}
      {rows.length === 0 && (
        <p className="text-poker-muted text-xs">No chip counts yet. Click "Add Row".</p>
      )}
    </div>
  );
}

export default function PostingConsolePage() {
  const { user, isStaff } = useAuth();
  const { events, addUpdate, getEvent } = useEvents();
  const [searchParams, setSearchParams] = useSearchParams();

  const preSelectedEvent = searchParams.get('event') || '';

  // Facebook OAuth callback flags
  const fbConnected  = searchParams.get('fb_connected') === '1';
  const fbError      = searchParams.get('fb_error') || '';
  const fbPageCount  = parseInt(searchParams.get('pages') || '0', 10);

  const [form, setForm] = useState({
    eventId:    preSelectedEvent,
    type:       'live_note',
    title:      '',
    content:    '',
    channels:   ['website'],
    chipCounts: [],
  });
  const [socialProvider,          setSocialProvider]          = useState(readProvider);
  const [selectedZernioFbAccount, setSelectedZernioFbAccount] = useState(null);
  const [selectedZernioXAccount,  setSelectedZernioXAccount]  = useState(null);
  const [selectedBufferFbChannel, setSelectedBufferFbChannel] = useState(null); // {id, service}
  const [selectedBufferXChannel,  setSelectedBufferXChannel]  = useState(null); // {id, service}

  const handleProviderSwitch = (p) => { setSocialProvider(p); writeProvider(p); };

  const [mediaFiles,     setMediaFiles]     = useState([]);
  const [uploading,      setUploading]      = useState(false);
  const [submitting,     setSubmitting]     = useState(false);
  const [success,        setSuccess]        = useState(null);
  const [retryingSocial, setRetryingSocial] = useState({ facebook: false, twitter: false });
  const [error,          setError]          = useState('');
  const fileInputRef = useRef();

  // Retry posting to a single failed social channel using the stored retryPayload
  const handleRetrySocial = useCallback(async (channel) => {
    if (!success?.retryPayload) return;
    const { provider, content, mediaAssets,
            bufferFbChannel, bufferXChannel,
            zernioFbAccountId, zernioXAccountId,
            eventId, updateId } = success.retryPayload;

    setRetryingSocial(r => ({ ...r, [channel]: true }));
    try {
      let socialResult = null;
      let socialError  = null;
      let attempts     = 1;

      if (provider === 'buffer') {
        const ch = channel === 'facebook' ? bufferFbChannel : bufferXChannel;
        if (!ch) throw new Error('No Buffer channel selected for this platform');
        const bRes   = await bufferApi.post({ channels: [ch], text: content, assets: mediaAssets, publishNow: true });
        const entry  = bRes?.data?.results?.[0] ?? bRes?.results?.[0];
        attempts     = entry?.attempts ?? 1;
        if (entry?.success) socialResult = { postId: entry.postId, url: null };
        else throw Object.assign(new Error(entry?.error || 'Buffer retry failed'), { attempts });
      } else {
        // Zernio
        const accountId = channel === 'facebook' ? zernioFbAccountId : zernioXAccountId;
        if (!accountId) throw new Error('No Zernio account selected for this platform');
        const platform  = channel === 'twitter' ? 'twitter' : 'facebook';
        const zRes      = await zernioApi.post({
          content,
          platforms:  [{ platform, accountId }],
          mediaItems: mediaAssets.map(a => ({ type: a.type, url: a.url })),
          publishNow: true,
        });
        const payload = zRes?.data ?? zRes;
        attempts      = payload?.attempts ?? 1;
        if (payload?.success === false) throw Object.assign(new Error(payload.error || 'Zernio retry failed'), { attempts });
        const post = payload?.post ?? payload;
        socialResult = { postId: post?._id, url: null };
      }

      // Persist social result back to the update record
      if (socialResult?.postId) {
        const patch = channel === 'facebook'
          ? { fbPostId: socialResult.postId }
          : { xPostId:  socialResult.postId };
        await updatesApi.recordSocial(eventId, updateId, patch).catch(() => {});
      }

      // Update success state
      setSuccess(s => ({
        ...s,
        social: {
          ...s.social,
          [channel === 'twitter' ? 'twitter' : 'facebook']: {
            attempted: true, success: true, error: null,
            attempts, postId: socialResult?.postId, url: socialResult?.url,
          },
        },
      }));
    } catch (err) {
      setSuccess(s => ({
        ...s,
        social: {
          ...s.social,
          [channel === 'twitter' ? 'twitter' : 'facebook']: {
            ...s.social?.[channel === 'twitter' ? 'twitter' : 'facebook'],
            error:    err.message,
            attempts: err.attempts ?? 1,
          },
        },
      }));
    } finally {
      setRetryingSocial(r => ({ ...r, [channel]: false }));
    }
  }, [success]);

  // Clear OAuth query params from URL after reading them
  useEffect(() => {
    if (fbConnected || fbError) {
      const next = new URLSearchParams(searchParams);
      next.delete('fb_connected');
      next.delete('fb_error');
      next.delete('pages');
      setSearchParams(next, { replace: true });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isStaff) {
    return (
      <Layout>
        <div className="max-w-xl mx-auto px-4 py-16 text-center">
          <AlertCircle className="w-12 h-12 text-poker-red mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Staff Access Only</h2>
          <p className="text-poker-muted mb-6">You need a staff account to access the posting console.</p>
          <Link to="/events" className="btn-primary">Browse Events</Link>
        </div>
      </Layout>
    );
  }

  const toggleChannel = (ch) => {
    setForm(f => ({
      ...f,
      channels: f.channels.includes(ch)
        ? f.channels.filter(c => c !== ch)
        : [...f.channels, ch],
    }));
  };

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files);
    setUploading(true);
    try {
      const uploaded = await Promise.all(
        files.map(async (file) => {
          const result = await uploadMedia(file);
          return { ...result, mediaType: getMediaType(file) };
        })
      );
      setMediaFiles(prev => [...prev, ...uploaded]);
    } catch (err) {
      setError('Media upload failed: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const removeMedia = (i) => setMediaFiles(prev => prev.filter((_, idx) => idx !== i));

  const uploadImageForEditor = async (file) => {
    const result = await uploadMedia(file);
    return result;
  };

  const getPlainContent = () => form.content.replace(/<[^>]*>/g, '').trim();

  const buildFacebookMessage = (event) => [
    event ? `🃏 ${event.shortTitle || event.title}` : '',
    '',
    `📢 ${form.title}`,
    '',
    getPlainContent(),
    '',
    '#GulfCoastPoker #PokerTournament #LivePoker',
  ].filter(Boolean).join('\n');

  const buildXTweetText = (event, link) => {
    const header = event ? `🃏 ${event.shortTitle || event.title}` : '';
    const plain  = getPlainContent();
    const body   = plain.length > 200 ? plain.slice(0, 199) + '…' : plain;
    const tags   = '#GulfCoastPoker #Poker';
    return `${header}\n\n${form.title}\n\n${body}\n\n${link}\n\n${tags}`.slice(0, 280);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.eventId)        { setError('Please select an event'); return; }
    if (!form.title.trim())   { setError('Title is required'); return; }
    const plainContent = form.content.replace(/<[^>]*>/g, '').trim();
    if (!plainContent) { setError('Content is required'); return; }
    if (form.channels.length === 0) { setError('Select at least one channel'); return; }

    setSubmitting(true);
    try {
      const chipCounts = form.chipCounts
        .filter(r => r.player && r.chips)
        .map(r => ({ ...r, chips: parseInt(r.chips) }));

      // Pass ALL channels to the backend — it stores them as metadata but no longer
      // auto-cross-posts. Social posting happens explicitly below.
      const update = await addUpdate(form.eventId, {
        type:       form.type,
        title:      form.title,
        content:    form.content,
        chipCounts,
        media:      mediaFiles,
        channels:   form.channels,
      });

      const event    = getEvent(form.eventId);
      const siteBase = import.meta.env.VITE_SITE_URL || window.location.origin;
      const deepLink = `${siteBase}/events/${form.eventId}#${update.id}`;

      const postContent = buildFacebookMessage(event) + `\n\n${deepLink}`;
      const mediaAssets = mediaFiles
        .filter(f => f.cdnUrl)
        .map(f => ({ url: f.cdnUrl, type: f.mediaType === 'audio' ? 'video' : f.mediaType }));

      const wantFacebook = form.channels.includes('facebook');
      const wantTwitter  = form.channels.includes('twitter');

      // social holds per-channel results: { facebook: {...}, twitter: {...} }
      const social = {};

      if (socialProvider === 'buffer') {
        const bufferChannels = [
          ...(wantFacebook && selectedBufferFbChannel ? [selectedBufferFbChannel] : []),
          ...(wantTwitter  && selectedBufferXChannel  ? [selectedBufferXChannel]  : []),
        ];
        if (bufferChannels.length > 0) {
          // Route always returns 200 — auto-retry already happened inside bufferService
          const bRes    = await bufferApi.post({ channels: bufferChannels, text: postContent, assets: mediaAssets, publishNow: true }).catch(err => ({ error: err.message }));
          const results = bRes?.data?.results ?? bRes?.results ?? [];

          if (wantFacebook && selectedBufferFbChannel) {
            const e = results.find(r => r.channelId === selectedBufferFbChannel.id) ?? { success: false, error: bRes?.error || 'No response', attempts: 1 };
            social.facebook = { attempted: true, success: e.success, error: e.error || null, attempts: e.attempts ?? 1, postId: e.postId ?? null, url: null };
          }
          if (wantTwitter && selectedBufferXChannel) {
            const e = results.find(r => r.channelId === selectedBufferXChannel.id) ?? { success: false, error: bRes?.error || 'No response', attempts: 1 };
            social.twitter = { attempted: true, success: e.success, error: e.error || null, attempts: e.attempts ?? 1, postId: e.postId ?? null, url: null };
          }
        }
      } else {
        // ── Zernio ───────────────────────────────────────────────────────────
        const zernioPlatforms = [
          ...(wantFacebook && selectedZernioFbAccount ? [{ platform: 'facebook', accountId: selectedZernioFbAccount }] : []),
          ...(wantTwitter  && selectedZernioXAccount  ? [{ platform: 'twitter',  accountId: selectedZernioXAccount  }] : []),
        ];
        if (zernioPlatforms.length > 0) {
          // Route always returns 200 — auto-retry already happened inside zernioService
          const zRes    = await zernioApi.post({ content: postContent, title: form.title, platforms: zernioPlatforms, mediaItems: mediaAssets.map(a => ({ type: a.type, url: a.url })), publishNow: true }).catch(err => ({ success: false, error: err.message, attempts: 1 }));
          const payload = zRes?.data ?? zRes;
          const post    = payload?.post ?? payload;
          const isOk    = payload?.success !== false;
          const fbPlat  = post?.platforms?.find(p => p.platform === 'facebook');
          const xPlat   = post?.platforms?.find(p => p.platform === 'twitter');

          if (wantFacebook && selectedZernioFbAccount) {
            social.facebook = { attempted: true, success: isOk, error: isOk ? null : (payload?.error || 'Zernio post failed'), attempts: payload?.attempts ?? 1, postId: isOk ? post?._id : null, url: fbPlat?.postUrl || null };
          }
          if (wantTwitter && selectedZernioXAccount) {
            social.twitter  = { attempted: true, success: isOk, error: isOk ? null : (payload?.error || 'Zernio post failed'), attempts: payload?.attempts ?? 1, postId: isOk ? post?._id : null, url: xPlat?.postUrl  || null };
          }
        }
      }

      // Persist successful social IDs to the update record
      const dbPatch = {};
      if (social.facebook?.postId) { dbPatch.fbPostId = social.facebook.postId; dbPatch.fbPostUrl = social.facebook.url; }
      if (social.twitter?.postId)  { dbPatch.xPostId  = social.twitter.postId;  dbPatch.xPostUrl  = social.twitter.url;  }
      if (Object.keys(dbPatch).length) {
        await updatesApi.recordSocial(form.eventId, update.id, dbPatch).catch(() => {});
      }

      // retryPayload stores everything needed for manual retry without re-submitting the form
      const retryPayload = {
        provider:           socialProvider,
        content:            postContent,
        mediaAssets,
        bufferFbChannel:    selectedBufferFbChannel,
        bufferXChannel:     selectedBufferXChannel,
        zernioFbAccountId:  selectedZernioFbAccount,
        zernioXAccountId:   selectedZernioXAccount,
        eventId:            form.eventId,
        updateId:           update.id,
      };

      setSuccess({ updateId: update.id, eventId: form.eventId, channels: form.channels, social, retryPayload });
      setForm(f => ({ ...f, title: '', content: '', chipCounts: [], channels: ['website'] }));
      setMediaFiles([]);
    } catch (err) {
      setError('Failed to post update: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="mb-7">
          <Link to="/events"
            className="inline-flex items-center gap-1.5 text-poker-muted hover:text-white text-sm mb-4 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Events
          </Link>
          <h1 className="text-2xl font-bold text-white font-display">Posting Console</h1>
          <p className="text-poker-muted text-sm mt-1">Post updates to website and social channels simultaneously</p>
        </div>

        {/* Facebook OAuth — connected banner */}
        {fbConnected && (
          <div className="card border-[#1877F2]/40 bg-[#1877F2]/5 mb-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-5 h-5 text-[#1877F2] flex-shrink-0" />
              <p className="text-white text-sm font-semibold">
                Facebook connected!{fbPageCount > 0 && ` ${fbPageCount} page${fbPageCount !== 1 ? 's' : ''} ready to post.`}
              </p>
            </div>
          </div>
        )}

        {/* Facebook OAuth — error banner */}
        {fbError && (
          <div className="card border-poker-red/40 bg-poker-red/5 mb-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-poker-red flex-shrink-0" />
              <p className="text-red-300 text-sm">Facebook connection failed: {fbError}</p>
            </div>
          </div>
        )}

        {/* Social result banner with per-channel status + retry */}
        <SocialResultBanner
          result={success}
          retrying={retryingSocial}
          onRetry={handleRetrySocial}
          onDismiss={() => setSuccess(null)}
        />

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 bg-poker-red/20 border border-poker-red/50 rounded-lg px-4 py-3">
              <AlertCircle className="w-4 h-4 text-poker-red flex-shrink-0" />
              <p className="text-red-300 text-sm">{error}</p>
            </div>
          )}

          {/* Event + type */}
          <div className="card">
            <h2 className="text-white font-semibold mb-4">Event &amp; Update Type</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[var(--color-10)] mb-1.5">Select Event *</label>
                <select
                  value={form.eventId}
                  onChange={e => setForm(f => ({ ...f, eventId: e.target.value }))}
                  className="input"
                >
                  <option value="">— Select Event —</option>
                  {events.map(ev => (
                    <option key={ev.id} value={ev.id}>
                      [{(ev.status || 'unknown').toUpperCase()}] {ev.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--color-10)] mb-1.5">Update Type *</label>
                <select
                  value={form.type}
                  onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                  className="input"
                >
                  {UPDATE_TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="card">
            <h2 className="text-white font-semibold mb-4">Update Content</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--color-10)] mb-1.5">Headline *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Chip Counts — End of Level 14"
                  className="input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--color-10)] mb-1.5">Content *</label>
                <RichTextEditor
                  value={form.content}
                  onChange={html => setForm(f => ({ ...f, content: html }))}
                  onImageUpload={uploadImageForEditor}
                  placeholder="Write your update here…"
                />
              </div>
              {form.type === 'chip_count' && (
                <ChipCountEditor
                  rows={form.chipCounts}
                  onChange={rows => setForm(f => ({ ...f, chipCounts: rows }))}
                />
              )}
            </div>
          </div>

          {/* Media */}
          <div className="card">
            <h2 className="text-white font-semibold mb-1">Media Attachments</h2>
            <p className="text-poker-muted text-xs mb-4">Files upload to Amazon S3 and are served via CloudFront CDN</p>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              multiple
              accept="image/*,audio/*,video/*"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current.click()}
              disabled={uploading}
              className="btn-secondary w-full flex items-center justify-center gap-2 py-3"
            >
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading…' : 'Upload Photos / Audio / Video'}
            </button>
            {mediaFiles.length > 0 && (
              <div className="mt-4 space-y-2">
                {mediaFiles.map((f, i) => (
                  <div key={i} className="flex items-center gap-3 bg-poker-surface rounded-lg px-3 py-2">
                    {f.mediaType === 'image' && <ImageIcon className="w-4 h-4 text-poker-blue flex-shrink-0" />}
                    {f.mediaType === 'audio' && <Volume2 className="w-4 h-4 text-poker-teal flex-shrink-0" />}
                    {f.mediaType === 'video' && <Video className="w-4 h-4 text-poker-amber flex-shrink-0" />}
                    <span className="text-[var(--color-10)] text-sm flex-1 truncate">{f.name}</span>
                    <span className="text-poker-muted text-xs">{f.mediaType}</span>
                    <button type="button" onClick={() => removeMedia(i)}
                      className="text-poker-muted hover:text-poker-red transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Channels */}
          <div className="card">
            <div className="flex items-start justify-between mb-1 gap-4">
              <h2 className="text-white font-semibold">Publish Channels</h2>

              {/* Social provider toggle — only shown when social channels may be used */}
              <div className="flex items-center gap-1 bg-poker-surface rounded-lg p-1 border border-poker-border">
                <button
                  type="button"
                  onClick={() => handleProviderSwitch('zernio')}
                  disabled={!!ENV_PROVIDER}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    socialProvider === 'zernio'
                      ? 'bg-poker-gold text-poker-dark'
                      : 'text-poker-muted hover:text-white'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                  title={ENV_PROVIDER ? `Provider locked to "${ENV_PROVIDER}" by VITE_SOCIAL_PROVIDER` : 'Switch to Zernio'}
                >
                  Zernio
                </button>
                <button
                  type="button"
                  onClick={() => handleProviderSwitch('buffer')}
                  disabled={!!ENV_PROVIDER}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    socialProvider === 'buffer'
                      ? 'bg-poker-gold text-poker-dark'
                      : 'text-poker-muted hover:text-white'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                  title={ENV_PROVIDER ? `Provider locked to "${ENV_PROVIDER}" by VITE_SOCIAL_PROVIDER` : 'Switch to Buffer'}
                >
                  Buffer
                </button>
              </div>
            </div>
            <p className="text-poker-muted text-xs mb-4">
              Select where this update gets posted. Social posts include a link back to the website.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {CHANNELS.map(({ id, label, Icon, activeClass }) => {
                const active = form.channels.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleChannel(id)}
                    className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all ${
                      active
                        ? activeClass
                        : 'border-poker-border bg-poker-surface text-poker-muted opacity-60'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <div className="text-left">
                      <p className={`text-sm font-semibold ${active ? 'text-white' : 'text-poker-muted'}`}>{label}</p>
                      <p className="text-xs opacity-70">{active ? 'Selected' : 'Click to add'}</p>
                    </div>
                    {active && <CheckCircle className="w-4 h-4 ml-auto" />}
                  </button>
                );
              })}
            </div>

            {/* Social account / channel selectors — shown when a social channel is active */}
            {form.channels.includes('facebook') && socialProvider === 'zernio' && (
              <ZernioAccountSelector
                platform="facebook"
                label="Facebook"
                color="#1877F2"
                Icon={FbIcon}
                selectedAccountId={selectedZernioFbAccount}
                onChange={setSelectedZernioFbAccount}
              />
            )}
            {form.channels.includes('twitter') && socialProvider === 'zernio' && (
              <ZernioAccountSelector
                platform="twitter"
                label="X / Twitter"
                color="#1D9BF0"
                Icon={XIcon}
                selectedAccountId={selectedZernioXAccount}
                onChange={setSelectedZernioXAccount}
              />
            )}
            {form.channels.includes('facebook') && socialProvider === 'buffer' && (
              <BufferChannelSelector
                platform="facebook"
                label="Facebook"
                color="#1877F2"
                selectedChannel={selectedBufferFbChannel}
                onChange={setSelectedBufferFbChannel}
              />
            )}
            {form.channels.includes('twitter') && socialProvider === 'buffer' && (
              <BufferChannelSelector
                platform="twitter"
                label="X / Twitter"
                color="#1D9BF0"
                selectedChannel={selectedBufferXChannel}
                onChange={setSelectedBufferXChannel}
              />
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting || uploading}
            className="btn-primary w-full py-3.5 text-base flex items-center justify-center gap-2"
          >
            <Send className="w-5 h-5" />
            {submitting
              ? 'Posting…'
              : `Post to ${form.channels.length} channel${form.channels.length !== 1 ? 's' : ''}`}
          </button>
        </form>
      </div>
    </Layout>
  );
}
