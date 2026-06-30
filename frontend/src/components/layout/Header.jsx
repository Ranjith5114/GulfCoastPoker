import { Link, useNavigate } from 'react-router-dom';
import { Spade, LogOut, User, Settings, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';

export default function Header() {
  const { user, logout, isStaff } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <header className="sticky top-0 z-50"
      style={{ backgroundColor: 'var(--color-9)', borderBottom: '1px solid var(--color-border)' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center transition-all group-hover:scale-105"
              style={{ backgroundColor: 'var(--color-20)' }}>
              {/* <Spade className="w-5 h-5" style={{ color: 'var(--color-1)' }} /> */}
              <img src="/public/logo.png" alt="Logo" className="w-5 h-5" />
            </div>
            <div className="hidden sm:block">
              <div className="font-bold text-sm leading-tight font-display"
                style={{ color: 'var(--color-20)' }}>
                Gulf Coast Poker
              </div>
              <div className="text-xs leading-tight" style={{ color: 'var(--color-18)' }}>
                Live Tournament Coverage
              </div>
            </div>
          </Link>

          {/* Nav */}
          <nav className="hidden md:flex items-center gap-6">
            <Link to="/events"
              className="text-sm font-medium transition-colors hover:text-white"
              style={{ color: 'var(--color-10)' }}>
              Events
            </Link>
            {isStaff && (
              <Link to="/console"
                className="text-sm font-medium transition-colors hover:text-white"
                style={{ color: 'var(--color-10)' }}>
                Posting Console
              </Link>
            )}
          </nav>

          {/* User area */}
          <div className="flex items-center gap-3">
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setMenuOpen(o => !o)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white transition-all border"
                  style={{ backgroundColor: 'var(--color-4)', borderColor: 'var(--color-border)' }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-18)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-border)'}
                >
                  <User className="w-4 h-4" />
                  <span className="hidden sm:block">{user.name}</span>
                  {isStaff && (
                    <span className="hidden sm:block text-xs px-1.5 py-0.5 rounded font-semibold"
                      style={{ backgroundColor: 'var(--color-18)', color: 'var(--color-1)' }}>
                      {user.role}
                    </span>
                  )}
                  <ChevronDown className="w-3 h-3" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-xl shadow-2xl z-50 border"
                    style={{ backgroundColor: 'var(--color-9)', borderColor: 'var(--color-border)' }}>
                    <div className="p-3" style={{ borderBottom: '1px solid var(--color-border)' }}>
                      <p className="font-medium text-sm" style={{ color: 'var(--color-20)' }}>{user.name}</p>
                      <p className="text-xs" style={{ color: 'var(--color-5)' }}>{user.email}</p>
                    </div>
                    <div className="p-2">
                      {isStaff && (
                        <Link to="/console" onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2 w-full px-3 py-2 text-sm rounded-lg transition-all"
                          style={{ color: 'var(--color-10)' }}
                          onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--color-surface)'; e.currentTarget.style.color = 'var(--color-20)'; }}
                          onMouseLeave={e => { e.currentTarget.style.backgroundColor = ''; e.currentTarget.style.color = 'var(--color-10)'; }}>
                          <Settings className="w-4 h-4" /> Posting Console
                        </Link>
                      )}
                      <button onClick={handleLogout}
                        className="flex items-center gap-2 w-full px-3 py-2 text-sm rounded-lg transition-all"
                        style={{ color: 'var(--color-15)' }}
                        onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(144,72,36,0.15)'; }}
                        onMouseLeave={e => { e.currentTarget.style.backgroundColor = ''; }}>
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login"
                  className="text-sm font-medium transition-colors hover:text-white"
                  style={{ color: 'var(--color-10)' }}>
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary text-sm py-1.5 px-3">Register</Link>
              </div>
            )}
          </div>
        </div>
      </div>
      {menuOpen && <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />}
    </header>
  );
}
