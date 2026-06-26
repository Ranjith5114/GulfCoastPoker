import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Spade, Eye, EyeOff, AlertCircle, CheckCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate     = useNavigate();
  const [form, setForm]       = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPass, setShowPass] = useState(false);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  const rules = [
    { label: 'At least 6 characters', ok: form.password.length >= 6 },
    { label: 'Passwords match',        ok: form.password && form.password === form.confirm },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) { setError('Passwords do not match'); return; }
    if (form.password.length < 6)       { setError('Password must be at least 6 characters'); return; }
    setLoading(true);
    try {
      await register(form.name, form.email, form.password);
      navigate('/events');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10"
      style={{ backgroundColor: 'var(--color-4)' }}>
      <div className="w-full max-w-md">

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ backgroundColor: 'var(--color-18)' }}>
            <Spade className="w-9 h-9" style={{ color: 'var(--color-1)' }} />
          </div>
          <h1 className="text-2xl font-bold font-display" style={{ color: 'var(--color-20)' }}>
            Create Account
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-5)' }}>
            Join Gulf Coast Poker for live tournament coverage
          </p>
        </div>

        <div className="gold-rule mb-8 opacity-70" />

        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2 rounded-lg px-4 py-3 border"
                style={{ backgroundColor: 'rgba(144,72,36,0.15)', borderColor: 'rgba(144,72,36,0.4)' }}>
                <AlertCircle className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--color-15)' }} />
                <p className="text-sm" style={{ color: '#f87171' }}>{error}</p>
              </div>
            )}

            {[
              { id: 'name',  label: 'Full Name', type: 'text',  placeholder: 'John Player' },
              { id: 'email', label: 'Email',     type: 'email', placeholder: 'you@example.com' },
            ].map(({ id, label, type, placeholder }) => (
              <div key={id}>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--color-10)' }}>
                  {label}
                </label>
                <input type={type} required value={form[id]}
                  onChange={e => setForm(f => ({ ...f, [id]: e.target.value }))}
                  placeholder={placeholder} className="input" />
              </div>
            ))}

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

            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--color-10)' }}>
                Confirm Password
              </label>
              <input type="password" required value={form.confirm}
                onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))}
                placeholder="••••••••" className="input" />
            </div>

            {form.password && (
              <div className="space-y-1">
                {rules.map(r => (
                  <div key={r.label} className="flex items-center gap-2 text-xs">
                    <CheckCircle className="w-3.5 h-3.5"
                      style={{ color: r.ok ? 'var(--color-3)' : 'var(--color-2)' }} />
                    <span style={{ color: r.ok ? 'var(--color-3)' : 'var(--color-5)' }}>{r.label}</span>
                  </div>
                ))}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
              {loading ? 'Creating account…' : 'Create Account'}
            </button>
          </form>
        </div>

        <p className="text-center text-sm mt-6" style={{ color: 'var(--color-5)' }}>
          Already have an account?{' '}
          <Link to="/login"
            className="font-semibold transition-colors hover:text-white"
            style={{ color: 'var(--color-18)' }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
