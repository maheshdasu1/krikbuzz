import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { House, Radio, UserRound } from 'lucide-react';
import { clearSession, getUser } from './api';
import { ballClass, ballLabel, overs, rate } from './format';

export function Header() {
  const [user] = useState(getUser);
  return (
    <header className="top">
      <Link className="brand" to="/"><span className="brandmark">K</span><span>KRIKBUZZ <b>LIVE</b></span></Link>
      <nav aria-label="Main">
        <NavLink to="/" end>Live scores</NavLink>
        <NavLink to="/match/demo">Match centre</NavLink>
      </nav>
      <div className="head-actions">
        {user ? (
          <>
            <span className="user-chip" title={user.name}>{user.name?.slice(0, 1).toUpperCase()}</span>
            {user.role === 'admin' && <Link className="plain" to="/admin">Admin</Link>}
            <button type="button" className="plain" onClick={() => { clearSession(); location.assign('/'); }}>Sign out</button>
          </>
        ) : (
          <>
            <Link className="plain" to="/login">Log in</Link>
            <Link className="signup" to="/signup">Join free</Link>
          </>
        )}
      </div>
    </header>
  );
}

export function SourceBadge({ real = false }) {
  return <span className={`source-badge ${real ? 'source-real' : 'source-demo'}`}>{real ? 'REAL MATCH' : 'SIMULATED'}</span>;
}

export function Connection({ connected }) {
  return <span className={`connection ${connected ? '' : 'off'}`} role="status"><i />{connected ? 'LIVE' : 'RECONNECTING'}</span>;
}

export function Balls({ balls }) {
  return (
    <div className="deliveries" aria-label="Recent deliveries">
      {balls.length ? balls.slice(0, 6).reverse().map(ball => <span key={ball.seq} className={ballClass(ball)}>{ballLabel(ball)}</span>) : <em>Waiting for first ball</em>}
    </div>
  );
}

// Scoreboard for the simulated match: both teams, target and who is in the middle.
export function Score({ state }) {
  if (!state) return <div className="loading">Loading match…</div>;
  const striker = state.striker || 0;
  const teams = [['Metro Strikers', 'M', ''], ['Harbour Hawks', 'H', 'hawks']];
  return (
    <>
      {teams.map(([team, initial, style]) => {
        const batting = state.battingTeam === team;
        const chasing = state.innings === 2 && !batting;
        return (
          <div className={`team-row ${batting ? 'batting' : ''}`} key={team}>
            <span className={`team-crest ${style}`}>{initial}</span>
            <strong>{team}</strong>
            {batting && <b className="big-score">{state.runs}/{state.wickets}<small>({overs(state.legalBalls)} ov)</small></b>}
            {chasing && <b className="first-score">{state.target - 1}</b>}
            {!batting && !chasing && <span className="yet">Yet to bat</span>}
          </div>
        );
      })}
      <p className="equation">
        {state.innings === 2
          ? `${state.battingTeam} need ${Math.max(0, state.target - state.runs)} runs in ${Math.max(0, 120 - state.legalBalls)} balls`
          : `First innings · run rate ${rate(state.runs, state.legalBalls)}`}
      </p>
      <dl className="middle">
        <div><dt>Batting</dt><dd>{state.batters?.[striker]}* · {state.batters?.[1 - striker]}</dd></div>
        <div><dt>Bowling</dt><dd>{state.bowlerId}</dd></div>
        <div><dt>Partnership</dt><dd>{state.partnership}</dd></div>
      </dl>
    </>
  );
}

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Sections">
      <NavLink to="/" end><House size={20} />Scores</NavLink>
      <NavLink to="/match/demo"><Radio size={20} />Match</NavLink>
      <NavLink to="/login"><UserRound size={20} />Account</NavLink>
    </nav>
  );
}

export const Page = ({ children, className = 'match-page' }) => (
  <>
    <Header />
    <main className={className}>{children}</main>
    <footer className="site-footer">
      <span className="brand">KRIKBUZZ <b>LIVE</b></span>
      <nav aria-label="Footer"><Link to="/">Live scores</Link><Link to="/match/demo">Match centre</Link><Link to="/match/demo?tab=leaderboard">Leaderboard</Link><Link to="/privacy">Privacy Policy</Link></nav>
      <small>Real scores are provider snapshots. The match centre game is simulated.</small>
    </footer>
    <BottomNav />
  </>
);
