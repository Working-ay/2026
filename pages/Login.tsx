import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { api } from '../lib/api';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return 'Up late, Ayrix?';
  if (h < 12) return 'Good morning, Ayrix';
  if (h < 18) return 'Good afternoon, Ayrix';
  return 'Good evening, Ayrix';
};

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [configured, setConfigured] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<{ authed: boolean; configured: boolean }>('auth')
      .then((r) => {
        if (r.authed) navigate('/panel', { replace: true });
        setConfigured(r.configured);
      })
      .catch(() => {});
    inputRef.current?.focus();
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError('');
    try {
      await api('auth', { method: 'POST', body: { password } });
      navigate('/panel', { replace: true });
    } catch (err: any) {
      setError(err.message);
      setShakeKey((k) => k + 1);
      setPassword('');
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-ink font-sans flex flex-col">
      <div className="p-5">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-dim hover:text-ink transition-colors">
          <ArrowLeft size={15} /> Back to site
        </Link>
      </div>

      <div className="flex-1 flex items-center justify-center px-5 pb-20">
        <div className="w-full max-w-sm fade-up">
          <div className="w-11 h-11 rounded-2xl bg-surface border border-line flex items-center justify-center mb-6">
            <Lock size={18} className="text-muted" />
          </div>
          <h1 className="font-serif text-3xl tracking-tight">{greeting()}</h1>
          <p className="mt-2 text-muted">Enter your password to open the panel.</p>

          <form onSubmit={submit} className="mt-8">
            <div
              key={shakeKey}
              className={`flex items-center rounded-xl bg-surface border transition-colors focus-within:border-white/25 ${
                error ? 'border-white/20 shake' : 'border-line'
              }`}
            >
              <input
                ref={inputRef}
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                placeholder="Password"
                autoComplete="current-password"
                className="flex-1 bg-transparent px-4 py-3 text-[15px] outline-none placeholder:text-dim"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="px-3 text-dim hover:text-ink transition-colors"
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <p className={`text-sm mt-3 h-5 transition-opacity ${error ? 'opacity-100 text-muted' : 'opacity-0'}`}>{error}</p>

            <button
              disabled={!password || busy}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-ink text-bg text-sm font-medium hover:bg-white disabled:opacity-40 disabled:hover:bg-ink transition"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <>Sign in <ArrowRight size={16} /></>}
            </button>
          </form>

          {!configured && (
            <p className="mt-8 text-sm text-dim leading-relaxed">
              No password is set yet. Add <code className="font-mono text-muted">ADMIN_PASSWORD</code> to your environment variables, then restart.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
