import Header from './Header';

export default function Layout({ children, noPadding = false }) {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--color-4)' }}>
      <Header />
      <main className={`flex-1${noPadding ? '' : ' px-4 sm:px-6 lg:px-8 py-6'}`}>
        {children}
      </main>
      <footer className="py-6 mt-auto border-t"
        style={{ backgroundColor: 'var(--color-9)', borderColor: 'var(--color-border)' }}>
        {/* Gold accent rule */}
        <div className="gold-rule mb-4 mx-auto max-w-xs opacity-60" />
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-sm" style={{ color: 'var(--color-10)' }}>
            © {new Date().getFullYear()} Gulf Coast Poker. All rights reserved.
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--color-2)' }}>
            Media served via Supabase Storage CDN
          </p>
        </div>
      </footer>
    </div>
  );
}
