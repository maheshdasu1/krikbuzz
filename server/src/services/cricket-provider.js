// CricketData's free plan allows 100 requests a day, so every response is cached (in the database
// when a store is set) and refreshed only as often as the match actually needs.
const API = 'https://api.cricapi.com/v1';
const PAGE = 25;
const MAX_PAGES = 4;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const ORDER = { live: 0, result: 1, upcoming: 2 };

// CRICKET_DATA_CACHE_MS is the refresh interval while a match is live.
const liveTtl = () => Math.max(MINUTE, Number(process.env.CRICKET_DATA_CACHE_MS) || 20 * MINUTE);
const idleTtl = () => Math.max(HOUR, liveTtl() * 3);
const OLDER_TTL = 6 * HOUR;
const FINISHED_TTL = 24 * HOUR;

let store = null;
const memory = new Map();
const inflight = new Map();
const retryAfter = new Map();
let usage = null;

export function useStore(next) { store = next; }
export function resetProviderCache() { memory.clear(); inflight.clear(); retryAfter.clear(); usage = null; store = null; }

// The store is optional: if the database or its table is unavailable, memory still works.
async function read(key) {
  if (memory.has(key)) return memory.get(key);
  const saved = await store?.load(key).catch(() => null);
  if (saved) remember(key, saved);
  return saved || null;
}
function remember(key, entry) {
  if (memory.size >= 200) memory.delete(memory.keys().next().value);
  memory.set(key, entry);
}
async function write(key, data) {
  const entry = { data, at: Date.now() };
  remember(key, entry);
  await store?.save(key, entry).catch(() => {});
  return entry;
}

// Visitors arriving together share one provider request.
function once(key, task) {
  if (!inflight.has(key)) inflight.set(key, task().finally(() => inflight.delete(key)));
  return inflight.get(key);
}

// Failed calls can count against the quota too, so wait before retrying.
const blocked = key => Date.now() < Math.max(retryAfter.get(key) || 0, retryAfter.get('quota') || 0);
function backOff(key, error) {
  if (/hits|limit|quota/i.test(error.message)) retryAfter.set('quota', Date.now() + HOUR);
  if (retryAfter.size >= 200) retryAfter.delete(retryAfter.keys().next().value);
  retryAfter.set(key, Date.now() + 5 * MINUTE);
}

// Past 70% of the day's requests, refresh half as often so scorecards still have some left.
function budgetFactor() {
  const today = new Date().toISOString().slice(0, 10);
  return usage?.day === today && usage.hitsToday >= usage.hitsLimit * 0.7 ? 2 : 1;
}

async function request(resource, params = {}) {
  const url = new URL(`${API}/${resource}`);
  url.searchParams.set('apikey', process.env.CRICKET_DATA_API_KEY);
  url.searchParams.set('offset', '0');
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`Cricket provider returned HTTP ${response.status}`);
  const body = await response.json();
  if (body.info?.hitsLimit) usage = { day: new Date().toISOString().slice(0, 10), hitsToday: body.info.hitsToday, hitsLimit: body.info.hitsLimit };
  if (body.status !== 'success' || !body.data) throw new Error(body.reason || 'Cricket provider response was not successful');
  return body;
}

export const sortMatches = matches => [...new Map(matches.map(match => [match.id, match])).values()]
  .sort((a, b) => ORDER[a.state] - ORDER[b.state]);

// Page one holds the newest fixtures; later pages change slowly and are refreshed rarely.
async function refreshList() {
  const first = await request('currentMatches');
  const list = await write('list', first.data.map(toMatch));
  const total = Math.min(Number(first.info?.totalRows) || 0, PAGE * MAX_PAGES);
  const older = await read('older');
  if (total > PAGE && (!older || Date.now() - older.at >= OLDER_TTL)) {
    const offsets = Array.from({ length: Math.ceil(total / PAGE) - 1 }, (_, i) => (i + 1) * PAGE);
    const pages = await Promise.allSettled(offsets.map(offset => request('currentMatches', { offset })));
    const rows = pages.flatMap(page => (page.status === 'fulfilled' ? page.value.data.map(toMatch) : []));
    if (rows.length) await write('older', rows);
  }
  return list;
}

export async function currentMatches() {
  if (!process.env.CRICKET_DATA_API_KEY) return { configured: false, matches: [], checkedAt: null };
  let list = await read('list');
  const hasLive = list?.data.some(match => match.state === 'live');
  const maxAge = (hasLive ? liveTtl() : idleTtl()) * budgetFactor();
  if (!list || Date.now() - list.at >= maxAge) {
    try {
      if (blocked('list')) throw new Error('Cricket provider is temporarily unavailable');
      list = await once('list', refreshList);
    } catch (error) {
      if (!blocked('list')) backOff('list', error);
      // Serve the last good snapshot (its timestamp stays honest) rather than an empty board.
      if (!list) throw error;
    }
  }
  const older = await read('older');
  return { configured: true, matches: sortMatches([...list.data, ...(older?.data || [])]), checkedAt: new Date(list.at).toISOString() };
}

export function matchState(match) {
  if (match.matchEnded || /\b(won|draw|drawn|tied|abandoned|no result)\b/i.test(match.status || '')) return 'result';
  return match.matchStarted || match.score?.length ? 'live' : 'upcoming';
}

export function toMatch(match) {
  const teams = Array.isArray(match.teams) ? match.teams.map(String) : [];
  return {
    id: String(match.id),
    name: String(match.name || teams.join(' vs ')),
    matchType: String(match.matchType || ''),
    status: String(match.status || ''),
    state: matchState(match),
    venue: String(match.venue || ''),
    date: match.date || null,
    startsAt: match.dateTimeGMT ? `${match.dateTimeGMT}Z` : null,
    teams,
    teamInfo: teams.map(team => {
      const info = match.teamInfo?.find(item => item.name === team);
      return { name: team, short: String(info?.shortname || ''), logo: /^https:\/\/[a-z]\.cricapi\.com\//.test(info?.img || '') && !info.img.includes('icon512') ? info.img : null };
    }),
    score: Array.isArray(match.score) ? match.score.map(innings => ({ inning: String(innings.inning || ''), runs: Number(innings.r || 0), wickets: Number(innings.w || 0), overs: Number(innings.o || 0) })) : [],
  };
}

const name = value => String((typeof value === 'object' ? value?.name : value) || 'Player');

export function toScorecard(data) {
  if (!Array.isArray(data?.scorecard)) return null;
  return data.scorecard.map(innings => ({
    inning: String(innings.inning || ''),
    batting: (innings.batting || []).map(row => ({ name: name(row.batsman), dismissal: String(row['dismissal-text'] || row.dismissal || 'not out'), runs: Number(row.r || 0), balls: Number(row.b || 0), fours: Number(row['4s'] || 0), sixes: Number(row['6s'] || 0) })),
    bowling: (innings.bowling || []).map(row => ({ name: name(row.bowler), overs: Number(row.o || 0), maidens: Number(row.m || 0), runs: Number(row.r || 0), wickets: Number(row.w || 0) })),
  }));
}

async function refreshDetails(id, previous) {
  const keptSquad = previous?.squad?.length ? previous.squad : null;
  const [card, squad, listing] = await Promise.allSettled([
    request('match_scorecard', { id }),
    keptSquad ? Promise.resolve({ data: keptSquad }) : request('match_squad', { id }),
    currentMatches(),
  ]);
  const cardData = card.status === 'fulfilled' ? card.value.data : null;
  const listed = listing.status === 'fulfilled' ? listing.value.matches.find(match => match.id === id) : null;
  const value = {
    id,
    match: listed || (cardData?.name ? toMatch(cardData) : previous?.match || null),
    scorecard: toScorecard(cardData) || previous?.scorecard || null,
    squad: squad.status === 'fulfilled' && Array.isArray(squad.value.data) ? squad.value.data : keptSquad,
  };
  if (!value.match && !value.scorecard && !value.squad?.length) throw card.reason || new Error('Provider detail endpoints unavailable');
  await write(`match:${id}`, value);
  return value;
}

export async function matchDetails(id) {
  if (!process.env.CRICKET_DATA_API_KEY) throw new Error('Cricket provider is not configured');
  const key = `match:${id}`;
  const cached = await read(key);
  // A finished match with a scorecard will not change, so it is kept for a day.
  const finished = cached?.data.match?.state === 'result' && cached.data.scorecard;
  if (cached && Date.now() - cached.at < (finished ? FINISHED_TTL : liveTtl() * budgetFactor())) return cached.data;
  try {
    if (blocked(key)) throw new Error('Cricket provider is temporarily unavailable');
    return await once(key, () => refreshDetails(id, cached?.data));
  } catch (error) {
    if (!blocked(key)) backOff(key, error);
    if (cached) return cached.data;
    throw error;
  }
}
