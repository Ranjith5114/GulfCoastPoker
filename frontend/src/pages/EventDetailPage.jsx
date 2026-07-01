import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Calendar, MapPin, DollarSign, Trophy, Clock,
  Layers, Radio, Plus, RefreshCw, ChevronRight, Users,
  BarChart2, ListOrdered
} from 'lucide-react';
import { useState, useEffect } from 'react';
import Layout from '../components/layout/Layout';
import UpdateCard from '../components/updates/UpdateCard';
import { useEvents } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatDateTime, formatMoney, formatChips } from '../utils/formatters';

const UPDATE_TYPE_FILTERS = [
  { key: 'all',        label: 'All' },
  { key: 'chip_count', label: 'Chip Counts' },
  { key: 'live_note',  label: 'Live Notes' },
  { key: 'bustout',    label: 'Bust Outs' },
  { key: 'result',     label: 'Results' },
  { key: 'schedule',   label: 'Schedule' },
];

// Teal check icon matching the reference site
function TealCheck() {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 22, height: 22, borderRadius: '50%',
      backgroundColor: 'rgba(140,240,220,0.15)',
      border: '1.5px solid var(--color-3)',
      flexShrink: 0,
    }}>
      <svg width="11" height="9" viewBox="0 0 11 9" fill="none">
        <path d="M1 4.5L4 7.5L10 1" stroke="#8CF0DC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </span>
  );
}

// Hero fallback background when no image
function HeroPlaceholder() {
  return (
    <div style={{
      width: '100%', height: '100%', minHeight: 480,
      background: 'linear-gradient(135deg, #061623 0%, #0C2030 50%, #061623 100%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <span style={{ fontSize: 120, opacity: 0.08, userSelect: 'none', color: '#F0A014' }}>♠</span>
    </div>
  );
}

export default function EventDetailPage() {
  const { id } = useParams();
  const { getEvent, getUpdates, fetchUpdates } = useEvents();
  const { isStaff } = useAuth();
  const [filterType, setFilterType] = useState('all');

  useEffect(() => { fetchUpdates(id); }, [id]);

  const event   = getEvent(id);
  const updates = getUpdates(id);

  if (!event) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 py-16 text-center">
          <p className="text-lg" style={{ color: 'var(--color-5)' }}>Event not found.</p>
          <Link to="/events" className="text-sm mt-2 inline-block hover:underline"
            style={{ color: 'var(--color-18)' }}>← Back to events</Link>
        </div>
      </Layout>
    );
  }

  const filteredUpdates = filterType === 'all'
    ? updates
    : updates.filter(u => u.type === filterType);

  const venue = event.venue || {};
  const venueName = venue.name || event.venue_name || '';
  const venueCity = venue.address || '';

  const startDate = event.startDate || event.start_date;
  const endDate   = event.endDate   || event.end_date;
  const dateRange = startDate
    ? endDate
      ? `${formatDate(startDate, { month: 'long', day: 'numeric' })} – ${formatDate(endDate, { month: 'long', day: 'numeric', year: 'numeric' })}`
      : formatDate(startDate, { month: 'long', day: 'numeric', year: 'numeric' })
    : '';

  const statusBadge = {
    live:     <span className="badge-live">LIVE</span>,
    upcoming: <span className="badge-upcoming">UPCOMING</span>,
    past:     <span className="badge-past">PAST</span>,
  }[event.status];

  // Feature bullets — use event.features[] if available, else build from prize data
  const features = event.features?.length
    ? event.features
    : [
        event.guarantee && `${formatMoney(event.guarantee)} Guaranteed Prize Pool`,
        event.structure?.startingStack && `${formatChips(event.structure.startingStack)} Starting Stack`,
        event.structure?.lateReg && `Late Registration: ${event.structure.lateReg}`,
        event.structure?.blindLevels && `${event.structure.blindLevels} Blind Levels`,
      ].filter(Boolean);

  // Quick-nav card definitions
  const quickCards = [
    {
      icon: <ListOrdered className="w-5 h-5" />,
      label: 'Tournament Schedule',
      desc: 'Dates, times & formats',
      href: '#schedule',
      color: 'var(--color-18)',
    },
    {
      icon: <Radio className="w-5 h-5" />,
      label: 'Live Updates',
      desc: 'Real-time hand & news coverage',
      href: '#updates',
      color: 'var(--color-3)',
    },
    {
      icon: <BarChart2 className="w-5 h-5" />,
      label: 'Chip Counts',
      desc: 'Track stack sizes live',
      href: '#updates',
      color: 'var(--color-6)',
      onClick: () => setFilterType('chip_count'),
    },
    {
      icon: <Trophy className="w-5 h-5" />,
      label: 'Results',
      desc: 'Final standings & payouts',
      href: '#updates',
      color: 'var(--color-16)',
      onClick: () => setFilterType('result'),
    },
  ];

  return (
    <Layout noPadding>
      {/* ── Back link ────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
        <Link to="/events"
          className="inline-flex items-center gap-1.5 text-sm transition-colors hover:text-white"
          style={{ color: 'var(--color-5)' }}>
          <ArrowLeft className="w-4 h-4" /> All Events
        </Link>
      </div>

      {/* ── Hero: image left / info right ────────────────────────── */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-2 mt-4" style={{ minHeight: 520 }}>
        {/* LEFT — event photo */}
        <div className="relative overflow-hidden" style={{ minHeight: 320 }}>
          {event.thumbnailUrl ? (
            <img
              src={event.thumbnailUrl}
              alt={event.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          ) : (
            <HeroPlaceholder />
          )}
          {/* Gradient overlay on right edge to blend into info panel */}
          <div className="hidden lg:block absolute inset-y-0 right-0 w-16"
            style={{ background: 'linear-gradient(to right, transparent, var(--color-4))' }} />
        </div>

        {/* RIGHT — event info */}
        <div className="flex flex-col justify-center px-8 sm:px-12 py-12"
          style={{ backgroundColor: 'var(--color-4)' }}>

          {/* Label */}
          <p className="section-label mb-3 flex items-center gap-3">
            <span>GCP Tour Presents</span>
            <span className="ml-1">{statusBadge}</span>
          </p>

          {/* Title */}
          <h1 className="font-display font-black uppercase leading-none mb-4"
            style={{ color: 'var(--color-20)', fontSize: 'clamp(2rem, 4vw, 3.25rem)', letterSpacing: '-0.01em' }}>
            {event.title}
          </h1>

          {/* Venue */}
          {venueName && (
            <p className="font-bold uppercase tracking-wide mb-1"
              style={{ color: 'var(--color-3)', fontSize: '1.05rem', letterSpacing: '0.04em' }}>
              {venueName}{venueCity ? `, ${venueCity}` : ''}
            </p>
          )}

          {/* Date */}
          {dateRange && (
            <p className="font-bold uppercase mb-6"
              style={{ color: 'var(--color-3)', fontSize: '1rem', letterSpacing: '0.04em' }}>
              {dateRange}
            </p>
          )}

          {/* Description */}
          {event.description && (
            <p className="text-sm leading-relaxed mb-6"
              style={{ color: 'var(--color-10)', maxWidth: 540 }}>
              {event.description}
            </p>
          )}

          {/* Feature bullets */}
          {features.length > 0 && (
            <ul className="space-y-2.5 mb-8">
              {features.map((f, i) => (
                <li key={i} className="flex items-center gap-3">
                  <TealCheck />
                  <span className="text-sm" style={{ color: 'var(--color-20)' }}>{f}</span>
                </li>
              ))}
            </ul>
          )}

          {/* CTA */}
          <div className="flex flex-wrap items-center gap-3">
            <a href="#schedule"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-bold uppercase tracking-widest transition-all duration-200"
              style={{
                backgroundColor: 'var(--color-9)',
                border: '1px solid var(--color-7)',
                color: 'var(--color-20)',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--color-3)'; e.currentTarget.style.color = 'var(--color-3)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--color-7)'; e.currentTarget.style.color = 'var(--color-20)'; }}>
              Tournament Schedule
            </a>
            {isStaff && (
              <Link to={`/console?event=${id}`} className="btn-primary text-sm">
                <Plus className="w-4 h-4" /> Post Update
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ── Quick-nav cards ───────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {quickCards.map((c) => (
            <a key={c.label} href={c.href}
              onClick={c.onClick}
              className="card-hover flex items-start gap-3 p-4 no-underline group"
              style={{ textDecoration: 'none' }}>
              <span className="mt-0.5 flex-shrink-0" style={{ color: c.color }}>{c.icon}</span>
              <div>
                <p className="font-semibold text-sm group-hover:text-white transition-colors"
                  style={{ color: 'var(--color-20)' }}>{c.label}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--color-5)' }}>{c.desc}</p>
              </div>
              <ChevronRight className="w-4 h-4 ml-auto self-center flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ color: 'var(--color-5)' }} />
            </a>
          ))}
        </div>

        {/* ── Prize bar ──────────────────────────────────────────────── */}
        {(event.buyIn || event.buy_in || event.guarantee || event.prizePool || event.totalEntries) && (
          <div className="mt-4 rounded-xl px-6 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4"
            style={{ backgroundColor: 'var(--color-9)', border: '1px solid var(--color-border)' }}>
            {(event.buyIn || event.buy_in) && (
              <div>
                <p className="text-xs mb-1" style={{ color: 'var(--color-5)' }}>Buy-In</p>
                <p className="font-bold text-lg" style={{ color: 'var(--color-20)' }}>
                  {formatMoney(event.buyIn || event.buy_in)}
                </p>
              </div>
            )}
            {event.guarantee && (
              <div>
                <p className="text-xs mb-1" style={{ color: 'var(--color-5)' }}>Guarantee</p>
                <p className="font-bold text-lg" style={{ color: 'var(--color-18)' }}>
                  {formatMoney(event.guarantee)}
                </p>
              </div>
            )}
            {event.prizePool && (
              <div>
                <p className="text-xs mb-1" style={{ color: 'var(--color-5)' }}>Prize Pool</p>
                <p className="font-bold text-lg" style={{ color: 'var(--color-3)' }}>
                  {formatMoney(event.prizePool)}
                </p>
              </div>
            )}
            {event.totalEntries && (
              <div>
                <p className="text-xs mb-1" style={{ color: 'var(--color-5)' }}>Entries</p>
                <p className="font-bold text-lg" style={{ color: 'var(--color-20)' }}>
                  {event.totalEntries.toLocaleString()}
                </p>
              </div>
            )}
            {event.playersRemaining > 0 && (
              <div>
                <p className="text-xs mb-1" style={{ color: 'var(--color-5)' }}>Players Left</p>
                <p className="font-bold text-lg" style={{ color: 'var(--color-15)' }}>
                  {event.playersRemaining}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ── Winner banner (past events) ──────────────────────────── */}
        {event.winner && (
          <div className="mt-4 rounded-xl px-6 py-4 flex items-center gap-4"
            style={{
              background: 'linear-gradient(90deg, rgba(240,160,20,0.12) 0%, transparent 100%)',
              border: '1px solid rgba(240,160,20,0.25)',
            }}>
            <Trophy className="w-8 h-8 flex-shrink-0" style={{ color: 'var(--color-18)' }} />
            <div>
              <p className="text-xs mb-0.5" style={{ color: 'var(--color-5)' }}>Tournament Winner</p>
              <p className="font-bold text-lg" style={{ color: 'var(--color-18)' }}>{event.winner}</p>
            </div>
            {event.winnerPrize && (
              <p className="ml-auto font-bold text-xl" style={{ color: 'var(--color-3)' }}>
                {formatMoney(event.winnerPrize)}
              </p>
            )}
          </div>
        )}

        {/* ── Main 3-col grid: feed + sidebar ──────────────────────── */}
        <div id="updates" className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">

          {/* Live updates feed — 2/3 */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Radio className={`w-5 h-5 ${event.status === 'live' ? 'animate-pulse' : ''}`}
                  style={{ color: event.status === 'live' ? 'var(--color-15)' : 'var(--color-2)' }} />
                <h2 className="font-bold text-lg" style={{ color: 'var(--color-20)' }}>Live Updates</h2>
                <span className="text-sm" style={{ color: 'var(--color-2)' }}>({filteredUpdates.length})</span>
              </div>
            </div>

            {/* Type filter pills */}
            <div className="flex items-center gap-2 mb-5 overflow-x-auto pb-1">
              {UPDATE_TYPE_FILTERS.map(f => (
                <button key={f.key} onClick={() => setFilterType(f.key)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all border"
                  style={filterType === f.key
                    ? { backgroundColor: 'var(--color-18)', color: 'var(--color-1)', borderColor: 'var(--color-18)' }
                    : { backgroundColor: 'var(--color-9)', borderColor: 'var(--color-border)', color: 'var(--color-5)' }}>
                  {f.label}
                </button>
              ))}
            </div>

            {filteredUpdates.length === 0 ? (
              <div className="card text-center py-12">
                <RefreshCw className="w-8 h-8 mx-auto mb-3" style={{ color: 'var(--color-2)' }} />
                <p style={{ color: 'var(--color-5)' }}>No updates yet</p>
                {event.status === 'upcoming' && (
                  <p className="text-sm mt-1" style={{ color: 'var(--color-2)' }}>
                    Coverage begins when the event starts
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredUpdates.map(update => (
                  <div key={update.id} id={String(update.id)}>
                    <UpdateCard update={update} eventId={id} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar — 1/3 */}
          <div className="space-y-5">

            {/* Structure */}
            {event.structure && Object.keys(event.structure).length > 0 && (
              <div className="card">
                <h3 className="font-semibold mb-4 flex items-center gap-2" style={{ color: 'var(--color-20)' }}>
                  <Layers className="w-4 h-4" style={{ color: 'var(--color-18)' }} /> Structure
                </h3>
                <div className="space-y-2.5">
                  {[
                    { label: 'Starting Stack', val: formatChips(event.structure.startingStack) },
                    { label: 'Blind Levels',   val: event.structure.blindLevels },
                    { label: 'Late Reg',       val: event.structure.lateReg },
                  ].map(({ label, val }) => val && val !== '0' ? (
                    <div key={label} className="flex justify-between text-sm">
                      <span style={{ color: 'var(--color-5)' }}>{label}</span>
                      <span className="font-medium" style={{ color: 'var(--color-20)' }}>{val}</span>
                    </div>
                  ) : null)}
                </div>
              </div>
            )}

            {/* Schedule */}
            {event.schedule?.length > 0 && (
              <div id="schedule" className="card">
                <h3 className="font-semibold mb-4 flex items-center gap-2" style={{ color: 'var(--color-20)' }}>
                  <Clock className="w-4 h-4" style={{ color: 'var(--color-18)' }} /> Schedule
                </h3>
                <div className="space-y-0">
                  {event.schedule.map((s, i) => (
                    <div key={i} className="flex justify-between text-sm py-2.5 border-b last:border-0"
                      style={{ borderColor: 'var(--color-border)' }}>
                      <span className="font-medium pr-4" style={{ color: 'var(--color-10)' }}>{s.label}</span>
                      <span className="whitespace-nowrap" style={{ color: 'var(--color-5)' }}>
                        {formatDateTime(s.datetime)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Venue detail card */}
            {(venueName || venueCity || venue.room) && (
              <div className="card">
                <h3 className="font-semibold mb-3 flex items-center gap-2" style={{ color: 'var(--color-20)' }}>
                  <MapPin className="w-4 h-4" style={{ color: 'var(--color-18)' }} /> Venue
                </h3>
                <p className="font-medium text-sm" style={{ color: 'var(--color-3)' }}>{venueName}</p>
                {venueCity && <p className="text-xs mt-0.5" style={{ color: 'var(--color-5)' }}>{venueCity}</p>}
                {venue.room && <p className="text-xs mt-0.5" style={{ color: 'var(--color-2)' }}>{venue.room}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
