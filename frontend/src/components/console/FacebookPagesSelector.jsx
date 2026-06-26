import { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle, ExternalLink, RefreshCw, Unlink } from 'lucide-react';
import { facebookApi } from '../../services/api';

const FbIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  </svg>
);

/**
 * Shows the user's connected Facebook pages.
 * - If not connected → "Connect Facebook" button (fetches OAuth URL via JWT, then redirects)
 * - If connected     → dropdown to choose which page to post to
 *
 * Props:
 *   selectedPageId  string | null
 *   onChange        (pageId: string | null) => void
 *   fbConnectedFlag bool — true when returning from the OAuth callback
 */
export default function FacebookPagesSelector({ selectedPageId, onChange, fbConnectedFlag }) {
  const [status,        setStatus]        = useState(null);
  const [loading,       setLoading]       = useState(true);
  const [connecting,    setConnecting]    = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error,         setError]         = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res    = await facebookApi.getStatus();
      const status = res.data ?? res;
      setStatus(status);
      if (!selectedPageId && status.pages?.length) {
        onChange(status.pages[0].page_id);
      }
    } catch {
      setStatus({ connected: false, pages: [] });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (fbConnectedFlag) load();
  }, [fbConnectedFlag]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch the OAuth URL via apiFetch (sends JWT), then redirect the browser.
  // This avoids the "Missing Authorization header" error that a plain <a href> causes.
  const handleConnect = async () => {
    setConnecting(true);
    setError('');
    try {
      const res = await facebookApi.getConnectUrl();
      const url = res?.data?.url ?? res?.url;
      if (!url) throw new Error('Could not get Facebook authorization URL');
      window.location.href = url;
    } catch (err) {
      setError(err.message);
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Disconnect your Facebook account? You will need to reconnect to post again.')) return;
    setDisconnecting(true);
    try {
      await facebookApi.disconnect();
      onChange(null);
      setStatus({ connected: false, pages: [] });
    } catch (err) {
      setError(err.message);
    } finally {
      setDisconnecting(false);
    }
  };

  if (loading) {
    return (
      <div className="mt-3 flex items-center gap-2 text-poker-muted text-xs">
        <RefreshCw className="w-3 h-3 animate-spin" /> Checking Facebook connection…
      </div>
    );
  }

  // ── Not connected ─────────────────────────────────────────────────────────
  if (!status?.connected) {
    return (
      <div className="mt-3 rounded-xl border-2 border-dashed border-[#1877F2]/40 bg-[#1877F2]/5 p-4">
        <p className="text-sm text-white font-medium mb-1">Facebook not connected</p>
        <p className="text-xs text-poker-muted mb-3">
          Connect your Facebook account to choose which page to post to.
        </p>
        <button
          type="button"
          onClick={handleConnect}
          disabled={connecting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1877F2] text-white text-sm font-semibold hover:bg-[#1666d8] transition-colors disabled:opacity-60"
        >
          <FbIcon className="w-4 h-4" />
          {connecting ? 'Redirecting…' : 'Connect Facebook Account'}
        </button>
        {error && (
          <p className="text-poker-red text-xs mt-2 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" /> {error}
          </p>
        )}
      </div>
    );
  }

  // ── Token expired ─────────────────────────────────────────────────────────
  if (status.tokenExpired) {
    return (
      <div className="mt-3 rounded-xl border border-poker-amber/40 bg-poker-amber/5 p-3">
        <p className="text-poker-amber text-xs font-medium mb-2">
          Facebook access token expired — please reconnect.
        </p>
        <button
          type="button"
          onClick={handleConnect}
          disabled={connecting}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1877F2] text-white text-xs font-semibold hover:bg-[#1666d8] transition-colors disabled:opacity-60"
        >
          <FbIcon className="w-3 h-3" />
          {connecting ? 'Redirecting…' : 'Reconnect Facebook'}
        </button>
        {error && (
          <p className="text-poker-red text-xs mt-2 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" /> {error}
          </p>
        )}
      </div>
    );
  }

  const pages = status.pages || [];

  // ── Connected — show page selector ───────────────────────────────────────
  return (
    <div className="mt-3 space-y-2">
      {pages.length === 0 ? (
        <div className="rounded-lg border border-poker-amber/30 bg-poker-amber/5 px-3 py-2">
          <p className="text-poker-amber text-xs">
            Connected but no pages found. Make sure you granted "Manage Pages" permission.
          </p>
          <button
            type="button"
            onClick={handleConnect}
            disabled={connecting}
            className="text-[#1877F2] text-xs underline mt-1 inline-block disabled:opacity-60"
          >
            {connecting ? 'Redirecting…' : 'Reconnect with page permissions →'}
          </button>
        </div>
      ) : (
        <>
          <label className="block text-xs font-medium text-[var(--color-10)]">
            Post to page
          </label>
          <div className="flex items-center gap-2">
            <select
              value={selectedPageId || ''}
              onChange={e => onChange(e.target.value || null)}
              className="input text-sm flex-1"
            >
              <option value="">— Select a page —</option>
              {pages.map(p => (
                <option key={p.page_id} value={p.page_id}>
                  {p.page_name}{p.page_category ? ` · ${p.page_category}` : ''}
                </option>
              ))}
            </select>
            {selectedPageId && (
              <a
                href={`https://facebook.com/${selectedPageId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-poker-muted hover:text-white transition-colors"
                title="View page on Facebook"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        </>
      )}

      {/* Connected footer */}
      <div className="flex items-center justify-between pt-1">
        <span className="flex items-center gap-1 text-[10px] text-poker-muted">
          <CheckCircle className="w-3 h-3 text-[#1877F2]" />
          Facebook connected · {pages.length} page{pages.length !== 1 ? 's' : ''}
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleConnect}
            disabled={connecting}
            className="text-[10px] text-[#1877F2] hover:underline disabled:opacity-60"
          >
            {connecting ? 'Redirecting…' : 'Refresh pages'}
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={disconnecting}
            className="flex items-center gap-1 text-[10px] text-poker-muted hover:text-poker-red transition-colors"
          >
            <Unlink className="w-3 h-3" />
            {disconnecting ? 'Disconnecting…' : 'Disconnect'}
          </button>
        </div>
      </div>

      {error && (
        <p className="text-poker-red text-xs flex items-center gap-1">
          <AlertCircle className="w-3 h-3" /> {error}
        </p>
      )}
    </div>
  );
}
