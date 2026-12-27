import { useEffect, useState } from 'react';
import { api, errorText, wsOrigin } from './api';
import { mergeBalls } from './format';

export function useMatch(id = 'demo') {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [live, setLive] = useState({ chat: [], leaderboard: null });

  useEffect(() => {
    let active = true, socket, timer, delay = 700, lastSeq = 0;
    const applyState = (state, seq) => setMatch(value => (value && seq >= value.seq ? { ...value, state, seq } : value));

    const load = async () => {
      try {
        const [matches, history] = await Promise.all([api.get('/matches'), api.get(`/matches/${id}/balls?limit=36`)]);
        if (!active) return;
        const found = matches.data.find(item => item.id === id) || null;
        setMatch(value => (!value || !found || found.seq >= value.seq ? found : value));
        setBalls(value => mergeBalls(value, history.data.balls));
        lastSeq = Math.max(lastSeq, history.data.balls.at(-1)?.seq || 0);
        setError(found ? '' : 'The demo match has not been set up yet. Run npm run db:setup.');
      } catch (failure) {
        if (active) setError(errorText(failure, 'Match data temporarily unavailable.'));
      }
    };

    const connect = () => {
      socket = new WebSocket(`${wsOrigin()}/ws?matchId=${id}&since=${lastSeq}`);
      socket.onopen = () => { setConnected(true); delay = 700; };
      socket.onmessage = event => {
        const message = JSON.parse(event.data);
        if (message.type === 'ball') {
          lastSeq = Math.max(lastSeq, message.seq);
          setBalls(value => mergeBalls(value, [message.ball]));
          applyState(message.scoreboard, message.seq);
        } else if (message.type === 'commentary') {
          setBalls(value => value.map(ball => (ball.seq === message.seq ? { ...ball, commentary: message.commentary } : ball)));
        } else if (message.type === 'chat') {
          setLive(value => ({ ...value, chat: [...value.chat, message.message].slice(-50) }));
        } else if (message.type === 'leaderboard') {
          setLive(value => ({ ...value, leaderboard: message.rows }));
        }
      };
      socket.onclose = () => {
        if (!active) return;
        setConnected(false);
        timer = setTimeout(connect, delay);
        delay = Math.min(12_000, delay * 1.8);
      };
    };

    load().finally(() => { if (active) connect(); });
    const refresh = setInterval(load, 15_000);
    return () => { active = false; clearTimeout(timer); clearInterval(refresh); socket?.close(); };
  }, [id]);

  return { match, balls, connected, error, live };
}
