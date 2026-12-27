import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app, signupUserData } from '../src/index.js';
describe('HTTP contract',()=>{it('reports process health without leaking database details',async()=>{const r=await request(app).get('/api/health');expect([200,503]).toContain(r.status);expect(r.body.status).toMatch(/^(ok|unavailable)$/);});it('rejects unauthenticated admin access',async()=>{const r=await request(app).post('/api/matches/demo/simulate');expect(r.status).toBe(401);});it('validates signup input',async()=>{const r=await request(app).post('/api/auth/signup').send({email:'nope',password:'x',name:''});expect(r.status).toBe(400);});});
describe('provider match route',()=>{it('rejects an empty provider id before any network request',async()=>{const r=await request(app).get('/api/provider/matches/%20');expect(r.status).toBe(400);expect(r.body.error).toBe('Match ID is required');});});
describe('signup Prisma payload',()=>{it('stores only passwordHash and never passes plaintext password to Prisma',()=>{const data=signupUserData({email:'Fan@Example.com',name:'Cricket Fan',password:'plaintext-secret'},'bcrypt-hash');expect(data).toEqual({email:'fan@example.com',name:'Cricket Fan',passwordHash:'bcrypt-hash',role:'fan'});expect(data).not.toHaveProperty('password');});});

import { answerQuestion, INSUFFICIENT } from '../src/services/ask.js';
import { toScorecard } from '../src/services/cricket-provider.js';
import { buildInnings } from '../src/services/scorecard.js';
const chase={innings:2,target:150,runs:100,wickets:3,legalBalls:80,battingTeam:'Harbour Hawks',batters:['A','B'],bowlerId:'C',partnership:12};
describe('ask answers',()=>{it('answers the chase, not the score, for "runs required"',()=>expect(answerQuestion('How many runs required?',chase)).toBe('Harbour Hawks need 50 runs from 40 balls.'));it('answers the over question before the generic runs one',()=>expect(answerQuestion('runs this over?',chase,7)).toContain('7 runs'));it('declines unrelated questions',()=>expect(answerQuestion('Who will win the toss?',{...chase})).toBe(INSUFFICIENT));});
describe('provider scorecard',()=>{it('flattens the provider object shape into names and numbers',()=>{const [inn]=toScorecard({scorecard:[{inning:'A Inning 1',batting:[{batsman:{name:'X'},r:4,b:2}],bowling:[{bowler:{name:'Y'},o:2,w:1,r:9}]}]});expect(inn.batting[0]).toMatchObject({name:'X',runs:4,balls:2,dismissal:'not out'});expect(inn.bowling[0]).toMatchObject({name:'Y',wickets:1});});});
describe('simulated scorecard',()=>{it('does not count a wide as a ball faced',()=>{const inn=buildInnings({number:1,balls:[{batterId:'A',bowlerId:'B',batRuns:0,extras:1,totalRuns:1,extraType:'wide',legal:false,wicket:false,overNumber:0}]});expect(inn.batting[0].balls).toBe(0);expect(inn.runs).toBe(1);expect(inn.extras).toBe(1);});});

import { toMatch, sortMatches } from '../src/services/cricket-provider.js';
describe('provider match list',()=>{const row=(id,extra)=>toMatch({id,teams:['A','B'],...extra});it('classifies and lists live matches first',()=>{const list=sortMatches([row('1',{status:'Match starts at 9'}),row('2',{matchStarted:true,matchEnded:true,status:'A won by 2 runs'}),row('3',{matchStarted:true,status:'A opt to bat'}),row('3',{matchStarted:true,status:'A opt to bat'})]);expect(list.map(m=>[m.id,m.state])).toEqual([['3','live'],['2','result'],['1','upcoming']]);});it('only accepts badge images from the provider host',()=>{const m=row('4',{teamInfo:[{name:'A',shortname:'AA',img:'https://g.cricapi.com/a.webp'},{name:'B',img:'https://evil.example/x.png'}]});expect(m.teamInfo[0].logo).toBe('https://g.cricapi.com/a.webp');expect(m.teamInfo[1].logo).toBeNull();});});

import { afterEach, beforeEach, vi } from 'vitest';
import { currentMatches, matchDetails, resetProviderCache, useStore } from '../src/services/cricket-provider.js';
describe('provider quota saver', () => {
  const MIN = 60_000;
  let calls, rows, hits, failing, saved;
  const store = { load: async key => saved.get(key) || null, save: async (key, entry) => { saved.set(key, entry); } };
  const advance = minutes => vi.setSystemTime(Date.now() + minutes * MIN);
  beforeEach(() => {
    resetProviderCache(); calls = []; saved = new Map(); hits = 1; failing = false;
    rows = [{ id: 'm1', teams: ['A', 'B'], matchStarted: true, status: 'A opt to bat' }];
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-27T06:00:00Z'));
    vi.stubEnv('CRICKET_DATA_API_KEY', 'test'); vi.stubEnv('CRICKET_DATA_CACHE_MS', '');
    vi.stubGlobal('fetch', async url => {
      const resource = url.pathname.split('/').pop(); calls.push(resource);
      const body = failing ? { status: 'failure', reason: 'hits today exceeded hits limit' }
        : { status: 'success', info: { hitsToday: hits, hitsLimit: 100 }, data: resource === 'currentMatches' ? rows : resource === 'match_squad' ? [{ teamName: 'A', players: [] }] : { id: 'm1', name: 'A v B', scorecard: [] } };
      return { ok: true, json: async () => body };
    });
    useStore(store);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); resetProviderCache(); });

  it('shares one request between visitors and waits 20 minutes while live', async () => {
    await Promise.all([currentMatches(), currentMatches(), currentMatches()]);
    advance(19); await currentMatches();
    expect(calls).toHaveLength(1);
    advance(2); await currentMatches();
    expect(calls).toHaveLength(2);
  });
  it('refreshes hourly when nothing is live', async () => {
    rows = [{ id: 'm1', teams: ['A', 'B'], matchEnded: true, status: 'A won' }];
    await currentMatches(); advance(59); await currentMatches();
    expect(calls).toHaveLength(1);
  });
  it('slows down when most of the daily requests are used', async () => {
    hits = 80; await currentMatches(); advance(30); await currentMatches();
    expect(calls).toHaveLength(1);
  });
  it('reuses the saved copy after a restart', async () => {
    await currentMatches(); resetProviderCache(); useStore(store);
    expect((await currentMatches()).matches).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });
  it('serves the old list and stops calling once the quota is exhausted', async () => {
    await currentMatches(); failing = true; advance(21);
    expect((await currentMatches()).matches).toHaveLength(1);
    advance(30); await currentMatches();
    expect(calls).toHaveLength(2);
  });
  it('keeps a finished scorecard for a day', async () => {
    rows = [{ id: 'm1', teams: ['A', 'B'], matchEnded: true, status: 'A won' }];
    await matchDetails('m1'); const used = calls.length;
    advance(23 * 60); await matchDetails('m1');
    expect(calls).toHaveLength(used);
  });
  it('does not ask for the squad again when refreshing a live match', async () => {
    await matchDetails('m1'); advance(21); await matchDetails('m1');
    expect(calls.filter(name => name === 'match_squad')).toHaveLength(1);
    expect(calls.filter(name => name === 'match_scorecard')).toHaveLength(2);
  });
  it('still works when the database table is missing', async () => {
    useStore({ load: async () => { throw new Error('P2021'); }, save: async () => { throw new Error('P2021'); } });
    expect((await currentMatches()).matches).toHaveLength(1);
  });
});

import { googleSignIn, mayEmail } from '../src/routes/auth.js';
describe('account safety', () => {
  const fakePrisma = existing => ({ user: { findUnique: async () => existing, create: async ({ data }) => ({ id: 'new', ...data }), update: async ({ data }) => ({ ...existing, ...data }) } });
  it('creates a verified account on first Google sign-in', async () => {
    expect(await googleSignIn(fakePrisma(null), { email: 'A@x.com', name: 'A' })).toMatchObject({ email: 'a@x.com', emailVerified: true, role: 'fan' });
  });
  it('discards the password of an unverified account when Google proves the owner', async () => {
    const user = await googleSignIn(fakePrisma({ id: 'u', passwordHash: 'attacker', emailVerified: false }), { email: 'a@x.com' });
    expect(user.passwordHash).not.toBe('attacker');
    expect(user.sessionVersion).toEqual({ increment: 1 });
  });
  it('leaves a verified account unchanged', async () => {
    const existing = { id: 'u', passwordHash: 'mine', emailVerified: true };
    expect(await googleSignIn(fakePrisma(existing), { email: 'a@x.com' })).toBe(existing);
  });
  it('limits mail to one a minute and five an hour per address', () => {
    expect(mayEmail('z@x.com', 0)).toBe(true);
    expect(mayEmail('z@x.com', 30_000)).toBe(false);
    for (let minute = 2; minute <= 8; minute += 2) expect(mayEmail('z@x.com', minute * 60_000)).toBe(true);
    expect(mayEmail('z@x.com', 10 * 60_000)).toBe(false);
  });
});
