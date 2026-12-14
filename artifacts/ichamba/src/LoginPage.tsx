import { useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '@workspace/replit-auth-web';
import BrandLogo from './components/brand-logo';
import './login.css';

function safeReturnTo(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
  return value;
}

export default function LoginPage() {
  const auth = useAuth();
  const params = new URLSearchParams(window.location.search);
  const returnTo = safeReturnTo(params.get('returnTo'));
  const [mode, setMode] = useState<'signin' | 'signup'>(params.get('mode') === 'signup' ? 'signup' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (password.length < 8) return setError('Your password must have at least 8 characters.');
    setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode === 'signup' ? 'register' : 'login'}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setError(data.error || 'Something went wrong. Please try again.');
        return;
      }
      await auth.refreshUser();
      // A full page load makes sure every screen sees the new session.
      window.location.assign(returnTo === '/' ? '/account' : returnTo);
    } catch {
      setError('Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const signingUp = mode === 'signup';
  return <main className="auth-page">
    <section className="auth-card login-card" aria-labelledby="login-title">
      <Link href="/" aria-label="iChamba home"><BrandLogo className="auth-brand-logo" /></Link>
      <div className="login-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={!signingUp} className={!signingUp ? 'active' : ''} onClick={() => { setMode('signin'); setError(''); }} data-testid="tab-sign-in">Sign in</button>
        <button type="button" role="tab" aria-selected={signingUp} className={signingUp ? 'active' : ''} onClick={() => { setMode('signup'); setError(''); }} data-testid="tab-sign-up">Create account</button>
      </div>
      <h1 id="login-title">{signingUp ? 'Create your iChamba account' : 'Welcome back'}</h1>
      <p>{signingUp ? 'Use your email and a password with at least 8 characters.' : 'Sign in with your email and password.'}</p>
      <form className="login-form" onSubmit={submit} noValidate>
        <label>
          Email
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" data-testid="input-email" required />
        </label>
        <label>
          Password
          <input type="password" autoComplete={signingUp ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" data-testid="input-password" required minLength={8} />
        </label>
        {error && <p className="login-error" role="alert" data-testid="login-error">{error}</p>}
        <button type="submit" className="quote-submit" disabled={busy} data-testid="button-login-submit">
          {signingUp ? <UserPlus size={16} /> : <LogIn size={16} />}
          {busy ? 'Please wait…' : signingUp ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <Link className="auth-back-link" href="/">Return to the public directory</Link>
    </section>
  </main>;
}
