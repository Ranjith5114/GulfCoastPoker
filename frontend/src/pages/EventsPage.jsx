import { useState, useEffect } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import Layout from '../components/layout/Layout';
import EventCard from '../components/events/EventCard';
import { useEvents } from '../context/EventContext';

const FILTERS = [
  { key: 'all',      label: 'All Events' },
  { key: 'live',     label: 'Live Now' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past',     label: 'Past' },
];

export default function EventsPage() {
  const { events, loadingEvents, refreshEvents } = useEvents();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => { refreshEvents(); }, []);

  const filtered = events.filter(e => {
    const matchStatus = filter === 'all' || e.status === filter;
    const q = search.toLowerCase();
    const matchSearch = !q
      || e.title?.toLowerCase().includes(q)
      || e.venue?.name?.toLowerCase().includes(q)
      || e.venue_name?.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const liveCount = events.filter(e => e.status === 'live').length;

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Page header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold font-display" style={{ color: 'var(--color-20)' }}>
              Tournament Events
            </h1>
            {liveCount > 0 && <span className="badge-live">{liveCount} LIVE</span>}
          </div>
          <p className="text-sm" style={{ color: 'var(--color-5)' }}>
            Follow real-time coverage of Gulf Coast Poker tournaments
          </p>
          {/* Decorative gold underline */}
          <div className="gold-rule mt-4 max-w-xs opacity-60" />
        </div>

        {/* Search + filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
              style={{ color: 'var(--color-5)' }} />
            <input
              type="text"
              placeholder="Search events or venues…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="input pl-10"
            />
          </div>
          <div className="flex items-center gap-1 rounded-lg p-1 border"
            style={{ backgroundColor: 'var(--color-9)', borderColor: 'var(--color-border)' }}>
            {FILTERS.map(f => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className="px-4 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-all"
                style={filter === f.key
                  ? { backgroundColor: 'var(--color-18)', color: 'var(--color-1)' }
                  : { color: 'var(--color-5)' }}
                onMouseEnter={e => { if (filter !== f.key) e.currentTarget.style.color = 'var(--color-20)'; }}
                onMouseLeave={e => { if (filter !== f.key) e.currentTarget.style.color = 'var(--color-5)'; }}
              >
                {f.label}
                {f.key === 'live' && liveCount > 0 && (
                  <span className="ml-1.5 text-xs rounded-full px-1.5"
                    style={{ backgroundColor: 'var(--color-15)', color: 'var(--color-20)' }}>
                    {liveCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Loading skeleton */}
        {loadingEvents && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1,2,3].map(i => <div key={i} className="h-52 skeleton rounded-xl" />)}
          </div>
        )}

        {/* Empty state */}
        {!loadingEvents && filtered.length === 0 && (
          <div className="text-center py-16">
            <SlidersHorizontal className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--color-2)' }} />
            <p className="font-medium" style={{ color: 'var(--color-5)' }}>
              No events match your filters
            </p>
            <button onClick={() => { setFilter('all'); setSearch(''); }}
              className="text-sm mt-2 hover:underline transition-colors"
              style={{ color: 'var(--color-18)' }}>
              Clear filters
            </button>
          </div>
        )}

        {/* Events grid */}
        {!loadingEvents && filtered.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map(event => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
