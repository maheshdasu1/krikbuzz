import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, errorText } from '../api';
import { Page } from '../components';
import { MatchCard } from './Home';

export default function RealMatch() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const load = () => api.get(`/provider/matches/${encodeURIComponent(id)}`)
      .then(response => { if (active) { setData(response.data); setError(''); } })
      .catch(failure => { if (active) setError(errorText(failure, 'Provider match details unavailable.')); });
    load();
    const timer = setInterval(load, 5 * 60_000);
    return () => { active = false; clearInterval(timer); };
  }, [id]);
  const match = data?.match;

  return (
    <Page>
      <Link to="/" className="back">← ALL MATCHES</Link>
      {error && <div className="notice" role="alert">{error}</div>}
      {!data && !error && <div className="empty" aria-busy="true">Loading provider data…</div>}
      {data && (
        <>
          {match ? <div className="detail-head"><MatchCard match={match} />{match.venue && <p className="footnote">{match.venue}</p>}</div> : <h1>Match details</h1>}
          <div className="provider-detail-grid">
            <section className="provider-detail-card">
              <h2>Scorecard</h2>
              {data.scorecard?.length ? data.scorecard.map((innings, index) => (
                <article className="innings-card" key={index}>
                  <header><h3>{innings.inning || `Innings ${index + 1}`}</h3></header>
                  <table className="score-table">
                    <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th></tr></thead>
                    <tbody>{innings.batting.map((player, i) => <tr key={i}><td>{player.name}<small>{player.dismissal}</small></td><td><b>{player.runs}</b></td><td>{player.balls}</td><td>{player.fours}</td><td>{player.sixes}</td></tr>)}</tbody>
                  </table>
                  <table className="score-table">
                    <thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th></tr></thead>
                    <tbody>{innings.bowling.map((player, i) => <tr key={i}><td>{player.name}</td><td>{player.overs}</td><td>{player.maidens}</td><td>{player.runs}</td><td><b>{player.wickets}</b></td></tr>)}</tbody>
                  </table>
                </article>
              )) : <div className="empty">The provider did not return a detailed scorecard for this match.</div>}
            </section>
            <section className="provider-detail-card">
              <h2>Squads</h2>
              {data.squad?.length ? data.squad.map((team, index) => (
                <article className="squad-team" key={index}>
                  <b>{team.teamName || team.name || `Team ${index + 1}`}</b>
                  <span>{(team.players || []).map(player => (typeof player === 'string' ? player : player.name)).filter(Boolean).join(' · ') || 'Squad list unavailable'}</span>
                </article>
              )) : <div className="empty">Squads are not available for this match.</div>}
            </section>
          </div>
          <p className="footnote">Provider-backed snapshot, cached to respect the API quota.</p>
        </>
      )}
    </Page>
  );
}
