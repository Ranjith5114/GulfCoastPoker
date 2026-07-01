import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Spade, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login }    = useAuth();
  const navigate     = useNavigate();
  const [form, setForm]       = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/events');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ backgroundColor: 'var(--color-4)' }}>
      <div className="w-full max-w-md">

        {/* Logo */}
        <div className="text-center mb-8">
          {/* <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ backgroundColor: 'var(--color-18)' }}>
            <Spade className="w-9 h-9" style={{ color: 'var(--color-1)' }} />
          </div> */}
          <img src="/logo.png" alt="Gulf Coast Poker" className="mx-auto mb-4 w-20 h-20" />
          <h1 className="text-2xl font-bold font-display" style={{ color: 'var(--color-20)' }}>
            Gulf Coast Poker
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-5)' }}>Sign in to your account</p>
        </div>

        {/* Gold rule */}
        <div className="gold-rule mb-8 opacity-70" />

        {/* Card */}
        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2 rounded-lg px-4 py-3 border"
                style={{ backgroundColor: 'rgba(144,72,36,0.15)', borderColor: 'rgba(144,72,36,0.4)' }}>
                <AlertCircle className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--color-15)' }} />
                <p className="text-sm" style={{ color: '#f87171' }}>{error}</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--color-10)' }}>
                Email
              </label>
              <input type="email" required value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="you@example.com" className="input" />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--color-10)' }}>
                Password
              </label>
              <div className="relative">
                <input type={showPass ? 'text' : 'password'} required value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  placeholder="••••••••" className="input pr-10" />
                <button type="button" onClick={() => setShowPass(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors hover:text-white"
                  style={{ color: 'var(--color-5)' }}>
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          {/* Demo credentials */}
          {/* <div className="mt-5 pt-5" style={{ borderTop: '1px solid var(--color-border)' }}>
            <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--color-2)' }}>
              Demo Credentials
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs" style={{ color: 'var(--color-5)' }}>
              {[
                { label: 'Admin',    email: 'admin@gcpoker.com',   pass: 'admin123' },
                { label: 'Reporter', email: 'mike@gcpoker.com',    pass: 'staff123' },
                { label: 'Viewer',   email: 'player@example.com',  pass: 'user123' },
              ].map(({ label, email, pass }) => (
                <div key={label}
                  className="rounded-lg p-2.5 cursor-pointer transition-all"
                  style={{ backgroundColor: 'var(--color-4)', border: '1px solid var(--color-border)' }}
                  onClick={() => setForm({ email, password: pass })}
                  onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-18)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-border)'}
                >
                  <p className="font-semibold mb-0.5" style={{ color: 'var(--color-10)' }}>{label}</p>
                  <p>{email}</p>
                  <p>{pass}</p>
                </div>
              ))}
            </div>
          </div> */}
        </div>

        <p className="text-center text-sm mt-6" style={{ color: 'var(--color-5)' }}>
          Don't have an account?{' '}
          <Link to="/register"
            className="font-semibold transition-colors hover:text-white"
            style={{ color: 'var(--color-18)' }}>
            Register here
          </Link>
        </p>
      </div>
    </div>
  );
}
