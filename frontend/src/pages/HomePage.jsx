import { Link } from 'react-router-dom';
import { Spade, Radio, Trophy, Users, ArrowRight } from 'lucide-react';
import Layout from '../components/layout/Layout';
import EventCard from '../components/events/EventCard';
import { useEvents } from '../context/EventContext';

export default function HomePage() {
  const { events } = useEvents();
  const liveEvents     = events.filter(e => e.status === 'live');
  const featuredEvents = events.filter(e => e.featured || e.status === 'live').slice(0, 3);

  return (
    <Layout>
      {/* Hero */}
      <section className="relative overflow-hidden border-b"
        style={{
          background: `linear-gradient(160deg, var(--color-9) 0%, var(--color-4) 60%)`,
          borderColor: 'var(--color-border)',
        }}>
        {/* Decorative watermark suits */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden select-none opacity-[0.03]">
          <div className="text-[360px] font-bold leading-none" style={{ color: 'var(--color-18)' }}>
            ♠♥♦♣
          </div>
        </div>

        {/* Gold top accent line */}
        <div className="absolute top-0 left-0 right-0 h-0.5"
          style={{ background: `linear-gradient(90deg, transparent, var(--color-18), transparent)` }} />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold mb-6 border"
            style={{
              backgroundColor: 'rgba(144,72,36,0.12)',
              borderColor: 'rgba(144,72,36,0.3)',
              color: 'var(--color-15)',
            }}>
            <Radio className="w-4 h-4 animate-pulse" />
            {liveEvents.length > 0
              ? `${liveEvents.length} Event${liveEvents.length > 1 ? 's' : ''} Live Now`
              : 'Live Tournament Coverage'}
          </div>

          <h1 className="text-5xl sm:text-6xl font-bold mb-5 leading-tight font-display"
            style={{ color: 'var(--color-20)' }}>
            Gulf Coast<br />
            <span style={{ color: 'var(--color-18)' }}>Poker</span>
          </h1>
          <p className="text-lg max-w-xl mx-auto mb-8" style={{ color: 'var(--color-10)' }}>
            Real-time chip counts, live updates, bust-outs, and results from Gulf Coast's premier poker tournaments.
          </p>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <Link to="/events" className="btn-primary px-8 py-3 text-base flex items-center gap-2">
              View Events <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/register" className="btn-secondary px-8 py-3 text-base">
              Create Account
            </Link>
          </div>
        </div>

        {/* Bottom gradient fade */}
        <div className="absolute bottom-0 left-0 right-0 h-12"
          style={{ background: `linear-gradient(transparent, var(--color-4))` }} />
      </section>

      {/* Stats bar */}
      <section className="border-b" style={{ backgroundColor: 'var(--color-9)', borderColor: 'var(--color-border)' }}>
        <div className="max-w-7xl mx-auto px-4 py-5 grid grid-cols-3">
          <div className="text-center border-r" style={{ borderColor: 'var(--color-border)' }}>
            <p className="text-2xl font-bold" style={{ color: 'var(--color-20)' }}>{events.length}</p>
            <p className="text-sm" style={{ color: 'var(--color-5)' }}>Total Events</p>
          </div>
          <div className="text-center border-r" style={{ borderColor: 'var(--color-border)' }}>
            <p className="text-2xl font-bold" style={{ color: 'var(--color-15)' }}>{liveEvents.length}</p>
            <p className="text-sm" style={{ color: 'var(--color-5)' }}>Live Now</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold" style={{ color: 'var(--color-18)' }}>$1M+</p>
            <p className="text-sm" style={{ color: 'var(--color-5)' }}>In Prize Pools</p>
          </div>
        </div>
      </section>

      {/* Featured events */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold font-display" style={{ color: 'var(--color-20)' }}>
            {liveEvents.length > 0 ? 'Live & Featured Events' : 'Featured Events'}
          </h2>
          <Link to="/events"
            className="text-sm font-semibold flex items-center gap-1 transition-colors hover:text-white"
            style={{ color: 'var(--color-18)' }}>
            All Events <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {featuredEvents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredEvents.map(event => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <div className="card text-center py-12">
            <Spade className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--color-2)' }} />
            <p style={{ color: 'var(--color-5)' }}>No upcoming events yet.</p>
            <Link to="/events" className="text-sm mt-2 inline-block hover:underline"
              style={{ color: 'var(--color-18)' }}>Browse all events</Link>
          </div>
        )}
      </section>

      {/* Feature highlights */}
      <section className="border-t" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-9)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-3 gap-8">
          {[
            { icon: Radio,  title: 'Live Updates',   desc: 'Chip counts, bust-outs, and breaking news as it happens at the table.' },
            { icon: Trophy, title: 'Full Results',    desc: 'Complete final standings, prize payouts, and winner profiles.' },
            { icon: Users,  title: 'Multi-Channel',  desc: 'Staff post once and publish to Website, Facebook, and X simultaneously.' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="text-center">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4 border"
                style={{ backgroundColor: 'rgba(240,160,20,0.08)', borderColor: 'rgba(240,160,20,0.25)' }}>
                <Icon className="w-6 h-6" style={{ color: 'var(--color-18)' }} />
              </div>
              <h3 className="font-semibold mb-2" style={{ color: 'var(--color-20)' }}>{title}</h3>
              <p className="text-sm" style={{ color: 'var(--color-5)' }}>{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </Layout>
  );
}
