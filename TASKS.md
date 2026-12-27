# Build status

- [x] Monorepo, root scripts, Docker PostgreSQL, environment template
- [x] Prisma relational schema and demo seed
- [x] JWT signup/login, hashed passwords, admin middleware
- [x] Always-live weighted delivery generator with persistent sequence
- [x] Match REST, prediction submission/scoring, leaderboard, deterministic Ask
- [x] WebSocket match channel, replay/live buffering, ping/pong, backpressure
- [x] Responsive React home, match centre, auth, predictions, stats, chat/Ask UI
- [x] Local chat moderation and fail-closed AI-moderation configuration
- [x] API/unit smoke tests and 50-client WebSocket sampling script
- [ ] Apply migration and seed Neon PostgreSQL (Neon deployed; runner outbound port 5432 blocked)
- [x] Integrate provider-backed CricketData currentMatches endpoint and visibly separate source-labelled real fixtures from simulated demo
- [x] Configure pooled runtime URL and direct migration URL via DATABASE_URL / DIRECT_URL
- [x] Add Prisma 6.19.3-compatible Neon serverless adapter
- [x] Generate Prisma Client 6.19.3 with the Neon adapter dependency
- [x] Add initial PostgreSQL migration; safe `db:setup` stops before seeding when migration fails
- [x] Execute server/client test suites and frontend production build
- [x] Add weighted cricket engine unit tests and deterministic helpers
- [x] Add Gemini commentary queue, moderation, grounded response helpers and innings summary
- [x] Add scorecard aggregation API and prediction history API
- [x] Wire scorecard API component, chat history/live, prediction history, admin view
- [ ] Verify simulator cycles, transactional replay and API flows against Neon
- [x] Add and run Playwright navigation E2E
- [ ] Run real 50-client test and Redis horizontal fan-out

Validation: `npm test` passed (9 server, 1 client); production build passed; Playwright navigation passed (1). Web app and API start, `GET /api/health` is 200; Neon readiness endpoint says connected. `GET /api/matches` returns a safe schema-not-migrated 503. Migration failed immediately because `DIRECT_URL` is missing. Earlier CLI env-pull exposed an old credential, so updated rotated credentials are required before migration/seed. Simulator and load checks remain blocked on schema.

Startup recovery: API now stays listening when Neon is unreachable or schema is absent. `GET /api/health` returns process health; `GET /api/health/ready` checks Neon readiness and returns 503 on database failure. With current config, `GET /api/matches` returns 500 because `public.Match` is not migrated. `.env` currently lacks `DIRECT_URL` and contains the previously exposed credential; do not run migrations until rotated URLs replace it.

User ran migrate/seed: migration failed P1012 due missing `DIRECT_URL`; then PowerShell continued to seed and seed failed P2021 because tables were absent. Added initial migration and `npm run db:setup` (`npm run db:migrate && npm run db:seed`) to fail fast. Test against masked URLs confirms migrate now reaches P1001 rather than P1012; seed does not run after failure. Actual Neon setup still requires correct rotated `DATABASE_URL` and `DIRECT_URL`.

Follow-up: migration script now aliases Neon-provided `DATABASE_URL_UNPOOLED` to Prisma `DIRECT_URL`; masked test reaches P1001 rather than missing-variable P1012. Once rotated credentials are in root `.env` as `DATABASE_URL` plus `DATABASE_URL_UNPOOLED` (or `DIRECT_URL`), `npm run db:setup` proceeds safely.

Real-score request: CricketData key now configured. `GET /api/provider/matches` verified returning 25 provider records with real fixture score snapshots. Provider panel is being promoted as the primary home content; demo remains separately identified. Provider data is not delivery-by-delivery and freshness is subject to plan latency. Latest build/unit tests pass; provider integration is verified against current API response.

Render fix: moved Vite, Tailwind and PostCSS build dependencies into `client.dependencies`; Render’s production install had omitted Vite, causing `sh: vite: not found`. Root lockfile refreshed. Local production build and 10 server + 1 client tests pass.

Render follow-up: added `render.yaml` blueprint with static and API services, frontend `VITE_API_URL`/`VITE_WS_URL`, web rewrite fallback, and `npm install --include=dev`. Latest local verification: build passed, 10 server + 1 client tests passed, Playwright 1 passed. A previous local `npm ci` was blocked by locked Windows esbuild; recovered via normal install and Prisma regenerate.

Render static follow-up: removed duplicate YAML `envVars`; set static rootDir `client`, build `npm install --include=dev && npm run build`, publish `dist`. Local build/tests/E2E all pass. User’s log still only contains npm wrapper tail, not underlying Vite diagnostic.

Render retry: removed `@vitejs/plugin-react` from Vite config and enabled Vite esbuild automatic JSX transform to eliminate a potential Node ESM plugin load failure on Linux. Clean lockfile refreshed. Local production build, 10 server + 1 client tests, and one Playwright dashboard flow pass. Render’s actual underlying diagnostic still not supplied.

Render API crash fix: logs showed Prisma Client was never generated in the deployment install. Blueprint explicitly runs `npm run db:generate -w server`; Prisma CLI/client pinned to 6.19.3 and Node 22.x pinned to avoid Render Node 26 incompatibility. Local Prisma generate hit Windows EPERM due active query-engine file; Render Linux build will generate fresh artifact. Build, 10 server tests, 1 client test, and 1 E2E pass.

Render deployment retry showed generated Prisma client was not present at runtime despite the build-step generation. Moved generation into API start command (`npm run db:generate && node src/index.js`) so it is generated in the deployed runtime before importing the server. Local build, 10 server + 1 client tests, and E2E pass; Render redeploy is required to verify.

Single-origin deployment: Render blueprint now creates only the Node service. It builds Vite assets in `client/dist`; Express serves the SPA at `/` and deep links. Set `PUBLIC_URL` to Render service origin. This directly fixes opening API root and needing no separate frontend platform. Deploy verification pending.

Signup handling: fixed Prisma validation root cause: request `password` was spread into User create data even though model requires `passwordHash`. Now explicit safe field mapping; plaintext password never reaches Prisma. Unexpected failures log error code/name only; Neon failures 503; duplicate email 409. Needs Render redeploy for live signup verification.

Render auth: set Express `trust proxy` to one hop to satisfy Render’s forwarded client IP and express-rate-limit. Prisma Client regenerated locally. Signup now checks generated `user.create` availability at startup. Build/unit/E2E pass; deployed validation error still cannot be reproduced without Render-side details.

Provider detail follow-up: added `GET /api/provider/matches/:id` using documented `match_scorecard` and `match_squad`; clickable provider match cards and detail page show only returned stats. Earlier real API check returned 25 matches; selected detail returned listing/squad but no scorecard. Current provider request later failed (quota/provider/network), UI shows safe unavailable state. No batter stats fabricated. Build and tests pass.

Current production dependency audit (`npm audit --omit=dev`): 0 vulnerabilities. Full audit: 4 high findings in Prisma 6 development CLI transitive dependencies; fix offered is Prisma 7 major upgrade, not applied to avoid unsupported migration churn.

Neon adapter check: official `@prisma/adapter-neon@6.19.3` matches Prisma Client/CLI 6.19.3 and uses `@neondatabase/serverless` 1.x. Runtime connection not tested because no rotated credentials confirmed and environment has no Neon TCP/5432 route. Neon serverless Pool uses WebSocket transport and cannot make Prisma CLI migrations run over HTTP; `DIRECT_URL` remains required for migrations.

Playwright: dashboard render + account navigation E2E passed (1). Gemini: no key configured; actual provider requests not tested. Neon CLI skills were unavailable because installed Node 22.17.1 is below Neon CLI's required 22.20.0.

Run `npm run db:migrate -w server` then `npm run db:seed -w server` after PostgreSQL is ready.
