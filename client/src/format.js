export const overs = balls => `${Math.floor(balls / 6)}.${balls % 6}`;
export const rate = (runs, balls) => (balls ? (runs * 6 / balls).toFixed(2) : '0.00');
export const ballLabel = ball => {
  if (ball.wicket) return 'W';
  if (ball.legal) return String(ball.totalRuns);
  return `${ball.totalRuns}${ball.extraType === 'no-ball' ? 'nb' : 'wd'}`;
};
export const ballClass = ball => (ball.wicket ? 'wicket' : ball.batRuns >= 4 ? 'boundary' : '');
// Newest first, one entry per sequence number.
export const mergeBalls = (current, incoming, limit = 60) => {
  const bySeq = new Map(current.map(ball => [ball.seq, ball]));
  for (const ball of incoming) bySeq.set(ball.seq, ball);
  return [...bySeq.values()].sort((a, b) => b.seq - a.seq).slice(0, limit);
};
