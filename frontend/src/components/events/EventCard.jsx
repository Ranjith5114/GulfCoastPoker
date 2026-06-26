import { Link } from 'react-router-dom';
import { Calendar, MapPin, Users, Trophy, ChevronRight } from 'lucide-react';
import { formatDate, formatMoney } from '../../utils/formatters';

const STATUS_LABELS = {
  live:     { text: 'LIVE',     cls: 'badge-live' },
  upcoming: { text: 'UPCOMING', cls: 'badge-upcoming' },
  past:     { text: 'PAST',     cls: 'badge-past' },
};

export default function EventCard({ event }) {
  const status = STATUS_LABELS[event.status] || STATUS_LABELS.past;

  return (
    <Link to={`/events/${event.id}`} className="block group">
      <div className="card-hover">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className={status.cls}>{status.text}</span>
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
            <h3 className="font-bold text-lg leading-snug transition-colors group-hover:text-[var(--color-18)]"
              style={{ color: 'var(--color-20)' }}>
              {event.title}
            </h3>
          </div>
          <ChevronRight className="w-5 h-5 flex-shrink-0 mt-1 transition-colors group-hover:text-[var(--color-18)]"
            style={{ color: 'var(--color-2)' }} />
        </div>

        {/* Details */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--color-5)' }}>
            <Calendar className="w-4 h-4 flex-shrink-0" />
            <span>{formatDate(event.startDate || event.start_date)}</span>
          </div>
          <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--color-5)' }}>
            <MapPin className="w-4 h-4 flex-shrink-0" />
            <span className="truncate">{event.venue?.name || event.venue_name || '—'}</span>
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-4 pt-4 border-t"
          style={{ borderColor: 'var(--color-border)' }}>
          <div>
            <p className="text-xs" style={{ color: 'var(--color-2)' }}>Buy-In</p>
            <p className="font-semibold" style={{ color: 'var(--color-20)' }}>
              {formatMoney(event.buyIn || event.buy_in)}
            </p>
          </div>
          <div>
            <p className="text-xs" style={{ color: 'var(--color-2)' }}>Guarantee</p>
            <p className="font-semibold" style={{ color: 'var(--color-18)' }}>
              {formatMoney(event.guarantee)}
            </p>
          </div>
          {event.totalEntries && (
            <div className="ml-auto flex items-center gap-1.5">
              <Users className="w-4 h-4" style={{ color: 'var(--color-2)' }} />
              <span className="font-semibold" style={{ color: 'var(--color-20)' }}>{event.totalEntries}</span>
              <span className="text-sm" style={{ color: 'var(--color-2)' }}>entries</span>
            </div>
          )}
          {event.status === 'live' && event.playersRemaining && (
            <div className="ml-auto flex items-center gap-1.5">
              <Users className="w-4 h-4" style={{ color: 'var(--color-15)' }} />
              <span className="font-semibold" style={{ color: 'var(--color-15)' }}>{event.playersRemaining}</span>
              <span className="text-sm" style={{ color: 'var(--color-2)' }}>remaining</span>
            </div>
          )}
          {event.status === 'past' && event.winner && (
            <div className="ml-auto flex items-center gap-1.5">
              <Trophy className="w-4 h-4" style={{ color: 'var(--color-18)' }} />
              <span className="text-sm font-medium truncate max-w-32" style={{ color: 'var(--color-18)' }}>
                {event.winner}
              </span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
