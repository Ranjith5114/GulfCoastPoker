import { useState, useEffect } from 'react';
import { AlertCircle, RefreshCw, ExternalLink } from 'lucide-react';
import { zernioApi } from '../../services/api';

/**
 * Fetches connected accounts for a given platform from the Zernio workspace
 * and lets the user pick which account to post to.
 *
 * Props:
 *   platform   'facebook' | 'twitter'
 *   label      Display label shown above the selector
 *   color      Tailwind colour token used for the border / accent (e.g. '#1877F2')
 *   Icon       SVG component rendered next to the label
 *   selectedAccountId  string | null
 *   onChange   (accountId: string | null) => void
 */
export default function ZernioAccountSelector({ platform, label, color, Icon, selectedAccountId, onChange }) {
  const [configured, setConfigured] = useState(true);
  const [accounts,   setAccounts]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await zernioApi.getAccounts(platform);
      const data = res?.data ?? res;
      setConfigured(data.configured !== false);
      const list = data.accounts || [];
      setAccounts(list);
      // Auto-select first account if nothing selected yet
      if (!selectedAccountId && list.length > 0) {
        onChange(list[0]._id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load accounts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [platform]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <div className="mt-3 flex items-center gap-2 text-poker-muted text-xs">
        <RefreshCw className="w-3 h-3 animate-spin" />
        Loading {label} accounts from Zernio…
      </div>
    );
  }

  // ── Zernio not configured ────────────────────────────────────────────────
  if (!configured) {
    return (
      <div className="mt-3 rounded-xl border-2 border-dashed border-poker-amber/40 bg-poker-amber/5 p-4">
        <p className="text-poker-amber text-sm font-medium mb-1">Zernio not configured</p>
        <p className="text-poker-muted text-xs">
          Set the <code className="bg-poker-surface px-1 rounded">ZERNIO_API_KEY</code> environment
          variable on the backend to enable cross-posting via Zernio.
        </p>
      </div>
    );
  }

  // ── No accounts found for this platform ─────────────────────────────────
  if (accounts.length === 0) {
    return (
      <div className="mt-3 rounded-xl border border-poker-amber/30 bg-poker-amber/5 px-3 py-3">
        <p className="text-poker-amber text-xs font-medium">
          No {label} accounts found in your Zernio workspace.
        </p>
        <p className="text-poker-muted text-xs mt-1">
          Connect a {label} account in the{' '}
          <a
            href="https://app.zernio.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:opacity-80"
            style={{ color }}
          >
            Zernio dashboard →
          </a>
        </p>
      </div>
    );
  }

  const selected = accounts.find(a => a._id === selectedAccountId);

  // ── Account selector ─────────────────────────────────────────────────────
  return (
    <div className="mt-3 space-y-2">
      <label className="block text-xs font-medium text-[var(--color-10)]">
        Post to {label} account
      </label>
      <div className="flex items-center gap-2">
        <select
          value={selectedAccountId || ''}
          onChange={e => onChange(e.target.value || null)}
          className="input text-sm flex-1"
        >
          <option value="">— Select account —</option>
          {accounts.map(a => (
            <option key={a._id} value={a._id}>
              {a.displayName || a.username}
              {a.username && a.displayName && a.username !== a.displayName
                ? ` (${a.username})`
                : ''}
            </option>
          ))}
        </select>
        {selected?.profileUrl && (
          <a
            href={selected.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-poker-muted hover:text-white transition-colors"
            title={`View on ${label}`}
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}
        <button
          type="button"
          onClick={load}
          className="text-poker-muted hover:text-white transition-colors"
          title="Refresh accounts"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <p className="text-[10px] text-poker-muted">
        {accounts.length} account{accounts.length !== 1 ? 's' : ''} connected via Zernio
      </p>

      {error && (
        <p className="text-poker-red text-xs flex items-center gap-1">
          <AlertCircle className="w-3 h-3" /> {error}
        </p>
      )}
    </div>
  );
}
