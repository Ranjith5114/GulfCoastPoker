import { useState, useRef, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Send, Upload, X, Globe, ImageIcon, Volume2,
  Video, AlertCircle, CheckCircle, Plus, Minus, ArrowLeft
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
  const [mediaFiles, setMediaFiles] = useState([]);
  const [uploading,  setUploading]  = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success,    setSuccess]    = useState(null);
  const [error,      setError]      = useState('');
  const fileInputRef = useRef();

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

      let fbResult = null;
      let fbError  = null;
      let xResult  = null;
      let xError   = null;

      const postContent = buildFacebookMessage(event) + `\n\n${deepLink}`;
      const mediaAssets = mediaFiles
        .filter(f => f.cdnUrl)
        .map(f => ({ url: f.cdnUrl, type: f.mediaType === 'audio' ? 'video' : f.mediaType }));

      const wantFacebook = form.channels.includes('facebook');
      const wantTwitter  = form.channels.includes('twitter');

      if (socialProvider === 'buffer') {
        // ── Buffer provider ─────────────────────────────────────────────────
        const bufferChannels = [
          ...(wantFacebook && selectedBufferFbChannel ? [selectedBufferFbChannel] : []),
          ...(wantTwitter  && selectedBufferXChannel  ? [selectedBufferXChannel]  : []),
        ];

        if (bufferChannels.length > 0) {
          try {
            const bRes     = await bufferApi.post({ channels: bufferChannels, text: postContent, assets: mediaAssets, publishNow: true });
            const results  = bRes?.data?.results ?? bRes?.results ?? [];

            const fbEntry  = results.find(r => r.channelId === selectedBufferFbChannel?.id);
            const xEntry   = results.find(r => r.channelId === selectedBufferXChannel?.id);

            if (wantFacebook && fbEntry) {
              fbEntry.success
                ? (fbResult = { id: fbEntry.postId, url: null })
                : (fbError  = fbEntry.error || 'Buffer Facebook post failed');
            }
            if (wantTwitter && xEntry) {
              xEntry.success
                ? (xResult  = { id: xEntry.postId, url: null })
                : (xError   = xEntry.error || 'Buffer X post failed');
            }
          } catch (err) {
            const msg = err.message || 'Buffer post failed';
            if (wantFacebook) fbError = msg;
            if (wantTwitter)  xError  = msg;
          }
        }
      } else {
        // ── Zernio provider ─────────────────────────────────────────────────
        const zernioPlatforms = [
          ...(wantFacebook && selectedZernioFbAccount ? [{ platform: 'facebook', accountId: selectedZernioFbAccount }] : []),
          ...(wantTwitter  && selectedZernioXAccount  ? [{ platform: 'twitter',  accountId: selectedZernioXAccount  }] : []),
        ];

        if (zernioPlatforms.length > 0) {
          try {
            const zRes = await zernioApi.post({
              content:    postContent,
              title:      form.title,
              platforms:  zernioPlatforms,
              mediaItems: mediaAssets.map(a => ({ type: a.type, url: a.url })),
              publishNow: true,
            });
            const post   = zRes?.data?.post ?? zRes?.post ?? zRes;
            const fbPlat = post?.platforms?.find(p => p.platform === 'facebook');
            const xPlat  = post?.platforms?.find(p => p.platform === 'twitter');

            if (wantFacebook && zernioPlatforms.some(p => p.platform === 'facebook')) {
              fbResult = { id: post?._id, url: fbPlat?.postUrl || null };
            }
            if (wantTwitter && zernioPlatforms.some(p => p.platform === 'twitter')) {
              xResult  = { id: post?._id, url: xPlat?.postUrl || null };
            }
          } catch (err) {
            const msg = err.message || 'Zernio post failed';
            if (wantFacebook) fbError = msg;
            if (wantTwitter)  xError  = msg;
          }
        }
      }

      // Write social results back to the update record in the DB
      const socialPayload = {};
      if (fbResult?.id)  { socialPayload.fbPostId  = fbResult.id;  socialPayload.fbPostUrl = fbResult.url; }
      if (xResult?.id)   { socialPayload.xPostId   = xResult.id;   socialPayload.xPostUrl  = xResult.url; }
      if (Object.keys(socialPayload).length) {
        await updatesApi.recordSocial(form.eventId, update.id, socialPayload).catch(() => {});
      }

      setSuccess({
        updateId: update.id,
        eventId:  form.eventId,
        channels: form.channels,
        fbResult, fbError,
        xResult,  xError,
      });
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

        {/* Success banner */}
        {success && (
          <div className="card border-poker-teal/40 bg-poker-teal/5 mb-6">
            <div className="flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-poker-teal flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-poker-teal font-semibold">Update posted successfully!</p>

                {/* Channel chips */}
                <div className="flex flex-wrap gap-2 mt-2">
                  {success.channels
                    .filter(ch =>
                      (ch !== 'facebook' || !success.fbError) &&
                      (ch !== 'twitter'  || !success.xError)
                    )
                    .map(ch => (
                      <span key={ch}
                        className="text-xs bg-poker-teal/10 text-poker-teal px-2 py-0.5 rounded capitalize">
                        ✓ {ch === 'twitter' ? 'X / Twitter' : ch}
                      </span>
                    ))}
                  {success.fbError && (
                    <span className="text-xs bg-poker-red/10 text-poker-red px-2 py-0.5 rounded">
                      ✗ Facebook — {success.fbError}
                    </span>
                  )}
                  {success.xError && (
                    <span className="text-xs bg-poker-red/10 text-poker-red px-2 py-0.5 rounded">
                      ✗ X / Twitter — {success.xError}
                    </span>
                  )}
                </div>

                {/* Social post links */}
                <div className="flex flex-wrap gap-3 mt-2">
                  {success.fbResult?.url && (
                    <a
                      href={success.fbResult.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#1877F2] text-xs underline hover:opacity-80"
                    >
                      <FbIcon className="w-3 h-3" /> View on Facebook →
                    </a>
                  )}
                  {success.xResult?.url && (
                    <a
                      href={success.xResult.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-poker-teal text-xs underline hover:opacity-80"
                    >
                      <XIcon className="w-3 h-3" /> View on X →
                    </a>
                  )}
                </div>

                <Link to={`/events/${success.eventId}#${success.updateId}`}
                  className="text-poker-teal/80 text-xs underline mt-2 inline-block hover:text-poker-teal">
                  View update →
                </Link>
              </div>
              <button onClick={() => setSuccess(null)} className="text-poker-muted hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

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
