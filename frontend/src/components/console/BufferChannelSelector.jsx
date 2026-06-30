import { useState, useEffect } from 'react';
import { AlertCircle, RefreshCw, ExternalLink } from 'lucide-react';
import { bufferApi } from '../../services/api';

/**
 * Fetches connected channels for a given platform from the Buffer workspace
 * and lets the user pick which channel to post to.
 *
 * Props:
 *   platform          'facebook' | 'twitter'
 *   label             Display label (e.g. 'Facebook')
 *   color             Accent hex colour (e.g. '#1877F2')
 *   selectedChannel   { id: string, service: string } | null
 *   onChange          (channel: { id, service } | null) => void
 */
export default function BufferChannelSelector({ platform, label, color, selectedChannel, onChange }) {
  const selectedChannelId = selectedChannel?.id ?? null;
  const [configured, setConfigured] = useState(true);
  const [channels,   setChannels]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res  = await bufferApi.getChannels(platform);
      const data = res?.data ?? res;
      setConfigured(data.configured !== false);
      const list = data.channels || [];
      setChannels(list);
      if (!selectedChannelId && list.length > 0) {
        onChange({ id: list[0].id, service: list[0].service });
      }
    } catch (err) {
      setError(err.message || 'Failed to load Buffer channels');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [platform]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <div className="mt-3 flex items-center gap-2 text-poker-muted text-xs">
        <RefreshCw className="w-3 h-3 animate-spin" />
        Loading {label} channels from Buffer…
      </div>
    );
  }

  if (!configured) {
    return (
      <div className="mt-3 rounded-xl border-2 border-dashed border-poker-amber/40 bg-poker-amber/5 p-4">
        <p className="text-poker-amber text-sm font-medium mb-1">Buffer not configured</p>
        <p className="text-poker-muted text-xs">
          Set the <code className="bg-poker-surface px-1 rounded">BUFFER_API_KEY</code> environment
          variable on the backend to enable cross-posting via Buffer.
        </p>
      </div>
    );
  }

  if (channels.length === 0) {
    return (
      <div className="mt-3 rounded-xl border border-poker-amber/30 bg-poker-amber/5 px-3 py-3">
        <p className="text-poker-amber text-xs font-medium">
          No {label} channels found in your Buffer workspace.
        </p>
        <p className="text-poker-muted text-xs mt-1">
          Connect a {label} channel in the{' '}
          <a
            href="https://publish.buffer.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:opacity-80"
            style={{ color }}
          >
            Buffer dashboard →
          </a>
        </p>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      <label className="block text-xs font-medium text-[var(--color-10)]">
        Post to {label} channel
      </label>
      <div className="flex items-center gap-2">
        <select
          value={selectedChannelId || ''}
          onChange={e => {
            const ch = channels.find(c => c.id === e.target.value);
            onChange(ch ? { id: ch.id, service: ch.service } : null);
          }}
          className="input text-sm flex-1"
        >
          <option value="">— Select channel —</option>
          {channels.map(ch => (
            <option key={ch.id} value={ch.id}>
              {ch.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={load}
          className="text-poker-muted hover:text-white transition-colors"
          title="Refresh channels"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
        <a
          href="https://publish.buffer.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-poker-muted hover:text-white transition-colors"
          title="Open Buffer dashboard"
        >
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>

      <p className="text-[10px] text-poker-muted">
        {channels.length} channel{channels.length !== 1 ? 's' : ''} connected via Buffer
      </p>

      {error && (
        <p className="text-poker-red text-xs flex items-center gap-1">
          <AlertCircle className="w-3 h-3" /> {error}
        </p>
      )}
    </div>
  );
}
