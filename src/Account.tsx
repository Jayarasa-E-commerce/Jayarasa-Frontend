import { ArrowRight, ChevronRight, ClipboardList, Eye, EyeOff, Leaf, LockKeyhole, LogOut, Mail, MailCheck, ShoppingBag, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, message, request } from './api';
import type { Profile } from './api';
import { useStore } from './session';
import pantryPhoto from './assets/storefront/hero.webp';

const roleNames = { CUSTOMER: 'Customer', WORKER: 'Worker', ADMIN: 'Admin' } as const;

export function Account() {
  const { profile, loading, accountError, refreshProfile, signIn, signOut } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup'>(() => location.state?.mode === 'signup' ? 'signup' : 'signin');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState(() => location.state?.emailConfirmed === true ? 'Email confirmed. Sign in to continue.' : '');
  const [error, setError] = useState('');
  const returnTo = location.state?.returnTo;
  const returnState = location.state?.returnState;
  const registering = mode === 'signup';

  useEffect(() => {
    if (!profile || typeof returnTo !== 'string' || !returnTo.startsWith('/') || returnTo.startsWith('//')) return;
    navigate(returnTo, { replace: true, state: returnState });
  }, [profile, returnTo, returnState, navigate]);

  useEffect(() => {
    // Links issued before the registration cutover may still redirect here.
    const confirmation = new URLSearchParams(location.hash.slice(1));
    if (!confirmation.has('access_token') && !confirmation.has('error_code')) return;
    if (confirmation.has('error_code')) setError('The confirmation link could not be used. Try registering again.');
    else setNotice('Sign in to finish setting up your account.');
    navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: location.state });
  }, [location.hash, location.pathname, location.search, location.state, navigate]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const credentials = { email: String(fields.get('email') ?? '').trim(), password: String(fields.get('password') ?? '') };
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (!registering) await signIn(credentials);
      else {
        const { data } = await request<{ message: string }>('/auth/signup', { method: 'POST', body: credentials });
        form.reset();
        setMode('signin');
        setNotice(data.message);
      }
      setShowPassword(false);
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  }

  async function handleSignOut() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await signOut();
      setMode('signin');
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  }

  const feedback = <>
    {accountError && <div className="notice danger" role="alert">{accountError} <button type="button" className="text-button" onClick={refreshProfile}>Retry</button></div>}
    {error && <p className="notice danger" role="alert">{error}</p>}
    {notice && <p className="notice" role="status">{notice}</p>}
  </>;

  if (profile) return <ProfilePanel profile={profile} signingOut={busy} onSignOut={handleSignOut}>{feedback}</ProfilePanel>;

  return <AccountFormPanel>
    <div className="account-form-icon"><UserRound size={23} aria-hidden="true" /></div>
    <p className="eyebrow"><span /> Jayarasa account</p>
    <h1 id="account-title">{registering ? 'Join the pantry' : 'Welcome back'}</h1>
    <p className="account-description">{registering ? 'Create an account to shop and track your orders.' : 'Sign in to shop and view your orders.'}</p>
    {feedback}
    {loading ? <p className="account-loading" role="status">Loading your account…</p> : <>
      <form className="stack account-credentials" onSubmit={submit} aria-busy={busy}>
        <div className="account-field">
          <label htmlFor="account-email">Email address</label>
          <div className="account-input"><Mail size={18} aria-hidden="true" /><input id="account-email" type="email" name="email" required maxLength={254} autoComplete="email" spellCheck={false} placeholder="you@example.com" disabled={busy} /></div>
        </div>
        <div className="account-field">
          <label htmlFor="account-password">Password</label>
          <div className="account-input">
            <LockKeyhole size={18} aria-hidden="true" />
            <input id="account-password" type={showPassword ? 'text' : 'password'} name="password" required minLength={registering ? 6 : undefined} maxLength={1024} autoComplete={registering ? 'new-password' : 'current-password'} aria-describedby={registering ? 'account-password-hint' : undefined} disabled={busy} />
            <button className="icon-button account-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-controls="account-password" disabled={busy} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
          </div>
          {registering && <small className="account-field-hint" id="account-password-hint">Use at least 6 characters.</small>}
        </div>
        <button type="submit" className="button button-dark account-submit" disabled={busy}>{busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'} <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
      <div className="account-switch">
        <button className="text-button account-toggle" onClick={() => { setMode(registering ? 'signin' : 'signup'); setShowPassword(false); setNotice(''); setError(''); }} disabled={busy} type="button">{registering ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>
      </div>
    </>}
  </AccountFormPanel>;
}

function AccountFrame({ children, current = 'Account' }: { children: ReactNode; current?: string }) {
  return <section className="account-page" aria-labelledby="account-title">
    <div className="container account-container">
      <nav className="account-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">{current}</span></nav>
      {children}
    </div>
  </section>;
}

function AccountFormPanel({ children, current }: { children: ReactNode; current?: string }) {
  return <AccountFrame current={current}>
    <div className="account-split">
      <div className="account-form">{children}</div>
      <aside className="account-story" aria-labelledby="account-story-title">
        <div className="account-story-copy">
          <span className="account-story-label"><Leaf size={16} aria-hidden="true" /> Jayarasa Mix &amp; Nut</span>
          <h2 id="account-story-title">From our pantry to yours.</h2>
          <p>Keep your cart handy and follow every order to your door.</p>
        </div>
        <img src={pantryPhoto} alt="" width="1044" height="511" className="account-story-photo" decoding="async" loading="lazy" />
      </aside>
    </div>
  </AccountFrame>;
}

function ProfilePanel({ profile, signingOut, onSignOut, children }: { profile: Profile; signingOut: boolean; onSignOut: () => void; children: ReactNode }) {
  const customer = profile.role === 'CUSTOMER';
  const name = profile.full_name?.trim();
  const initials = (name || profile.email.split('@')[0]).split(/[\s._-]+/u).filter(Boolean).slice(0, 2)
    .map((part) => Array.from(part)[0]).join('').toUpperCase() || 'J';

  return <AccountFrame>
    <header className="account-profile-hero">
      <div className="account-identity">
        <span className="account-avatar" aria-hidden="true">{initials}</span>
        <div className="account-identity-copy">
          <p className="eyebrow"><span /> The island pantry</p>
          <h1 id="account-title">Your account</h1>
          <p>Signed in as <strong>{profile.email}</strong>.</p>
        </div>
      </div>
      <span className="account-role"><UserRound size={15} aria-hidden="true" /> {roleNames[profile.role]} account</span>
    </header>
    {children}
    <div className="account-profile-grid">
      <section className="account-card" aria-labelledby="profile-details-title">
        <div className="account-card-heading"><span className="account-card-icon"><UserRound size={19} aria-hidden="true" /></span><div><h2 id="profile-details-title">Profile details</h2><p>Contact details for your Jayarasa account.</p></div></div>
        <dl className="account-details">
          <ProfileDetail label="Full name" value={name} />
          <ProfileDetail label="Email address" value={profile.email} />
          <ProfileDetail label="Phone number" value={profile.phone?.trim()} />
        </dl>
      </section>
      <section className="account-card" aria-labelledby="account-links-title">
        <div className="account-card-heading"><span className="account-card-icon"><ClipboardList size={19} aria-hidden="true" /></span><div><h2 id="account-links-title">Quick links</h2><p>{customer ? 'Pick up where you left off.' : 'Head back to the shop or dashboard.'}</p></div></div>
        <div className="account-shortcuts">
          <Link className="account-shortcut" to={customer ? '/orders' : '/staff'}>
            <ClipboardList size={19} aria-hidden="true" /><span><strong>{customer ? 'View my orders' : 'Open staff dashboard'}</strong><small>{customer ? 'Follow purchases and delivery progress.' : 'View orders and your staff tools.'}</small></span><ChevronRight size={18} aria-hidden="true" />
          </Link>
          <Link className="account-shortcut" to="/products">
            <ShoppingBag size={19} aria-hidden="true" /><span><strong>Shop the pantry</strong><small>Browse Jayarasa products.</small></span><ChevronRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <button type="button" className="button button-outline account-signout" disabled={signingOut} onClick={onSignOut}><LogOut size={17} aria-hidden="true" /> {signingOut ? 'Signing out…' : 'Sign out'}</button>
      </section>
    </div>
  </AccountFrame>;
}

function ProfileDetail({ label, value }: { label: string; value?: string }) {
  return <div><dt>{label}</dt><dd className={value ? undefined : 'account-detail-empty'}>{value || 'Not provided'}</dd></div>;
}

export function ConfirmAccount() {
  const { hash } = useLocation();
  const tokenHash = new URLSearchParams(hash.slice(1)).get('token_hash')?.trim();
  return <EmailConfirmation key={tokenHash} tokenHash={tokenHash} />;
}

function EmailConfirmation({ tokenHash }: { tokenHash?: string }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [invalid, setInvalid] = useState(false);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => () => pending.current?.abort(), []);

  async function confirm() {
    if (!tokenHash || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      await request('/auth/confirm', { method: 'POST', body: { token_hash: tokenHash }, signal: controller.signal });
      if (!controller.signal.aborted) navigate('/account', { replace: true, state: { emailConfirmed: true } });
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(message(cause));
        if (cause instanceof ApiError && cause.status === 400) setInvalid(true);
      }
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <AccountFormPanel current="Email confirmation">
    <div className="account-form-icon"><MailCheck size={23} aria-hidden="true" /></div>
    <p className="eyebrow"><span /> Jayarasa account</p>
    <h1 id="account-title">Confirm your email</h1>
    {!tokenHash ? <p role="alert" className="notice danger">This confirmation link is missing its code.</p> : !invalid && <>
      <p className="account-description">Confirm your email address to finish setting up your account.</p>
      <button type="button" className="button button-dark account-submit" disabled={busy} onClick={confirm}>{busy ? 'Confirming…' : 'Confirm email address'} <ArrowRight size={18} aria-hidden="true" /></button>
    </>}
    {error && <p role="alert" className="notice danger">{error}</p>}
    <div className="account-switch">
      <Link to="/account" className="text-button">Back to sign in</Link>
      {(!tokenHash || invalid) && <Link to="/account" state={{ mode: 'signup' }} className="text-button">Request a new confirmation link</Link>}
    </div>
  </AccountFormPanel>;
}
