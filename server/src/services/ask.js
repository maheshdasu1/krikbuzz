export const INSUFFICIENT = 'The available match data does not contain enough information to answer that question.';
const oversText = balls => `${Math.floor(balls / 6)}.${balls % 6}`;

// Deterministic answers only. Order matters: specific phrases are checked before the generic "runs/score".
export function answerQuestion(question, state, overRuns = 0) {
  const q = question.toLowerCase();
  if (/required|need|to win|target|chase/.test(q)) {
    if (state.innings !== 2) return 'A chase has not started.';
    return `${state.battingTeam} need ${Math.max(0, state.target - state.runs)} runs from ${Math.max(0, 120 - state.legalBalls)} balls.`;
  }
  if (/run ?rate|crr/.test(q)) return `The current run rate is ${state.legalBalls ? (state.runs * 6 / state.legalBalls).toFixed(2) : '0.00'}.`;
  if (/(last|this|current) over/.test(q)) return `The latest over has ${overRuns} run${overRuns === 1 ? '' : 's'} so far.`;
  if (/batter|batting|batsman|batsmen|crease/.test(q)) return `Current batters are ${(state.batters || []).join(' and ')}.`;
  if (/bowler|bowling/.test(q)) return `${state.bowlerId} is bowling.`;
  if (/partnership/.test(q)) return `The current partnership is ${state.partnership} runs.`;
  if (/wicket/.test(q)) return `${state.battingTeam} have lost ${state.wickets} wicket${state.wickets === 1 ? '' : 's'}.`;
  if (/score|runs/.test(q)) return `${state.battingTeam} are ${state.runs}/${state.wickets} after ${oversText(state.legalBalls)} overs.`;
  return INSUFFICIENT;
}
