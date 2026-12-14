import { useState, type FormEvent } from 'react';
import { useAuth } from '@workspace/replit-auth-web';
import { useLocation } from 'wouter';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';

export function BookingPrompt({ technicianId, close }: { technicianId: number; close: () => void }) {
  const auth = useAuth();
  const [, navigate] = useLocation();
  const path = `/request/${technicianId}`;
  return createPortal(<div className="quote-overlay" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <section className="quote-dialog" role="dialog" aria-modal="true" aria-labelledby="booking-account-title" onKeyDown={e => { if (e.key === 'Escape') close(); }}>
      <button className="quote-close" type="button" aria-label="Close" onClick={close}><X size={18} /></button>
      {auth.isAuthenticated ? <>
        <h2 id="booking-account-title">Finish your profile to request this job</h2>
        <div className="booking-actions">
          <button autoFocus className="quote-submit" type="button" onClick={() => navigate(path)} data-testid="button-finish-profile">Finish my profile</button>
        </div>
      </> : <>
        <h2 id="booking-account-title">Create a free account to request this job</h2>
        <div className="booking-actions">
          <button autoFocus className="quote-submit" type="button" onClick={() => { window.location.href = `/login?mode=signup&returnTo=${encodeURIComponent(path)}`; }} data-testid="button-booking-sign-up">Sign up</button>
          <button className="quote-submit" type="button" onClick={() => auth.login(path)} data-testid="button-booking-sign-in">Sign in</button>
        </div>
      </>}
    </section>
  </div>, document.body);
}

export function CompleteClientProfile() {
  const auth = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const firstName = String(new FormData(event.currentTarget).get('firstName') ?? '').trim();
    if (!firstName) return setError('Enter your first name.');
    setSaving(true);
    try {
      const response = await fetch('/api/auth/role', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'client', firstName }),
      });
      if (!response.ok) throw new Error();
      await auth.refreshUser();
    } catch {
      setError('Your profile could not be saved. Please try again.');
    } finally { setSaving(false); }
  }
  return <main className="auth-page"><form className="auth-card quote-form" onSubmit={submit}>
    <h1>Finish your client profile</h1>
    <label>Your first name<input autoFocus name="firstName" data-testid="input-client-first-name" required maxLength={80} autoComplete="given-name" /></label>
    {error && <p role="alert" className="quote-error">{error}</p>}
    <button className="quote-submit" disabled={saving}>{saving ? 'Saving…' : 'Continue to request'}</button>
  </form></main>;
}
