// Fictional squads for the simulated demo match.
export const TEAMS = {
  'Metro Strikers': {
    id: 'metro', shortName: 'MTS',
    players: ['Rohan Mehta', 'Dev Patel', 'Ishan Kapoor', 'Arjun Rao', 'Vikram Sen', 'Kunal Bose', 'Farhan Ali', 'Nikhil Iyer', 'Sameer Khan', 'Aditya Nair', 'Pranav Das'],
    bowlers: ['Nikhil Iyer', 'Sameer Khan', 'Aditya Nair', 'Pranav Das', 'Farhan Ali'],
  },
  'Harbour Hawks': {
    id: 'harbour', shortName: 'HBH',
    players: ['Amir Shah', 'Noah Reed', 'Liam Jones', 'Kabir Singh', 'Owen Clarke', 'Ethan Brooks', 'Zane Cooper', 'Marcus Hill', 'Ravi Menon', 'Lucas Grant', 'Imran Yusuf'],
    bowlers: ['Kabir Singh', 'Marcus Hill', 'Ravi Menon', 'Lucas Grant', 'Imran Yusuf'],
  },
};

const [HOME, AWAY] = Object.keys(TEAMS);

export function inningsStart({ innings, cycle, inningsId, target = null }) {
  const battingTeam = innings === 1 ? HOME : AWAY;
  const bowlingTeam = innings === 1 ? AWAY : HOME;
  const lineup = TEAMS[battingTeam].players;
  const bowlers = TEAMS[bowlingTeam].bowlers;
  return { innings, cycle, inningsId, target, battingTeam, bowlingTeam, lineup, bowlers, bowlerId: bowlers[0], bowlerIndex: 0, batters: lineup.slice(0, 2), out: [], striker: 0, partnership: 0, legalBalls: 0, runs: 0, wickets: 0, runRate: 0, requiredRunRate: null, lastWicket: null, complete: false, overStarted: false };
}

// Keeps a stored state consistent with the squads (older rows carried the wrong team's lineup).
export function withSquads(state) {
  const batting = TEAMS[state.battingTeam];
  const bowling = TEAMS[state.bowlingTeam];
  if (!batting || !bowling) return state;
  const bowlerId = bowling.bowlers.includes(state.bowlerId) ? state.bowlerId : bowling.bowlers[(state.bowlerIndex || 0) % bowling.bowlers.length];
  return { ...state, lineup: batting.players, bowlers: bowling.bowlers, bowlerId };
}
