import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorText, getUser } from '../api';
import { ballClass, ballLabel, overs, rate } from '../format';

// Loads a resource and reloads whenever `version` changes.
function useResource(url, version) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => api.get(url)
    .then(response => { setData(response.data); setError(''); })
    .catch(failure => setError(errorText(failure, 'Could not load this section.'))), [url]);
  useEffect(() => { reload(); }, [reload, version]);
  return { data, error, reload };
}

const Status = ({ error, data }) => (error
  ? <div className="notice" role="alert">{error}</div>
  : !data && <div className="empty" aria-busy="true">Loading…</div>);

const SignInPrompt = ({ action }) => (
  <div className="empty"><Link to="/login">Log in</Link> or <Link to="/signup">create a free account</Link> to {action}.</div>
);

export function LiveTab({ balls }) {
  if (!balls.length) return <div className="empty">Waiting for the first delivery.</div>;
  return balls.map(ball => (
    <article className="ball-row" key={ball.seq}>
      <div className={`ball-marker ${ballClass(ball)}`}>{ballLabel(ball)}</div>
      <div>
        <div className="ball-meta">OVER {ball.overNumber}.{ball.deliveryNumber} · {ball.bowlerId} to {ball.batterId}</div>
        <p>{ball.commentary}</p>
      </div>
      <b>{ball.totalRuns}</b>
    </article>
  ));
}

export function ScorecardTab({ matchId, version }) {
  const { data, error } = useResource(`/matches/${matchId}/scorecard`, version);
  if (!data) return <Status error={error} data={data} />;
  if (!data.innings.length) return <div className="empty">No deliveries yet in this match.</div>;
  return data.innings.map(innings => (
    <section className="innings-card" key={innings.number}>
      <header>
        <h3>Innings {innings.number}</h3>
        <strong>{innings.runs}/{innings.wickets} <small>({overs(innings.legalBalls)} ov)</small></strong>
      </header>
      <table className="score-table">
        <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
        <tbody>
          {innings.batting.map(player => (
            <tr key={player.name}>
              <td>{player.name}<small>{player.out ? 'out' : 'not out'}</small></td>
              <td><b>{player.runs}</b></td><td>{player.balls}</td><td>{player.fours}</td><td>{player.sixes}</td>
              <td>{player.balls ? (player.runs * 100 / player.balls).toFixed(0) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="extras">Extras <b>{innings.extras}</b></p>
      <table className="score-table">
        <thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
        <tbody>
          {innings.bowling.map(player => (
            <tr key={player.name}>
              <td>{player.name}</td><td>{overs(player.balls)}</td><td>{player.runs}</td><td><b>{player.wickets}</b></td><td>{rate(player.runs, player.balls)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {innings.highlights.length > 0 && <ul className="highlights">{innings.highlights.map(line => <li key={line}>{line}</li>)}</ul>}
    </section>
  ));
}

export function StatsTab({ matchId, version }) {
  const { data, error } = useResource(`/matches/${matchId}/scorecard`, version);
  if (!data) return <Status error={error} data={data} />;
  if (!data.innings.length) return <div className="empty">Statistics appear after the first delivery.</div>;
  const peak = Math.max(6, ...data.innings.flatMap(innings => innings.overs.map(over => over.runs)));
  return data.innings.map(innings => {
    const boundaries = innings.batting.reduce((total, player) => total + player.fours + player.sixes, 0);
    return (
      <section className="innings-card" key={innings.number}>
        <header><h3>Innings {innings.number}</h3><strong>{innings.runs}/{innings.wickets}</strong></header>
        <div className="stat-grid">
          <div><span>Run rate</span><b>{rate(innings.runs, innings.legalBalls)}</b></div>
          <div><span>Boundaries</span><b>{boundaries}</b></div>
          <div><span>Extras</span><b>{innings.extras}</b></div>
          <div><span>Overs</span><b>{overs(innings.legalBalls)}</b></div>
        </div>
        <p className="muted-copy">Runs per over (red marks a wicket)</p>
        <div className="manhattan" role="img" aria-label={`Runs per over: ${innings.overs.map(over => over.runs).join(', ')}`}>
          {Array.from({ length: 20 }, (_, index) => {
            const over = innings.overs.find(item => item.over === index + 1);
            return (
              <div key={index} title={over ? `Over ${index + 1}: ${over.runs} runs, ${over.wickets} wickets` : `Over ${index + 1}`}>
                <span>{over?.runs ?? ''}</span>
                <i className={over?.wickets ? 'fell' : ''} style={{ height: `${over ? over.runs / peak * 90 : 0}px` }} />
                <small>{index + 1}</small>
              </div>
            );
          })}
        </div>
      </section>
    );
  });
}

const BUCKETS = [['0-5', 'quiet over'], ['6-10', 'steady over'], ['11+', 'big over']];

export function PredictTab({ matchId, state }) {
  const signedIn = Boolean(getUser());
  const [mine, setMine] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const nextOver = state ? Math.floor(state.legalBalls / 6) + (state.overStarted ? 1 : 0) : 0;
  const open = Boolean(state) && !state.complete && nextOver < 20;
  const version = state ? `${state.cycle}-${state.innings}-${Math.floor(state.legalBalls / 6)}` : '';

  const load = useCallback(() => {
    if (signedIn) api.get('/predictions/me').then(response => setMine(response.data)).catch(() => {});
  }, [signedIn]);
  useEffect(() => { load(); }, [load, version]);
  useEffect(() => { setMessage(''); }, [state?.cycle, state?.innings, nextOver]);

  if (!signedIn) return <SignInPrompt action="predict overs and earn points" />;
  const current = mine.find(item => open && item.cycle === state.cycle && item.innings === state.innings && item.over === nextOver);

  const predict = async bucket => {
    setBusy(true);
    setMessage('');
    try {
      await api.post(`/matches/${matchId}/predictions`, { innings: state.innings, over: nextOver, bucket });
      setMessage(`Locked in: ${bucket} runs in over ${nextOver + 1}.`);
      load();
    } catch (failure) {
      setMessage(errorText(failure, 'Prediction failed. Please try again.'));
    } finally { setBusy(false); }
  };

  return (
    <>
      <p className="muted-copy">{open ? `How many runs will be scored in over ${nextOver + 1} of innings ${state.innings}?` : 'Predictions reopen when the next innings starts.'}</p>
      <div className="prediction-options">
        {BUCKETS.map(([bucket, label]) => (
          <button type="button" key={bucket} disabled={!open || busy || Boolean(current)} className={current?.bucket === bucket ? 'picked' : ''} onClick={() => predict(bucket)}>
            <b>{bucket}</b><span>{label}</span>
          </button>
        ))}
      </div>
      {message && <div className="rule-note" role="status">{message}</div>}
      <div className="rule-note">Exact range earns 10 points. The neighbouring range earns 3.</div>
      <div className="prediction-history">
        <h3>Your recent predictions</h3>
        {mine.length ? mine.map(item => (
          <div className="leader-row history" key={item.id}>
            <span>INN {item.innings}</span><div>Over {item.over + 1} · {item.bucket}</div><strong>{item.scored ? `+${item.points}` : 'pending'}</strong>
          </div>
        )) : <p className="muted-copy">No predictions yet.</p>}
      </div>
    </>
  );
}

export function LeaderboardTab({ matchId, live }) {
  const { data, error } = useResource(`/matches/${matchId}/leaderboard`);
  const rows = live || data;
  if (!rows) return <Status error={error} data={data} />;
  if (!rows.length) return <div className="empty">No predictions yet. Make the first one.</div>;
  return rows.map((row, index) => (
    <div className="leader-row" key={row.user?.id || index}>
      <span>#{index + 1}</span><div>{row.user?.name || 'Fan'}</div><small>{row.predictions} picks</small><strong>{row.points} <i>PTS</i></strong>
    </div>
  ));
}

export function ChatTab({ matchId, incoming }) {
  const signedIn = Boolean(getUser());
  const { data, error, reload } = useResource(`/matches/${matchId}/chat`);
  const [text, setText] = useState('');
  const [sendError, setSendError] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef(null);
  const messages = [...new Map([...(data || []), ...incoming].map(item => [item.id, item])).values()];

  useEffect(() => { const timer = setInterval(reload, 20_000); return () => clearInterval(timer); }, [reload]);
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [messages.length]);

  const submit = async event => {
    event.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setSendError('');
    try {
      await api.post(`/matches/${matchId}/chat`, { text });
      setText('');
      reload();
    } catch (failure) {
      setSendError(errorText(failure, 'Message was not sent.'));
    } finally { setBusy(false); }
  };

  return (
    <>
      {!data && <Status error={error} data={data} />}
      {data && (
        <div className="chat-list" ref={list} aria-live="polite">
          {messages.length ? messages.map(item => (
            <div className="chat-message" key={item.id}>
              <span className="chat-avatar">{item.user?.name?.slice(0, 1).toUpperCase()}</span>
              <div>
                <b>{item.user?.name}</b><time>{new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                <p>{item.text}</p>
              </div>
            </div>
          )) : <div className="empty">No messages yet. Start the conversation.</div>}
        </div>
      )}
      {signedIn ? (
        <form className="ask-form" onSubmit={submit}>
          <input value={text} onChange={event => setText(event.target.value)} maxLength="280" placeholder="Say something about the match" aria-label="Chat message" />
          <button disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send'}</button>
        </form>
      ) : <SignInPrompt action="join the chat" />}
      {sendError && <p className="form-error" role="alert">{sendError}</p>}
    </>
  );
}

const SUGGESTIONS = ['What is the current score?', 'Who is batting?', 'What is the run rate?', 'How many runs are required?', 'How many runs in this over?'];

export function AskTab({ matchId }) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);

  const ask = async value => {
    if (value.trim().length < 3 || busy) return;
    setBusy(true);
    let answer;
    try { answer = (await api.post(`/matches/${matchId}/ask`, { question: value })).data.answer; }
    catch (failure) { answer = errorText(failure, 'Could not answer right now.'); }
    setHistory(items => [{ question: value, answer, id: Date.now() }, ...items].slice(0, 10));
    setQuestion('');
    setBusy(false);
  };

  return (
    <>
      <p className="muted-copy">Answers come only from this match's recorded data.</p>
      <form className="ask-form" onSubmit={event => { event.preventDefault(); ask(question); }}>
        <input value={question} onChange={event => setQuestion(event.target.value)} maxLength="500" placeholder="Ask about this match" aria-label="Question" />
        <button disabled={busy || question.trim().length < 3}>{busy ? 'Asking…' : 'Ask'}</button>
      </form>
      <div aria-live="polite">
        {history.map(item => <div className="answer" key={item.id}><small>{item.question}</small><p>{item.answer}</p></div>)}
      </div>
      {SUGGESTIONS.map(item => <button type="button" className="suggested" key={item} onClick={() => ask(item)} disabled={busy}>{item}<span>›</span></button>)}
    </>
  );
}
