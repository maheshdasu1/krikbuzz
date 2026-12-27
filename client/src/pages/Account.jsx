import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, MessagesSquare, Target, Trophy } from 'lucide-react';
import { api, clearSession, errorText, saveSession } from '../api';
import { Page } from '../components';

// Shared form state: one request at a time, with its error shown under the form.
function useSubmit() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async task => {
    setBusy(true);
    setError('');
    try { await task(); }
    catch (failure) { setError(errorText(failure, 'The server could not be reached. Please try again.')); }
    finally { setBusy(false); }
  };
  return { error, setError, busy, run };
}
const fields = event => { event.preventDefault(); return Object.fromEntries(new FormData(event.currentTarget)); };

const PERKS = [[Target, 'Predict every over and earn points'], [Trophy, 'Climb the fan leaderboard'], [MessagesSquare, 'Chat with other fans during the match']];

function AuthShell({ title, subtitle, children }) {
  return (
    <Page className="auth-page">
      <div className="auth-card">
        <aside className="auth-brand">
          <span className="eyebrow">KRIKBUZZ LIVE</span>
          <h2>Every ball, with you in the game.</h2>
          <ul>{PERKS.map(([Icon, text]) => <li key={text}><Icon size={20} aria-hidden="true" />{text}</li>)}</ul>
        </aside>
        <div className="auth-panel">
          <div className="auth-art">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </Page>
  );
}

function PasswordField({ label, ...input }) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <label>{label}
      <span className="password-field">
        <input type={shown ? 'text' : 'password'} required maxLength="128" {...input} />
        <button type="button" onClick={() => setShown(value => !value)} aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown}><Icon size={18} /></button>
      </span>
    </label>
  );
}

// The emailed code step, used after both sign-up and password login.
function CodeStep({ pending, onSignedIn, onBack }) {
  const { error, setError, busy, run } = useSubmit();
  const [notice, setNotice] = useState('');
  const [wait, setWait] = useState(60);
  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait(value => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  const verify = event => {
    const { code } = fields(event);
    run(async () => onSignedIn((await api.post('/auth/verify', { ticket: pending.ticket, code })).data));
  };
  const resend = () => run(async () => {
    setNotice('');
    setNotice((await api.post('/auth/resend', { ticket: pending.ticket })).data.message);
    setWait(60);
  });
  return (
    <AuthShell title="Check your email" subtitle={`We sent a 6-digit code to ${pending.email}. Look in spam if it is not in your inbox.`}>
      <form className="auth-form" onSubmit={verify}>
        <label>Verification code<input className="code-input" name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength="6" autoComplete="one-time-code" placeholder="••••••" autoFocus onChange={() => setError('')} /></label>
        {notice && <p className="form-success" role="status">{notice}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Please wait…' : 'Verify and continue'}</button>
        <p><button type="button" className="link-button" disabled={busy || wait > 0} onClick={resend}>{wait ? `Resend in ${wait}s` : 'Send a new code'}</button> · <button type="button" className="link-button" onClick={onBack}>Go back</button></p>
      </form>
    </AuthShell>
  );
}

// Google's own button. It only appears when the server has a client ID.
function GoogleButton({ clientId, signup, onCredential }) {
  const holder = useRef(null);
  const handler = useRef(onCredential);
  handler.current = onCredential;
  useEffect(() => {
    const render = () => {
      if (!holder.current || !window.google) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: response => handler.current(response.credential) });
      window.google.accounts.id.renderButton(holder.current, { theme: 'outline', size: 'large', text: signup ? 'signup_with' : 'signin_with', width: Math.min(400, holder.current.offsetWidth) });
    };
    if (window.google) { render(); return undefined; }
    let script = document.getElementById('google-identity');
    if (!script) {
      script = Object.assign(document.createElement('script'), { id: 'google-identity', src: 'https://accounts.google.com/gsi/client', async: true });
      document.head.appendChild(script);
    }
    script.addEventListener('load', render);
    return () => script.removeEventListener('load', render);
  }, [clientId, signup]);
  return <div className="google-button" ref={holder} />;
}

export function AuthPage({ signup = false }) {
  const { error, setError, busy, run } = useSubmit();
  const [config, setConfig] = useState(null);
  const [pending, setPending] = useState(null);
  const navigate = useNavigate();
  useEffect(() => { api.get('/auth/config').then(response => setConfig(response.data)).catch(() => {}); }, []);
  useEffect(() => { setPending(null); setError(''); }, [signup, setError]);

  const signIn = data => { saveSession(data); navigate('/match/demo'); };
  const submit = event => {
    const body = fields(event);
    run(async () => {
      const { data } = await api.post(`/auth/${signup ? 'signup' : 'login'}`, body);
      if (data.verify) setPending(data); else signIn(data);
    });
  };
  if (pending) return <CodeStep pending={pending} onSignedIn={signIn} onBack={() => setPending(null)} />;
  return (
    <AuthShell title={signup ? 'Join the stands' : 'Welcome back'} subtitle="Predict overs, climb the leaderboard and chat with other fans.">
      <form className="auth-form" onSubmit={submit} key={signup ? 'signup' : 'login'}>
        {config?.googleClientId && (
          <>
            <GoogleButton clientId={config.googleClientId} signup={signup} onCredential={credential => run(async () => signIn((await api.post('/auth/google', { credential })).data))} />
            <div className="divider">or use email</div>
          </>
        )}
        {signup && <label>Name<input name="name" required maxLength="60" autoComplete="name" /></label>}
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <PasswordField label="Password" name="password" minLength={signup ? 8 : 1} autoComplete={signup ? 'new-password' : 'current-password'} />
        {signup && <small className="muted-copy">At least 8 characters.</small>}
        {!signup && <Link className="forgot-link" to="/forgot-password">Forgot password?</Link>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}</button>
        <p>{signup ? 'Already registered? ' : 'New fan? '}<Link to={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Create an account'}</Link></p>
      </form>
    </AuthShell>
  );
}

export function ForgotPage() {
  const { error, busy, run } = useSubmit();
  const [message, setMessage] = useState('');
  const submit = event => {
    const body = fields(event);
    run(async () => setMessage((await api.post('/auth/forgot', body)).data.message));
  };
  return (
    <AuthShell title="Forgot password" subtitle="We will email you a link to set a new one.">
      <form className="auth-form" onSubmit={submit}>
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        {message && <p className="form-success" role="status">{message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        <p><Link to="/login">Back to log in</Link></p>
      </form>
    </AuthShell>
  );
}

export function ResetPage() {
  const { error, setError, busy, run } = useSubmit();
  const { hash } = useLocation();
  const [done, setDone] = useState('');
  const token = hash.slice(1);
  const submit = event => {
    const { password, confirm } = fields(event);
    if (password !== confirm) { setError('The two passwords do not match.'); return; }
    run(async () => {
      setDone((await api.post('/auth/reset', { token, password })).data.message);
      clearSession();
    });
  };
  return (
    <AuthShell title="Set a new password" subtitle="Choose a password you do not use elsewhere.">
      <form className="auth-form" onSubmit={submit}>
        {done ? <p className="form-success" role="status">{done}</p> : !token ? <p className="form-error">Open this page from the link in your email.</p> : (
          <>
            <PasswordField label="New password" name="password" minLength="8" autoComplete="new-password" />
            <PasswordField label="Repeat password" name="confirm" minLength="8" autoComplete="new-password" />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
          </>
        )}
        <p><Link to="/login">Go to log in</Link> · <Link to="/forgot-password">Request a new link</Link></p>
      </form>
    </AuthShell>
  );
}
