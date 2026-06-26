import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Calendar, MapPin, Users, Trophy, DollarSign,
  Clock, Layers, Radio, Plus, RefreshCw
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

  const statusBadge = {
    live:     <span className="badge-live">LIVE</span>,
    upcoming: <span className="badge-upcoming">UPCOMING</span>,
    past:     <span className="badge-past">PAST</span>,
  }[event.status];

  const venue = event.venue || {};

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Breadcrumb */}
        <Link to="/events"
          className="inline-flex items-center gap-1.5 text-sm mb-6 transition-colors hover:text-white"
          style={{ color: 'var(--color-5)' }}>
          <ArrowLeft className="w-4 h-4" /> All Events
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT: Live feed */}
          <div className="lg:col-span-2 order-2 lg:order-1">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Radio className={`w-5 h-5 ${event.status === 'live' ? 'animate-pulse' : ''}`}
                  style={{ color: event.status === 'live' ? 'var(--color-15)' : 'var(--color-2)' }} />
                <h2 className="font-bold text-lg" style={{ color: 'var(--color-20)' }}>Live Updates</h2>
                <span className="text-sm" style={{ color: 'var(--color-2)' }}>
                  ({filteredUpdates.length})
                </span>
              </div>
              {isStaff && (
                <Link to={`/console?event=${id}`}
                  className="btn-primary text-sm py-1.5 px-3 flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Post Update
                </Link>
              )}
            </div>

            {/* Type filters */}
            <div className="flex items-center gap-2 mb-5 overflow-x-auto pb-1">
              {UPDATE_TYPE_FILTERS.map(f => (
                <button
                  key={f.key}
                  onClick={() => setFilterType(f.key)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all border"
                  style={filterType === f.key
                    ? { backgroundColor: 'var(--color-18)', color: 'var(--color-1)', borderColor: 'var(--color-18)' }
                    : { backgroundColor: 'var(--color-9)', borderColor: 'var(--color-border)', color: 'var(--color-5)' }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Updates feed */}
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

          {/* RIGHT: Sidebar */}
          <div className="order-1 lg:order-2 space-y-5">
            {/* Event header card */}
            <div className="card">
              <div className="flex items-center gap-2 mb-3">
                {statusBadge}
                {event.featured && (
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full border"
                    style={{
                      backgroundColor: 'rgba(240,160,20,0.1)',
                      color: 'var(--color-18)',
                      borderColor: 'rgba(240,160,20,0.3)',
                    }}>
                    FEATURED
                  </span>
                )}
              </div>
              <h1 className="font-bold text-xl leading-snug mb-4 font-display"
                style={{ color: 'var(--color-20)' }}>
                {event.title}
              </h1>
              <div className="space-y-3">
                {(venue.name || event.venue_name) && (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: 'var(--color-2)' }} />
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--color-20)' }}>
                        {venue.name || event.venue_name}
                      </p>
                      {venue.address && <p className="text-xs" style={{ color: 'var(--color-5)' }}>{venue.address}</p>}
                      {venue.room && <p className="text-xs" style={{ color: 'var(--color-2)' }}>{venue.room}</p>}
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--color-2)' }} />
                  <span className="text-sm" style={{ color: 'var(--color-10)' }}>
                    {formatDate(event.startDate || event.start_date)}
                    {(event.endDate || event.end_date) && ` — ${formatDate(event.endDate || event.end_date)}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Buy-in & Prizes */}
            <div className="card">
              <h3 className="font-semibold mb-4 flex items-center gap-2" style={{ color: 'var(--color-20)' }}>
                <DollarSign className="w-4 h-4" style={{ color: 'var(--color-18)' }} />
                Buy-In &amp; Prizes
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs mb-0.5" style={{ color: 'var(--color-2)' }}>Buy-In</p>
                  <p className="font-bold text-lg" style={{ color: 'var(--color-20)' }}>
                    {formatMoney(event.buyIn || event.buy_in)}
                  </p>
                </div>
                <div>
                  <p className="text-xs mb-0.5" style={{ color: 'var(--color-2)' }}>Guarantee</p>
                  <p className="font-bold text-lg" style={{ color: 'var(--color-18)' }}>
                    {formatMoney(event.guarantee)}
                  </p>
                </div>
                {event.totalEntries && (
                  <div>
                    <p className="text-xs mb-0.5" style={{ color: 'var(--color-2)' }}>Entries</p>
                    <p className="font-semibold" style={{ color: 'var(--color-20)' }}>
                      {event.totalEntries.toLocaleString()}
                    </p>
                  </div>
                )}
                {event.prizePool && (
                  <div>
                    <p className="text-xs mb-0.5" style={{ color: 'var(--color-2)' }}>Prize Pool</p>
                    <p className="font-semibold" style={{ color: 'var(--color-3)' }}>
                      {formatMoney(event.prizePool)}
                    </p>
                  </div>
                )}
                {event.playersRemaining > 0 && (
                  <div>
                    <p className="text-xs mb-0.5" style={{ color: 'var(--color-2)' }}>Players Left</p>
                    <p className="font-bold text-lg" style={{ color: 'var(--color-15)' }}>
                      {event.playersRemaining}
                    </p>
                  </div>
                )}
              </div>
              {event.winner && (
                <div className="mt-4 pt-4 flex items-center gap-2 border-t"
                  style={{ borderColor: 'var(--color-border)' }}>
                  <Trophy className="w-5 h-5" style={{ color: 'var(--color-18)' }} />
                  <div>
                    <p className="text-xs" style={{ color: 'var(--color-2)' }}>Winner</p>
                    <p className="font-semibold" style={{ color: 'var(--color-18)' }}>{event.winner}</p>
                    {event.winnerPrize && (
                      <p className="text-sm" style={{ color: 'var(--color-3)' }}>
                        {formatMoney(event.winnerPrize)}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Structure */}
            {event.structure && (
              <div className="card">
                <h3 className="font-semibold mb-4 flex items-center gap-2" style={{ color: 'var(--color-20)' }}>
                  <Layers className="w-4 h-4" style={{ color: 'var(--color-18)' }} /> Structure
                </h3>
                <div className="space-y-2.5">
                  {[
                    { label: 'Starting Stack', val: formatChips(event.structure.startingStack) },
                    { label: 'Blind Levels',   val: event.structure.blindLevels },
                    { label: 'Late Reg',       val: event.structure.lateReg },
                  ].map(({ label, val }) => val ? (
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
              <div className="card">
                <h3 className="font-semibold mb-4 flex items-center gap-2" style={{ color: 'var(--color-20)' }}>
                  <Clock className="w-4 h-4" style={{ color: 'var(--color-18)' }} /> Schedule
                </h3>
                <div className="space-y-2">
                  {event.schedule.map((s, i) => (
                    <div key={i} className="flex justify-between text-sm py-2 border-b last:border-0"
                      style={{ borderColor: 'var(--color-border)' }}>
                      <span className="font-medium" style={{ color: 'var(--color-10)' }}>{s.label}</span>
                      <span style={{ color: 'var(--color-5)' }}>{formatDateTime(s.datetime)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
