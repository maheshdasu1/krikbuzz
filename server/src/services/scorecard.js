// Builds an innings scorecard purely from stored deliveries (ordered by seq).
export function buildInnings(row) {
  const batting = new Map(), bowling = new Map(), overs = new Map();
  let runs = 0, wickets = 0, legalBalls = 0, extras = 0;
  for (const ball of row.balls) {
    const bat = batting.get(ball.batterId) || { name: ball.batterId, runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
    bat.runs += ball.batRuns;
    bat.balls += Number(ball.extraType !== 'wide');
    bat.fours += Number(ball.batRuns === 4);
    bat.sixes += Number(ball.batRuns === 6);
    bat.out ||= ball.wicket;
    batting.set(ball.batterId, bat);
    const bowl = bowling.get(ball.bowlerId) || { name: ball.bowlerId, runs: 0, balls: 0, wickets: 0 };
    bowl.runs += ball.totalRuns;
    bowl.balls += Number(ball.legal);
    bowl.wickets += Number(ball.wicket);
    bowling.set(ball.bowlerId, bowl);
    const over = overs.get(ball.overNumber) || { over: ball.overNumber + 1, runs: 0, wickets: 0 };
    over.runs += ball.totalRuns;
    over.wickets += Number(ball.wicket);
    overs.set(ball.overNumber, over);
    runs += ball.totalRuns; wickets += Number(ball.wicket); legalBalls += Number(ball.legal); extras += ball.extras;
  }
  return { number: row.number, runs, wickets, legalBalls, extras, batting: [...batting.values()], bowling: [...bowling.values()], overs: [...overs.values()] };
}
