import { useState } from 'react';
import { Pencil, Trash2, Volume2, Video, X, Check, Globe, Image as ImageIcon } from 'lucide-react';

const FbIcon = () => (
  <svg viewBox="0 0 24 24" className="w-3 h-3" fill="currentColor">
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>
  </svg>
);
const XIcon = () => (
  <svg viewBox="0 0 24 24" className="w-3 h-3" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

import { timeAgo, formatDateTime, formatChips } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { useEvents } from '../../context/EventContext';

const TYPE_META = {
  chip_count: { label: 'Chip Count',     icon: '🏆', borderColor: 'rgba(240,160,20,0.3)',    textColor: 'var(--color-18)' },
  live_note:  { label: 'Live Note',       icon: '📝', borderColor: 'var(--color-border)',      textColor: 'var(--color-10)' },
  bustout:    { label: 'Bust Out',        icon: '💀', borderColor: 'rgba(144,72,36,0.3)',      textColor: 'var(--color-15)' },
  result:     { label: 'Result',          icon: '🥇', borderColor: 'rgba(140,240,220,0.22)',   textColor: 'var(--color-3)' },
  schedule:   { label: 'Schedule Update', icon: '📅', borderColor: 'rgba(60,140,180,0.25)',    textColor: 'var(--color-7)' },
};

const CHANNEL_ICONS = {
  website:  <Globe className="w-3 h-3" />,
  facebook: <FbIcon />,
  twitter:  <XIcon />,
};

function MediaItem({ item }) {
  const isImage = item.type?.startsWith('image/') || item.mediaType === 'image';
  const isAudio = item.type?.startsWith('audio')  || item.mediaType === 'audio';
  const isVideo = item.type?.startsWith('video')  || item.mediaType === 'video';
  const src = item.cdnUrl || item.url;

  if (isImage) return (
    <div className="rounded-lg overflow-hidden border" style={{ borderColor: 'var(--color-border)' }}>
      <img src={src} alt={item.name} className="w-full max-h-64 object-cover" />
    </div>
  );
  if (isAudio) return (
    <div className="flex items-center gap-2 rounded-lg p-3" style={{ backgroundColor: 'var(--color-4)' }}>
      <Volume2 className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--color-7)' }} />
      <audio controls src={src} className="flex-1 h-8" />
    </div>
  );
  if (isVideo) return (
    <div className="rounded-lg overflow-hidden border" style={{ borderColor: 'var(--color-border)' }}>
      <video controls src={src} className="w-full max-h-64" />
    </div>
  );
  return null;
}

export default function UpdateCard({ update, eventId }) {
  const { isStaff, isAdmin, user } = useAuth();
  const { editUpdate, deleteUpdate } = useEvents();
  const [editing,       setEditing]       = useState(false);
  const [editContent,   setEditContent]   = useState(update.content);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const meta    = TYPE_META[update.type] || TYPE_META.live_note;
  const canEdit = isStaff && (isAdmin || user?.id === (update.author?.id || update.author_id));
  const ts      = update.timestamp || update.created_at;

  const saveEdit = async () => {
    await editUpdate(eventId, update.id, { content: editContent });
    setEditing(false);
  };

  const doDelete = async () => {
    await deleteUpdate(eventId, update.id);
  };

  return (
    <div className="rounded-xl p-5 animate-fade-in"
      style={{
        backgroundColor: 'var(--color-9)',
        border: `1px solid var(--color-border)`,
        borderLeft: `3px solid ${meta.borderColor}`,
      }}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xl">{meta.icon}</span>
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: meta.textColor }}>
            {meta.label}
          </span>
          <span className="text-xs" style={{ color: 'var(--color-2)' }}>{timeAgo(ts)}</span>
          <span className="text-xs hidden sm:block" style={{ color: 'var(--color-5)' }}>
            {formatDateTime(ts)}
          </span>
        </div>

        {canEdit && (
          <div className="flex items-center gap-1 flex-shrink-0">
            {!editing && (
              <button onClick={() => setEditing(true)}
                className="p-1.5 rounded-lg transition-all hover:bg-[var(--color-surface)]"
                style={{ color: 'var(--color-5)' }}>
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {!confirmDelete ? (
              <button onClick={() => setConfirmDelete(true)}
                className="p-1.5 rounded-lg transition-all"
                style={{ color: 'var(--color-5)' }}
                onMouseEnter={e => { e.currentTarget.style.color = 'var(--color-15)'; e.currentTarget.style.backgroundColor = 'rgba(144,72,36,0.12)'; }}
                onMouseLeave={e => { e.currentTarget.style.color = 'var(--color-5)'; e.currentTarget.style.backgroundColor = ''; }}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="flex items-center gap-1">
                <button onClick={doDelete} className="p-1.5 rounded-lg transition-all"
                  style={{ color: 'var(--color-15)', backgroundColor: 'rgba(144,72,36,0.2)' }}>
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => setConfirmDelete(false)} className="p-1.5 rounded-lg transition-all"
                  style={{ color: 'var(--color-5)' }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--color-surface)'}
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = ''}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Title */}
      <h3 className="font-semibold text-base mb-2" style={{ color: 'var(--color-20)' }}>
        {update.title}
      </h3>

      {/* Content / Edit */}
      {editing ? (
        <div className="space-y-2">
          <textarea
            value={editContent}
            onChange={e => setEditContent(e.target.value)}
            className="input min-h-24 resize-none"
          />
          <div className="flex gap-2">
            <button onClick={saveEdit} className="btn-primary text-sm py-1.5 px-3">Save</button>
            <button onClick={() => { setEditing(false); setEditContent(update.content); }}
              className="btn-secondary text-sm py-1.5 px-3">Cancel</button>
          </div>
        </div>
      ) : (
        <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--color-10)' }}>
          {update.content}
        </p>
      )}

      {/* Chip counts */}
      {update.chipCounts?.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs uppercase border-b"
                style={{ color: 'var(--color-2)', borderColor: 'var(--color-border)' }}>
                <th className="text-left py-1.5 pr-3">#</th>
                <th className="text-left py-1.5 pr-3">Player</th>
                <th className="text-left py-1.5 pr-3">Seat</th>
                <th className="text-right py-1.5">Chips</th>
              </tr>
            </thead>
            <tbody>
              {update.chipCounts.map((row, i) => (
                <tr key={i} className="border-b last:border-0"
                  style={{ borderColor: 'rgba(60,120,168,0.15)' }}>
                  <td className="py-2 pr-3" style={{ color: 'var(--color-2)' }}>{i + 1}</td>
                  <td className="py-2 pr-3 font-medium" style={{ color: 'var(--color-20)' }}>{row.player}</td>
                  <td className="py-2 pr-3" style={{ color: 'var(--color-5)' }}>{row.seat}</td>
                  <td className="py-2 text-right font-mono font-semibold" style={{ color: 'var(--color-18)' }}>
                    {formatChips(row.chips)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Media */}
      {update.media?.length > 0 && (
        <div className="mt-4 space-y-3">
          {update.media.map((item, i) => <MediaItem key={i} item={item} />)}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-4 pt-3 border-t"
        style={{ borderColor: 'rgba(60,120,168,0.15)' }}>
        <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--color-2)' }}>
          <span>by</span>
          <span style={{ color: 'var(--color-10)' }}>
            {update.author?.name || update.author_name || 'Staff'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {update.channels?.map(ch => (
            <div key={ch} title={ch}
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs"
              style={{
                backgroundColor: 'var(--color-4)',
                color: 'var(--color-5)',
                border: '1px solid var(--color-border)',
              }}>
              {CHANNEL_ICONS[ch]}
              <span className="capitalize">{ch}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
