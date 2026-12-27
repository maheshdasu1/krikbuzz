import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CircleDot, MessageSquare, RefreshCw, Target, Trophy, Users, Wifi, XCircle, Zap } from 'lucide-react';
import { api, errorText } from '../api';
import { Balls, Connection, Page, Score, SourceBadge } from '../components';
import { useMatch } from '../useMatch';

const TILES = [
  ['users', 'Registered fans', Users],
  ['connections', 'Watching now', Wifi],
  ['predictions', 'Predictions', Target],
  ['chats', 'Chat messages', MessageSquare],
  ['balls', 'Balls bowled', CircleDot],
  ['matches', 'Matches', Trophy],
];
const SERVICES = [
  ['simulator', 'Match simulator', 'Running', 'Switched off'],
  ['email', 'Email codes', 'Set up', 'Not set up'],
  ['google', 'Google sign-in', 'Set up', 'Not set up'],
  ['realScores', 'Real cricket scores', 'Key added', 'No key'],
  ['ai', 'Gemini AI', 'Key added', 'No key'],
];
const LINKS = [['/match/demo', 'Open match centre'], ['/match/demo?tab=leaderboard', 'View leaderboard'], ['/match/demo?tab=fan-chat', 'Read fan chat']];

export default function AdminPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [updated, setUpdated] = useState(null);
  const [busy, setBusy] = useState(false);
  const { match, connected, balls } = useMatch();
  const load = useCallback(() => api.get('/admin')
    .then(response => { setData(response.data); setUpdated(new Date()); setError(''); })
    .catch(failure => setError(errorText(failure, 'Administrator login required'))), []);
  useEffect(() => {
    load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, [load]);

  const bowl = async () => {
    setBusy(true);
    setMessage('');
    try {
      await api.post('/matches/demo/simulate');
      setMessage('One ball bowled.');
      await load();
    } catch (failure) {
      setError(errorText(failure, 'Could not bowl a ball.'));
    } finally { setBusy(false); }
  };

  if (!data) {
    return (
      <Page>
        {error
          ? <div className="empty" role="alert">{error}. <Link to="/login">Log in as administrator</Link></div>
          : <div className="empty" aria-busy="true">Loading dashboard…</div>}
      </Page>
    );
  }

  return (
    <Page>
      <header className="admin-head">
        <div>
          <h1>Admin dashboard</h1>
          <p>{updated ? `Updated ${updated.toLocaleTimeString()} · refreshes every 10 seconds` : ''}</p>
        </div>
        <button type="button" onClick={load}><RefreshCw size={16} aria-hidden="true" />Refresh</button>
      </header>
      {error && <div role="alert" className="notice">{error}</div>}

      <dl className="tiles">
        {TILES.map(([key, label, Icon]) => (
          <div key={key}>
            <dt><span className="tile-icon"><Icon size={18} aria-hidden="true" /></span>{label}</dt>
            <dd>{Number(data[key]).toLocaleString()}</dd>
          </div>
        ))}
      </dl>

      <div className="admin-grid">
        <section className="scoreboard">
          <div className="scoreboard-head">
            <div><span className="kicker">LIVE CONTROL</span><SourceBadge /></div>
            <Connection connected={connected} />
          </div>
          <Score state={match?.state} />
          <Balls balls={balls} />
          <button type="button" className="cta" onClick={bowl} disabled={busy}><Zap size={16} aria-hidden="true" />{busy ? 'Bowling…' : 'Bowl one ball now'}</button>
          {message && <p className="admin-message" role="status">{message}</p>}
        </section>

        <div className="admin-side">
          <section className="panel">
            <h2>Services</h2>
            <ul className="services">
              {SERVICES.map(([key, label, on, off]) => (
                <li key={key}>
                  <span>{label}</span>
                  <b className={data[key] ? 'on' : 'off'}>{data[key] ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}{data[key] ? on : off}</b>
                </li>
              ))}
            </ul>
          </section>
          <nav className="perks" aria-label="Shortcuts">
            <ul>{LINKS.map(([to, label]) => <li key={to}><Link to={to}>{label}</Link></li>)}</ul>
          </nav>
        </div>
      </div>
    </Page>
  );
}
