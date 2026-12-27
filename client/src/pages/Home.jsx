import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Balls, Connection, Page, Score, SourceBadge } from '../components';
import { useMatch } from '../useMatch';

const FILTERS = [['all', 'All'], ['live', 'Live'], ['result', 'Results'], ['upcoming', 'Upcoming']];
const PAGE_SIZE = 10;
const initials = name => name.split(/\s+/).map(word => word[0]).join('').slice(0, 3).toUpperCase();

// Snapshots from an older server have no `state`, so fall back to the status text.
const stateOf = match => match.state || (/\b(won|draw|drawn|tied|abandoned|no result)\b/i.test(match.status) ? 'result' : match.score.length ? 'live' : 'upcoming');

// Provider innings labels look like "Mumbai Inning 1" but can name both teams ("A,B Inning 1"),
// so unambiguous labels are assigned first and the rest go to whichever team still has none.
function assignInnings(score, teams) {
  const byTeam = new Map(teams.map(team => [team.name, []]));
  const loose = [];
  const labelled = score.map(innings => {
    const names = innings.inning.toLowerCase().replace(/\s*inning.*$/, '').split(',').map(name => name.trim());
    return { innings, candidates: teams.filter(team => names.includes(team.name.toLowerCase())) };
  });
  for (const { innings, candidates } of [...labelled].sort((a, b) => a.candidates.length - b.candidates.length)) {
    const team = candidates.find(item => !byTeam.get(item.name).length) || candidates[0];
    if (team) byTeam.get(team.name).push(innings); else loose.push(innings);
  }
  return { byTeam, loose };
}

export function MatchCard({ match }) {
  const state = stateOf(match);
  const teams = match.teamInfo?.length ? match.teamInfo : (match.teams || []).map(name => ({ name }));
  const { byTeam, loose } = assignInnings(match.score, teams);
  return (
    <Link className="match-card" to={`/real-match/${encodeURIComponent(match.id)}`}>
      <div className="card-top">
        <span>{match.matchType.toUpperCase()}{match.date ? ` · ${new Date(match.date).toLocaleDateString([], { day: 'numeric', month: 'short' })}` : ''}</span>
        <span className={`state-pill ${state}`}>{state === 'live' ? 'LIVE' : state === 'result' ? 'RESULT' : 'UPCOMING'}</span>
      </div>
      <p className="card-title">{match.name}</p>
      {teams.map(team => (
        <div className="team-row" key={team.name}>
          {team.logo ? <img className="team-logo" src={team.logo} alt="" loading="lazy" /> : <span className="team-logo">{initials(team.name)}</span>}
          <strong>{team.name}</strong>
          <span className="card-score">{byTeam.get(team.name).map((innings, i) => <b key={i}>{innings.runs}/{innings.wickets} <small>({innings.overs})</small></b>)}</span>
        </div>
      ))}
      {/* Unrecognised labels are still shown rather than dropped. */}
      {loose.map((innings, i) => <p className="loose-score" key={i}>{innings.inning}: <b>{innings.runs}/{innings.wickets}</b> ({innings.overs})</p>)}
      <p className={`card-status ${state}`}>{match.status}</p>
    </Link>
  );
}

function RealScores() {
  const [matches, setMatches] = useState([]);
  const [status, setStatus] = useState('loading');
  const [checkedAt, setCheckedAt] = useState(null);
  const [filter, setFilter] = useState('all');
  const [shown, setShown] = useState(PAGE_SIZE);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await api.get('/provider/matches');
        if (!active) return;
        setMatches(data.matches || []);
        setCheckedAt(data.checkedAt);
        setStatus(data.configured ? 'ready' : 'unconfigured');
      } catch { if (active) setStatus(current => (current === 'ready' ? current : 'error')); }
    };
    load();
    const timer = setInterval(load, 5 * 60_000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const count = key => (key === 'all' ? matches.length : matches.filter(match => stateOf(match) === key).length);
  const visible = matches.filter(match => filter === 'all' || stateOf(match) === filter);

  return (
    <section className="real-scores">
      <div className="section-head">
        <h1>Real cricket scores</h1>
        {checkedAt && <small>Updated {new Date(checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>}
      </div>
      <div className="chips" role="group" aria-label="Filter matches">
        {FILTERS.map(([key, label]) => (
          <button type="button" key={key} className={filter === key ? 'selected' : ''} aria-pressed={filter === key} onClick={() => { setFilter(key); setShown(PAGE_SIZE); }}>
            {label} <span>{count(key)}</span>
          </button>
        ))}
      </div>
      {status === 'loading' && <div className="empty" aria-busy="true">Loading matches…</div>}
      {status === 'unconfigured' && <div className="notice">Real scores are off: add <code>CRICKET_DATA_API_KEY</code> to the server environment.</div>}
      {status === 'error' && <div className="notice">Real scores are unavailable right now. The provider may have reached its daily request limit.</div>}
      {status === 'ready' && !visible.length && <div className="empty">No matches in this list right now.</div>}
      <div className="card-grid">{visible.slice(0, shown).map(match => <MatchCard key={match.id} match={match} />)}</div>
      {visible.length > shown && <button type="button" className="show-more" onClick={() => setShown(value => value + PAGE_SIZE)}>Show more matches</button>}
      <p className="footnote">Scores from CricketData. They are periodic snapshots and can lag live play.</p>
    </section>
  );
}

export default function Home() {
  const { match, connected, balls, error } = useMatch();
  return (
    <Page className="home">
      {error && <div className="notice" role="status">{error}</div>}
      <aside className="demo-panel">
        <div className="scoreboard">
          <div className="scoreboard-head">
            <div><span className="kicker">THE SIMULATOR</span><SourceBadge /></div>
            <Connection connected={connected} />
          </div>
          <Score state={match?.state} />
          <Balls balls={balls} />
          <Link className="cta" to="/match/demo">Open match centre</Link>
        </div>
        <ul className="perks">
          <li><Link to="/match/demo?tab=predict">Predict the next over</Link></li>
          <li><Link to="/match/demo?tab=leaderboard">Fan leaderboard</Link></li>
          <li><Link to="/match/demo?tab=fan-chat">Join the fan chat</Link></li>
        </ul>
      </aside>
      <RealScores />
    </Page>
  );
}
