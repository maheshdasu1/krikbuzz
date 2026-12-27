import './env.js';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { WebSocketServer, WebSocket } from 'ws';
import { nextDelivery, weightedOutcome } from './simulator/engine.js';
import { inningsStart, withSquads } from './simulator/teams.js';
import { aiConfigured, commentary as generateCommentary, factualFallback, moderate, naturalAnswer, inningsSummary } from './ai/gemini.js';
import { currentMatches, matchDetails, useStore } from './services/cricket-provider.js';
import { answerQuestion, INSUFFICIENT } from './services/ask.js';
import { buildInnings } from './services/scorecard.js';
import { authRouter, signupUserData } from './routes/auth.js';
import { mailConfigured } from './services/mail.js';

// The Neon serverless driver only talks to Neon hosts; any other Postgres uses Prisma's own driver.
const isNeon = /\.neon\.tech[:/?]/.test(process.env.DATABASE_URL || '');
const adapter = isNeon ? new PrismaNeon({ connectionString: process.env.DATABASE_URL, max: 10 }, { schema: 'public', onPoolError: error => console.error('Neon pool error:', error.message) }) : undefined;
const prisma = new PrismaClient(adapter ? { adapter } : {});

// Keeps real-match responses across restarts, so a restart does not spend the daily API quota again.
if (process.env.NODE_ENV !== 'test') useStore({
  load: async key => { const row = await prisma.providerCache.findUnique({ where: { key } }); return row && { data: row.data, at: row.fetchedAt.getTime() }; },
  save: async (key, { data, at }) => { const fields = { data, fetchedAt: new Date(at) }; await prisma.providerCache.upsert({ where: { key }, update: fields, create: { key, ...fields } }); },
});

const isProduction = process.env.NODE_ENV === 'production';
const JWT = process.env.JWT_SECRET;
if (isProduction && (!JWT || JWT.length < 32)) throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
const jwtSecret = JWT || 'development-only-secret-change-me';
const DB_ERRORS = ['P1000', 'P1001', 'P1017', 'P2021', 'P2022'];
const BUCKETS = ['0-5', '6-10', '11+'];
const REPLAY_LIMIT = 100;
// Predictions repeat every simulator cycle, so the stored innings number also carries the cycle.
const roundKey = (cycle, innings) => cycle * 100 + innings;

const toOrigin = value => { if (!value) return null; try { return new URL(value.includes('://') ? value : `https://${value}`).origin; } catch { return null; } };
const allowedOrigins = new Set([process.env.CLIENT_URL, process.env.PUBLIC_URL, process.env.RENDER_EXTERNAL_URL, ...(isProduction ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'])].map(toOrigin).filter(Boolean));

const app = express();
app.set('trust proxy', 1);
// Team badges come from the cricket provider's image hosts.
// The accounts.google.com entries and the two relaxed headers are what the Google sign-in button needs.
app.use(helmet({
  contentSecurityPolicy: { directives: {
    'img-src': ["'self'", 'data:', 'https://*.cricapi.com'],
    'script-src': ["'self'", 'https://accounts.google.com/gsi/client'],
    'frame-src': ["'self'", 'https://accounts.google.com/gsi/'],
    'connect-src': ["'self'", 'https://accounts.google.com/gsi/'],
  } },
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));
app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)) }));
app.use(express.json({ limit: '32kb' }));

const askLimiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many questions. Try again in a minute.' } });
// Each new match opened costs provider requests, so one visitor cannot drain the quota.
const detailLimiter = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many matches opened. Try again in a minute.' } });
const fail = (res, status, error) => res.status(status).json({ error });
// The session version is bumped by a password reset, which signs out every older token.
async function auth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return fail(res, 401, 'Authentication required');
  let claims;
  try { claims = jwt.verify(token, jwtSecret); } catch { return fail(res, 401, 'Invalid or expired token'); }
  const user = await prisma.user.findUnique({ where: { id: claims.id }, select: { id: true, role: true, sessionVersion: true } });
  if (!user || user.sessionVersion !== (claims.v || 0)) return fail(res, 401, 'Invalid or expired token');
  req.user = user;
  next();
}
const admin = (req, res, next) => (req.user.role === 'admin' ? next() : fail(res, 403, 'Administrator access required'));

const clients = new Map();
const chatLimiter = new Map();
const viewers = matchId => clients.get(matchId)?.size || 0;
function send(socket, event) {
  if (socket.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > 1_000_000) return socket.close(1013, 'Slow consumer');
  socket.send(JSON.stringify(event));
}
function publish(matchId, event) {
  for (const socket of clients.get(matchId) || []) {
    if (socket.replaying) socket.buffer.push(event); else send(socket, event);
  }
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/health/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.match.count();
    res.json({ status: 'ok', database: 'connected', schema: 'ready' });
  } catch (error) {
    const missingSchema = error.code === 'P2021';
    res.status(503).json({ status: 'unavailable', database: missingSchema ? 'connected' : 'unavailable', schema: missingSchema ? 'migration-required' : 'unavailable' });
  }
});

app.use('/api/auth', authRouter({ prisma, jwtSecret, appUrl: toOrigin(process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || process.env.CLIENT_URL) }));

app.get('/api/matches', async (_req, res) => res.json(await prisma.match.findMany({ orderBy: { createdAt: 'desc' } })));
app.get('/api/provider/matches', async (_req, res) => {
  try { res.json(await currentMatches()); }
  catch { res.status(502).json({ configured: true, error: 'Cricket provider request failed. Check key, quota, and provider availability.' }); }
});
app.get('/api/provider/matches/:id', detailLimiter, async (req, res) => {
  if (!req.params.id.trim()) return fail(res, 400, 'Match ID is required');
  if (!/^[\w-]{1,64}$/.test(req.params.id)) return fail(res, 400, 'Invalid match ID');
  try { res.json(await matchDetails(req.params.id)); }
  catch { fail(res, 502, 'Provider match details unavailable. Check provider plan, quota and match ID.'); }
});

app.get('/api/matches/:id/balls', async (req, res) => {
  const limit = Number.parseInt(req.query.limit, 10);
  if (limit > 0) {
    const latest = await prisma.ball.findMany({ where: { matchId: req.params.id }, orderBy: { seq: 'desc' }, take: Math.min(limit, 200) });
    return res.json({ balls: latest.reverse() });
  }
  const since = Math.max(0, Number.parseInt(req.query.since, 10) || 0);
  res.json({ balls: await prisma.ball.findMany({ where: { matchId: req.params.id, seq: { gt: since } }, orderBy: { seq: 'asc' }, take: 2000 }) });
});

app.get('/api/matches/:id/scorecard', async (req, res) => {
  const match = await prisma.match.findUnique({ where: { id: req.params.id } });
  if (!match) return fail(res, 404, 'Match not found');
  const rows = await prisma.innings.findMany({ where: { matchId: match.id, cycle: match.cycle }, orderBy: { number: 'asc' }, include: { balls: { orderBy: { seq: 'asc' } } } });
  const summaries = await prisma.inningsSummary.findMany({ where: { matchId: match.id, innings: { in: rows.map(row => roundKey(match.cycle, row.number)) } } });
  res.json({ state: match.state, innings: rows.map(row => ({ ...buildInnings(row), highlights: summaries.find(item => item.innings === roundKey(match.cycle, row.number))?.highlights || [] })) });
});

app.post('/api/matches/:id/predictions', auth, async (req, res) => {
  const parsed = z.object({ innings: z.number().int().min(1).max(2), over: z.number().int().min(0).max(19), bucket: z.enum(BUCKETS) }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'Invalid prediction');
  const { innings, over, bucket } = parsed.data;
  try {
    const prediction = await prisma.$transaction(async tx => {
      const [match] = await tx.$queryRaw`SELECT id,state,status::text AS status,cycle FROM "Match" WHERE id=${req.params.id} FOR UPDATE`;
      if (!match || match.status !== 'LIVE') throw Object.assign(new Error('Live match not found'), { status: 404 });
      const { state } = match;
      const currentOver = Math.floor(state.legalBalls / 6);
      if (state.complete || innings !== state.innings || over < currentOver || (over === currentOver && state.overStarted)) throw Object.assign(new Error('Prediction window is closed for that over'), { status: 409 });
      return tx.prediction.create({ data: { userId: req.user.id, matchId: match.id, innings: roundKey(state.cycle || match.cycle, innings), over, bucket } });
    });
    res.status(201).json(prediction);
  } catch (error) {
    if (error.code === 'P2002') return fail(res, 409, 'You already predicted that over');
    if (error.status) return fail(res, error.status, error.message);
    throw error;
  }
});

async function leaderboard(matchId) {
  const rows = await prisma.prediction.groupBy({ by: ['userId'], where: { matchId }, _sum: { points: true }, _count: { _all: true } });
  const users = await prisma.user.findMany({ where: { id: { in: rows.map(row => row.userId) } }, select: { id: true, name: true } });
  return rows.map(row => ({ user: users.find(user => user.id === row.userId), points: row._sum.points || 0, predictions: row._count._all })).sort((a, b) => b.points - a.points).slice(0, 50);
}
app.get('/api/matches/:id/leaderboard', async (req, res) => res.json(await leaderboard(req.params.id)));
app.get('/api/predictions/me', auth, async (req, res) => {
  const rows = await prisma.prediction.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 20 });
  res.json(rows.map(row => ({ ...row, cycle: Math.floor(row.innings / 100), innings: row.innings % 100 })));
});

app.get('/api/matches/:id/chat', async (req, res) => {
  const rows = await prisma.chatMessage.findMany({ where: { matchId: req.params.id }, include: { user: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 50 });
  res.json(rows.reverse());
});
app.post('/api/matches/:id/chat', auth, async (req, res) => {
  const parsed = z.object({ text: z.string().trim().min(1).max(280) }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'Message must contain 1-280 characters');
  const now = Date.now();
  const times = (chatLimiter.get(req.user.id) || []).filter(time => now - time < 10_000);
  if (times.length >= 5) return fail(res, 429, 'Chat rate limit: five messages per ten seconds');
  chatLimiter.set(req.user.id, [...times, now]);
  if (!await prisma.match.findUnique({ where: { id: req.params.id }, select: { id: true } })) return fail(res, 404, 'Match not found');
  try {
    if (!(await moderate(parsed.data.text)).approved) return fail(res, 422, 'Message blocked by moderation');
  } catch (error) {
    console.error('moderation unavailable:', error.status || error.message.slice(0, 80));
    return fail(res, 503, 'Chat moderation is unavailable right now. Please try again later.');
  }
  const message = await prisma.chatMessage.create({ data: { matchId: req.params.id, userId: req.user.id, text: parsed.data.text }, include: { user: { select: { name: true } } } });
  publish(req.params.id, { type: 'chat', message });
  res.status(201).json(message);
});

app.post('/api/matches/:id/ask', askLimiter, async (req, res) => {
  const parsed = z.object({ question: z.string().trim().min(3).max(500) }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'Ask a question of at least 3 characters');
  const match = await prisma.match.findUnique({ where: { id: req.params.id } });
  if (!match) return fail(res, 404, 'Match not found');
  const state = match.state;
  const recent = await prisma.ball.findMany({ where: { matchId: match.id, cycle: match.cycle, innings: { number: state.innings } }, orderBy: { seq: 'desc' }, take: 18 });
  const overRuns = recent.filter(ball => ball.overNumber === recent[0].overNumber).reduce((total, ball) => total + ball.totalRuns, 0);
  let answer = answerQuestion(parsed.data.question, state, overRuns);
  if (aiConfigured() && answer !== INSUFFICIENT) {
    try { answer = await naturalAnswer(parsed.data.question, { deterministicAnswer: answer, score: state.runs, wickets: state.wickets, legalBalls: state.legalBalls, runRate: state.runRate, target: state.target, batters: state.batters }); }
    catch { /* keep the deterministic answer */ }
  }
  res.json({ answer });
});

app.get('/api/admin', auth, admin, async (_req, res) => {
  const [matches, users, balls, predictions, chats] = await Promise.all([prisma.match.count(), prisma.user.count(), prisma.ball.count(), prisma.prediction.count(), prisma.chatMessage.count()]);
  res.json({ matches, users, balls, predictions, chats, connections: [...clients.values()].reduce((total, set) => total + set.size, 0), simulator: process.env.SIMULATOR_ENABLED !== 'false', ai: aiConfigured(), email: mailConfigured(), google: Boolean(process.env.GOOGLE_CLIENT_ID), realScores: Boolean(process.env.CRICKET_DATA_API_KEY) });
});
app.post('/api/matches/:id/simulate', auth, admin, async (req, res) => {
  const event = await deliver(req.params.id);
  if (!event) return fail(res, 404, 'Match not found');
  res.json({ status: 'delivery generated', seq: event.seq });
});

app.use('/api', (_req, res) => fail(res, 404, 'Not found'));
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
app.use(express.static(clientDist, { index: false }));
app.get(/.*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
app.use((error, _req, res, _next) => {
  if (error.status >= 400 && error.status < 500) return fail(res, error.status, 'Invalid request');
  if (DB_ERRORS.includes(error.code)) return fail(res, 503, ['P2021', 'P2022'].includes(error.code) ? 'Database schema is not migrated. Run npm run db:setup.' : 'Database is unavailable. Please try again shortly.');
  console.error('request failed:', error.code || error.message);
  fail(res, 500, 'Internal server error');
});

async function deliver(matchId = 'demo') {
  const result = await prisma.$transaction(async tx => {
    const [match] = await tx.$queryRaw`SELECT id,seq,state,cycle FROM "Match" WHERE id=${matchId} FOR UPDATE`;
    if (!match) return null;
    let state = { ...match.state, cycle: match.state.cycle || match.cycle };
    if (state.legalBalls >= 120 || state.wickets >= 10 || (state.innings === 2 && state.runs >= state.target)) {
      state = state.innings === 1
        ? inningsStart({ innings: 2, cycle: state.cycle, inningsId: state.inningsId + 1, target: state.runs + 1 })
        : inningsStart({ innings: 1, cycle: state.cycle + 1, inningsId: state.inningsId + 1 });
    }
    state = withSquads(state);
    const { cycle } = state;
    const outcome = weightedOutcome();
    const { batRuns, extras, extraType, legal, wicket, wicketType } = outcome;
    const totalRuns = batRuns + extras;
    const overNumber = Math.floor(state.legalBalls / 6);
    const seq = match.seq + 1;
    const next = nextDelivery(state, outcome, seq);
    const innings = await tx.innings.upsert({ where: { matchId_cycle_number: { matchId, cycle, number: state.innings } }, update: {}, create: { matchId, cycle, number: state.innings, state } });
    const facts = { batterId: state.batters[state.striker], bowlerId: state.bowlerId, batRuns, extras, extraType, totalRuns, wicket, wicketType, dismissedPlayerId: wicket ? state.batters[state.striker] : null, legal };
    const ball = await tx.ball.create({ data: { ...facts, matchId, cycle, seq, inningsId: innings.id, overNumber, deliveryNumber: state.legalBalls % 6 + 1, legalBalls: next.legalBalls, nonStrikerId: state.batters[1 - state.striker], commentary: factualFallback(facts), snapshot: next } });
    await tx.match.update({ where: { id: matchId }, data: { seq, cycle, state: next } });

    let scored = false;
    if (next.complete || (legal && next.legalBalls % 6 === 0)) {
      const overBalls = await tx.ball.findMany({ where: { matchId, inningsId: innings.id, overNumber } });
      const total = overBalls.reduce((sum, item) => sum + item.totalRuns, 0);
      const actual = total <= 5 ? 0 : total <= 10 ? 1 : 2;
      const where = { matchId, innings: roundKey(cycle, state.innings), over: overNumber, scored: false };
      for (const [index, bucket] of BUCKETS.entries()) {
        const distance = Math.abs(index - actual);
        const { count } = await tx.prediction.updateMany({ where: { ...where, bucket }, data: { points: distance === 0 ? 10 : distance === 1 ? 3 : 0, scored: true } });
        scored ||= count > 0;
      }
    }
    // Overs that will never be bowled (all out or target reached) close with no points.
    if (next.complete) await tx.prediction.updateMany({ where: { matchId, innings: roundKey(cycle, state.innings), scored: false }, data: { points: 0, scored: true } });
    return { event: { type: 'ball', seq, ball, scoreboard: next }, scored, summaryKey: next.complete ? roundKey(cycle, state.innings) : null };
  }, { timeout: 15_000 });
  if (!result) return null;

  const { event, scored, summaryKey } = result;
  publish(matchId, event);
  queueCommentary(event.ball);
  if (scored && viewers(matchId)) leaderboard(matchId).then(rows => publish(matchId, { type: 'leaderboard', rows })).catch(error => console.error('leaderboard:', error.message));
  if (summaryKey && aiConfigured() && viewers(matchId)) writeSummary(matchId, summaryKey, event.scoreboard).catch(error => console.error('summary:', error.status || error.message.slice(0, 80)));
  return event;
}

async function writeSummary(matchId, key, board) {
  const highlights = await inningsSummary({ innings: board.innings, runs: board.runs, wickets: board.wickets, overs: `${Math.floor(board.legalBalls / 6)}.${board.legalBalls % 6}`, runRate: board.runRate });
  const summary = await prisma.inningsSummary.upsert({ where: { matchId_innings: { matchId, innings: key } }, create: { matchId, innings: key, highlights }, update: { highlights } });
  publish(matchId, { type: 'innings_summary', summary });
}

// AI commentary is limited to big moments, only while someone is watching, to protect the Gemini quota.
const COMMENTARY_GAP_MS = 60_000, QUOTA_BACKOFF_MS = 10 * 60_000;
let commentaryNotBefore = 0;
async function queueCommentary(ball) {
  if (!aiConfigured() || !viewers(ball.matchId) || !(ball.wicket || ball.batRuns === 6) || Date.now() < commentaryNotBefore) return;
  commentaryNotBefore = Date.now() + COMMENTARY_GAP_MS;
  try {
    const text = await generateCommentary(ball);
    await prisma.ball.update({ where: { matchId_seq: { matchId: ball.matchId, seq: ball.seq } }, data: { commentary: text, commentarySource: 'gemini' } });
    publish(ball.matchId, { type: 'commentary', seq: ball.seq, commentary: text, source: 'gemini' });
  } catch (error) {
    if (error.status === 429) commentaryNotBefore = Date.now() + QUOTA_BACKOFF_MS;
    console.error('commentary:', error.status || error.message.slice(0, 80));
  }
}

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 1024 });
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://localhost');
  const origin = req.headers.origin;
  const sameOrigin = origin && toOrigin(origin) && new URL(origin).host === req.headers.host;
  if (url.pathname !== '/ws' || (isProduction && origin && !sameOrigin && !allowedOrigins.has(origin))) return socket.destroy();
  wss.handleUpgrade(req, socket, head, ws => {
    ws.matchId = url.searchParams.get('matchId') || 'demo';
    ws.since = Math.max(0, Number(url.searchParams.get('since')) || 0);
    wss.emit('connection', ws);
  });
});
wss.on('connection', async ws => {
  const id = ws.matchId;
  if (!clients.has(id)) clients.set(id, new Set());
  clients.get(id).add(ws);
  ws.replaying = true;
  ws.buffer = [];
  ws.on('error', () => ws.terminate());
  ws.on('pong', () => { ws.alive = true; });
  ws.on('close', () => clients.get(id)?.delete(ws));
  try {
    const history = (await prisma.ball.findMany({ where: { matchId: id, seq: { gt: ws.since } }, orderBy: { seq: 'desc' }, take: REPLAY_LIMIT })).reverse();
    let last = ws.since;
    for (const ball of history) { send(ws, { type: 'ball', seq: ball.seq, ball, scoreboard: ball.snapshot }); last = ball.seq; }
    for (const event of ws.buffer) if (event.type !== 'ball' || event.seq > last) send(ws, event);
    ws.buffer = [];
    ws.replaying = false;
  } catch { ws.close(1011, 'Replay failed'); }
});
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.alive === false) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
}, 25_000);
heartbeat.unref();

function startSimulator() {
  if (process.env.SIMULATOR_ENABLED === 'false') return;
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try { await deliver(); } catch (error) { console.error('simulator:', error.code || error.message.slice(0, 120)); }
    finally { busy = false; }
  }, Math.max(250, Number(process.env.SIMULATOR_INTERVAL_MS) || 3000)).unref();
}
async function ensureAdmin() {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if (!email || !password) return;
  await prisma.user.upsert({ where: { email: email.toLowerCase() }, update: {}, create: { email: email.toLowerCase(), name: 'Match Admin', passwordHash: await bcrypt.hash(password, 12), role: 'admin', emailVerified: true } });
  await prisma.user.updateMany({ where: { email: email.toLowerCase(), role: 'admin' }, data: { emailVerified: true } });
}
async function start() {
  server.listen(Number(process.env.PORT) || 5000, () => console.log(`Krikbuzz API listening on ${process.env.PORT || 5000}`));
  try { await ensureAdmin(); } catch (error) { console.error('Database startup check failed:', error.code || error.name); }
  startSimulator(); // keeps retrying, so a sleeping database recovers without a restart
}
if (process.env.NODE_ENV !== 'test') start().catch(error => console.error('API startup failed:', error.code || error.name));
export { app, server, prisma, deliver, signupUserData };
