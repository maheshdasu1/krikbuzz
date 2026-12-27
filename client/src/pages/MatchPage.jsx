import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Balls, Connection, Page, Score, SourceBadge } from '../components';
import { AskTab, ChatTab, LeaderboardTab, LiveTab, PredictTab, ScorecardTab, StatsTab } from '../match/tabs';
import { useMatch } from '../useMatch';

const TABS = ['Live', 'Scorecard', 'Stats', 'Predict', 'Leaderboard', 'Fan chat', 'Ask'];
const slug = name => name.toLowerCase().replace(' ', '-');

export default function MatchPage() {
  const { id } = useParams();
  const { match, connected, balls, error, live } = useMatch(id);
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(name => slug(name) === params.get('tab')) || 'Live';
  const state = match?.state;
  // Refresh tables when an over completes, a wicket falls or the innings changes.
  const version = state ? `${state.cycle}-${state.innings}-${Math.floor(state.legalBalls / 6)}-${state.wickets}` : '';

  return (
    <Page>
      <Link className="back" to="/">← ALL MATCHES</Link>
      {error && <div className="site-alert" role="status">{error}</div>}
      <section className="scoreboard">
        <div className="scoreboard-head">
          <div><span className="kicker">T20 · CYCLE {state?.cycle || 1}</span><SourceBadge /></div>
          <Connection connected={connected} />
        </div>
        <Score state={state} />
        <Balls balls={balls} />
      </section>

      <div className="tabs" role="tablist" aria-label="Match sections">
        {TABS.map(name => (
          <button type="button" role="tab" key={name} aria-selected={tab === name} className={tab === name ? 'selected' : ''} onClick={() => setParams(name === 'Live' ? {} : { tab: slug(name) }, { replace: true })}>{name}</button>
        ))}
      </div>

      <div className="match-grid">
        <section className="match-content" role="tabpanel">
          <div className="content-heading"><h2>{tab === 'Live' ? 'Ball by ball' : tab}</h2></div>
          {tab === 'Live' && <LiveTab balls={balls} />}
          {tab === 'Scorecard' && <ScorecardTab matchId={id} version={version} />}
          {tab === 'Stats' && <StatsTab matchId={id} version={version} />}
          {tab === 'Predict' && <PredictTab matchId={id} state={state} />}
          {tab === 'Leaderboard' && <LeaderboardTab matchId={id} live={live.leaderboard} />}
          {tab === 'Fan chat' && <ChatTab matchId={id} incoming={live.chat} />}
          {tab === 'Ask' && <AskTab matchId={id} />}
        </section>
        <aside className="match-aside">
          <h3>Match info</h3>
          <dl>
            <dt>Format</dt><dd>20 overs a side</dd>
            {state?.lastWicket && <><dt>Last wicket</dt><dd>{state.lastWicket.batter}, {state.lastWicket.score} in {state.lastWicket.over} ov</dd></>}
            {state?.innings === 2 && <><dt>Target</dt><dd>{state.target}</dd></>}
          </dl>
        </aside>
      </div>
    </Page>
  );
}
