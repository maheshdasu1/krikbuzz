const outcomes = [
  { batRuns: 0, legal: true, weight: 30 }, { batRuns: 1, legal: true, weight: 27 },
  { batRuns: 2, legal: true, weight: 11 }, { batRuns: 3, legal: true, weight: 1 },
  { batRuns: 4, legal: true, weight: 13 }, { batRuns: 6, legal: true, weight: 7 },
  { batRuns: 0, extras: 1, extraType: 'wide', legal: false, weight: 5 },
  { batRuns: 0, extras: 1, extraType: 'no-ball', legal: false, weight: 3 },
  { batRuns: 0, legal: true, wicket: true, wicketType: 'bowled', weight: 3 },
];
export function weightedOutcome(random = Math.random) {
  const total = outcomes.reduce((sum, item) => sum + item.weight, 0);
  let roll = random() * total;
  for (const item of outcomes) { roll -= item.weight; if (roll < 0) return { extras: 0, ...item }; }
  return { extras: 0, ...outcomes[0] };
}
export const overs = balls => `${Math.floor(balls / 6)}.${balls % 6}`;
export const runRate = (runs, legalBalls) => legalBalls ? Number((runs * 6 / legalBalls).toFixed(2)) : 0;
export function nextDelivery(state, outcome, seq) {
  const striker = state.striker ?? 0;
  const legalBalls = state.legalBalls + Number(outcome.legal);
  const totalRuns = outcome.batRuns + (outcome.extras || 0);
  const next = { ...state, legalBalls, runs: state.runs + totalRuns, wickets: state.wickets + Number(Boolean(outcome.wicket)), partnership: (state.partnership || 0) + totalRuns, striker: striker ^ (outcome.legal ? totalRuns % 2 : 0), seq };
  if (outcome.wicket) {
    next.lastWicket = { batter: state.batters[striker], score: state.runs + totalRuns, over: overs(legalBalls) };
    next.partnership = 0;
    next.out = [...(state.out || []), state.batters[striker]];
    const incoming = state.lineup?.find(player => !state.batters.includes(player) && !next.out.includes(player));
    if (next.wickets < 10 && incoming) { next.batters = [...state.batters]; next.batters[striker] = incoming; }
  }
  // Over finished: ends change and the next bowler takes the ball.
  if (outcome.legal && legalBalls % 6 === 0) {
    next.striker ^= 1;
    if (state.bowlers?.length) {
      next.bowlerIndex = ((state.bowlerIndex || 0) + 1) % state.bowlers.length;
      next.bowlerId = state.bowlers[next.bowlerIndex];
    }
  }
  next.overStarted = !(outcome.legal && legalBalls % 6 === 0);
  next.complete = next.legalBalls >= 120 || next.wickets >= 10 || (state.innings === 2 && next.runs >= state.target);
  next.runRate = runRate(next.runs, next.legalBalls);
  next.requiredRunRate = state.innings === 2 && 120 > next.legalBalls ? runRate(Math.max(0, state.target - next.runs), 120 - next.legalBalls) : null;
  return next;
}
export function seededRandom(seed) { let value = seed >>> 0; return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 0x100000000; }; }
