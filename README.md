<div align="center">

<img src="docs/images/banner.svg" alt="Krikbuzz Live — a real-time cricket match centre" width="100%">

<h1>🏏 Krikbuzz Live</h1>

<p>
  <b>A production-shaped, always-on cricket match centre.</b><br>
  Verified provider scores sit above a persistent, clearly labelled simulated T20 feed<br>
  built for live predictions, moderated fan chat and realtime load testing.
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-338ced?style=for-the-badge&logo=react&logoColor=white&labelColor=0c1712" alt="React 19">
  <img src="https://img.shields.io/badge/Vite-6-e76624?style=for-the-badge&logo=vite&logoColor=white&labelColor=0c1712" alt="Vite 6">
  <img src="https://img.shields.io/badge/Express-5-00a888?style=for-the-badge&logo=express&logoColor=white&labelColor=0c1712" alt="Express 5">
  <br>
  <img src="https://img.shields.io/badge/PostgreSQL-Neon-338ced?style=for-the-badge&logo=postgresql&logoColor=white&labelColor=0c1712" alt="PostgreSQL on Neon">
  <img src="https://img.shields.io/badge/Prisma-6.19-e76624?style=for-the-badge&logo=prisma&logoColor=white&labelColor=0c1712" alt="Prisma 6.19">
  <img src="https://img.shields.io/badge/Realtime-WebSocket-00a888?style=for-the-badge&logo=socketdotio&logoColor=white&labelColor=0c1712" alt="Realtime WebSocket">
  <br>
  <img src="https://img.shields.io/badge/tests-11%20passing-00a888?style=for-the-badge&labelColor=0c1712" alt="11 tests passing">
  <img src="https://img.shields.io/badge/prod%20audit-0%20vulnerabilities-00a888?style=for-the-badge&labelColor=0c1712" alt="Production audit clean">
  <img src="https://img.shields.io/badge/node-20%2B-338ced?style=for-the-badge&logo=nodedotjs&logoColor=white&labelColor=0c1712" alt="Node 20 or later">
</p>

<p>
  <a href="#-project-at-a-glance">At a glance</a> &nbsp;·&nbsp;
  <a href="#-overview">Overview</a> &nbsp;·&nbsp;
  <a href="#-interface">Interface</a> &nbsp;·&nbsp;
  <a href="#-architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#-quick-start">Quick start</a> &nbsp;·&nbsp;
  <a href="#-rest-api">REST API</a> &nbsp;·&nbsp;
  <a href="#-realtime-websocket-protocol">WebSocket</a> &nbsp;·&nbsp;
  <a href="#-match-simulator">Simulator</a> &nbsp;·&nbsp;
  <a href="#-testing-and-verification">Testing</a> &nbsp;·&nbsp;
  <a href="#-roadmap">Roadmap</a>
</p>

</div>

---

## 📋 Project at a glance

|                     |                                                                                                                         |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **What it is**      | A full-stack cricket match centre combining a real provider score board with a locally generated, always-live T20 match |
| **Shape**           | npm workspaces monorepo — `client` (React SPA) + `server` (REST API, WebSocket gateway, simulator)                      |
| **Realtime model**  | Append-only delivery log in PostgreSQL, per-match sequence numbers, WebSocket fan-out with replay on reconnect          |
| **Source of truth** | PostgreSQL (Neon) — match state, deliveries, predictions, chat and AI jobs all persist before they are published        |
| **Fan features**    | Over predictions with automatic scoring, leaderboard, moderated chat, deterministic "ask the match" answers             |
| **AI posture**      | Gemini is optional, server-side only, and may never originate a number shown to a fan                                   |
| **Honesty rule**    | Real and simulated data are separately labelled; missing provider data renders an explicit unavailable state            |
| **Status**          | Application code complete; Neon-backed runtime verification still pending (see [Testing](#-testing-and-verification))   |
| **Licence**         | Not specified yet                                                                                                       |

---

## 🧭 Contents

| Section                                                | What you will find                                            |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| [🏏 Overview](#-overview)                              | The product, its two data sources and the guarantees it makes |
| [🖼️ Interface](#-interface)                            | Layout diagrams and the route map                             |
| [🏗️ Architecture](#-architecture)                      | Component diagram, responsibilities and enforced design rules |
| [🔄 Runtime flows](#-runtime-flows)                    | Delivery lifecycle and reconnect/replay sequences             |
| [🗃️ Data model](#-data-model)                          | Entity diagram, every model and its constraints               |
| [🧱 Technology stack](#-technology-stack)              | Exact libraries and what each one does here                   |
| [⚙️ Configuration](#-configuration)                    | Every environment variable, with defaults                     |
| [🚀 Quick start](#-quick-start)                        | Install, migrate, seed, run                                   |
| [🔌 REST API](#-rest-api)                              | All endpoints, grouped, with auth and error semantics         |
| [📡 WebSocket protocol](#-realtime-websocket-protocol) | Connection string, event catalogue, gateway rules             |
| [🎲 Match simulator](#-match-simulator)                | Outcome distribution and the delivery engine rules            |
| [🎯 Fan features](#-fan-features)                      | Predictions, scoring, chat and Ask                            |
| [🤖 AI layer](#-ai-layer)                              | What Gemini may and may not do                                |
| [🛡️ Security](#-security)                              | Controls applied at every layer                               |
| [🧪 Testing](#-testing-and-verification)               | Suites, results and what is still unverified                  |
| [📦 Deployment](#-deployment)                          | Production checklist and scaling path                         |
| [🗂️ Repository layout](#-repository-layout)            | Directory tree and key files                                  |
| [🧯 Troubleshooting](#-troubleshooting)                | Symptom → cause → fix                                         |
| [🗺️ Roadmap](#-roadmap)                                | Delivered and outstanding work                                |

---

## 🏏 Overview

Krikbuzz Live runs two cricket data streams side by side and never mixes them.

|                     | Provider feed                                | Simulated demo                                            |
| ------------------- | -------------------------------------------- | --------------------------------------------------------- |
| **Badge in the UI** | 🟢 `PROVIDER DATA`                           | 🟠 `SIMULATED DEMO`                                       |
| **Origin**          | CricketData (`api.cricapi.com`)              | Local weighted engine in `server/src/simulator/engine.js` |
| **Granularity**     | Fixture and innings score snapshots          | Every single delivery, persisted and sequenced            |
| **Update path**     | Polled REST, cached 60 s                     | WebSocket push, within milliseconds of commit             |
| **Freshness**       | Subject to the provider plan; free tiers lag | Immediate — generated on this server                      |
| **Requires a key**  | Yes (`CRICKET_DATA_API_KEY`)                 | No                                                        |
| **Used for**        | Watching real cricket                        | Predictions, chat, replay and load testing                |

### Why it is built this way

| Principle                  | How it shows up in the code                                                                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Persist before publish** | A delivery is inserted and committed in a transaction, and only then broadcast — so a reconnecting fan can always rebuild the exact timeline |
| **No invented statistics** | Provider fields are rendered as returned; when a plan omits a scorecard the UI says so instead of estimating                                 |
| **Deterministic numbers**  | Scores, run rates and chase maths are computed by the server; a model may only rephrase them                                                 |
| **Race-free replay**       | The socket joins its match subscription *before* reading history, buffers anything published during the query, then drains by sequence       |
| **Fail closed, not open**  | Moderation that cannot run rejects the message; a failed history query closes the socket rather than serving a gap                           |
| **Separate what differs**  | Real and simulated data use different endpoints, components, badges and colours                                                              |

### Capabilities

| Capability                | Summary                                                                                                          |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 📡 **Durable live feed**  | Monotonic per-match sequence, transactional writes, REST gap recovery, replay on every reconnect                 |
| 🎯 **Prediction game**    | Per-over run buckets, row-locked submission, closed-window rejection, automatic scoring and leaderboard          |
| 💬 **Moderated chat**     | 1–280 characters, five per ten seconds, local rules plus optional AI moderation that fails closed                |
| 🧠 **Ask the match**      | Five deterministic intents answered from stored state; anything else returns an explicit insufficient-data reply |
| 🏟️ **Real fixtures**      | Provider board, clickable fixture cards, scorecard and squad detail pages with safe unavailable states           |
| 🛠️ **Operations view**    | Admin-only counters for matches, users, deliveries, live sockets, predictions, chat and feature flags            |
| ♻️ **Never-ending match** | Innings roll into a chase, then into a fresh cycle, so the demo is permanently in play                           |

---

## 🖼️ Interface

> The images below are layout diagrams drawn for this document — they mirror the real components but are not screenshots.

### Home — provider board above the simulated demo

<p align="center">
  <img src="docs/images/layout-home.svg" width="100%"
       alt="Home page layout: verified provider board, simulator hero and live demo scorecard">
</p>

### Match centre — persisted ball-by-ball feed

<p align="center">
  <img src="docs/images/layout-match.svg" width="100%"
       alt="Match centre layout: score header and ball-by-ball delivery rows">
</p>

### Route map

| Route                | Screen                                              | Data source               | Access    |
| -------------------- | --------------------------------------------------- | ------------------------- | --------- |
| `/`                  | Provider board, simulator hero, live demo scorecard | Both, separately labelled | 🔓 Public |
| `/real-match/:id`    | Provider scorecard, innings detail, squads          | Provider only             | 🔓 Public |
| `/match/:id`         | Simulated match centre and delivery feed            | Simulator only            | 🔓 Public |
| `/login` · `/signup` | Fan account access                                  | —                         | 🔓 Public |
| `/admin`             | Operations counters                                 | Server metrics            | 🛡️ Admin  |

### Interface states

| State                             | What the fan sees                                                                              |
| --------------------------------- | ---------------------------------------------------------------------------------------------- |
| Socket connected                  | `SIMULATOR LIVE` with a pulsing indicator, score animating on each ball                        |
| Socket dropped                    | `RECONNECTING`, exponential backoff from 700 ms to 12 s, replay from the last applied sequence |
| Provider key absent               | A note naming the missing `CRICKET_DATA_API_KEY`; the demo keeps running                       |
| Provider request failed           | A safe failure note; no partial or guessed figures                                             |
| Provider plan without a scorecard | "Detailed scorecard unavailable from this provider plan. No statistics were fabricated."       |
| Database unmigrated               | A site alert sourced from the API's `503`, not a blank page                                    |

---

## 🏗️ Architecture

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#152019','primaryTextColor':'#e8eee9','primaryBorderColor':'#4a5a4e','lineColor':'#7e8e81','clusterBkg':'#0c1712','clusterBorder':'#34443a','edgeLabelBackground':'#0c1712'}}}%%
flowchart TD
  subgraph BROWSER["🖥️ Browser — React 19 + Vite 6"]
    direction LR
    UI["Match centre UI"]
    LS[("localStorage<br/>token · last seq")]
    UI --- LS
  end

  subgraph NODE["⚙️ Node service — Express 5 + ws"]
    direction LR
    REST["REST API"]
    GATE["WebSocket gateway"]
    SIM["Simulator loop"]
    JOBS["Commentary queue"]
  end

  subgraph EXT["🌐 External services — optional"]
    direction LR
    CRIC{{"🏟️ CricketData API"}}
    GEM{{"🤖 Gemini API"}}
  end

  PG[("🗄️ PostgreSQL / Neon · Prisma 6")]

  UI <--> |"HTTPS"| REST
  UI <--> |"WSS · ball events"| GATE
  SIM --> |"1 · transaction"| PG
  SIM --> |"2 · broadcast"| GATE
  REST --> PG
  GATE --> |"replay"| PG
  JOBS --> PG
  JOBS --> GATE
  REST -.-> |"cached 60 s"| CRIC
  JOBS -.-> |"never blocking"| GEM

  classDef client fill:#338ced,stroke:#1b64be,color:#ffffff,stroke-width:1px
  classDef server fill:#00a888,stroke:#00795f,color:#04140f,stroke-width:1px
  classDef store fill:#e76624,stroke:#b14b16,color:#ffffff,stroke-width:1px
  classDef external fill:#152019,stroke:#56665a,color:#c6d2c8,stroke-width:1px,stroke-dasharray:4 3
  class UI,LS client
  class REST,GATE,SIM,JOBS server
  class PG store
  class CRIC,GEM external
```

### Component responsibilities

| Component             | File                                           | Responsibility                                                                   |
| --------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------- |
| **React SPA**         | `client/src/main.jsx`                          | Routing, live-feed hook, score rendering, provider pages, auth, admin view       |
| **REST API**          | `server/src/index.js`                          | Auth, match reads, predictions, chat, Ask, provider proxy, admin counters        |
| **WebSocket gateway** | `server/src/index.js`                          | Subscription registry, replay buffering, heartbeat, backpressure, fan-out        |
| **Simulator loop**    | `server/src/simulator/engine.js` + `deliver()` | Weighted outcomes, scoreboard maths, transactional persistence, innings rollover |
| **Commentary queue**  | `server/src/index.js`                          | Serialised, deduplicated AI jobs that upgrade stored commentary after the fact   |
| **AI adapter**        | `server/src/ai/gemini.js`                      | Grounded commentary, moderation, answer rewriting, innings highlights            |
| **Provider client**   | `server/src/services/cricket-provider.js`      | Cached CricketData fetches with timeouts and strict response shaping             |
| **Persistence**       | `server/prisma/`                               | Schema, initial migration, demo seed                                             |

### Enforced design rules

| #   | Rule                        | Enforcement point                                                                   |
| --- | --------------------------- | ----------------------------------------------------------------------------------- |
| 1   | AI never gates a ball event | Commentary is queued *after* commit and publish                                     |
| 2   | One writer per delivery     | `SELECT … FOR UPDATE` on the match row inside the transaction                       |
| 3   | No duplicate broadcasts     | In-process `matchId:seq` guard before publishing                                    |
| 4   | No history/live race        | Subscribe → buffer → replay stored rows → drain buffer → go live                    |
| 5   | No ungrounded numbers       | Every figure is computed server-side; AI output with an unknown number is discarded |
| 6   | No silent data gaps         | Sequence gaps trigger a REST backfill; failed replay closes the socket              |

---

## 🔄 Runtime flows

### Delivery lifecycle — persist, then publish

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#152019','primaryTextColor':'#e8eee9','primaryBorderColor':'#4a5a4e','lineColor':'#8a9a8f','signalColor':'#c6d2c8','signalTextColor':'#e8eee9','actorBkg':'#00a888','actorTextColor':'#04140f','actorBorder':'#00795f','labelBoxBkgColor':'#338ced','labelTextColor':'#ffffff','noteBkgColor':'#e76624','noteTextColor':'#ffffff','noteBorderColor':'#b14b16','sequenceNumberColor':'#04140f'}}}%%
sequenceDiagram
  autonumber
  participant SIM as 🎲 Simulator
  participant PG as 🗄️ PostgreSQL
  participant WS as 📡 Gateway
  participant FAN as 🖥️ Fan browser
  participant AI as 🤖 Gemini queue

  SIM->>PG: BEGIN · SELECT … FOR UPDATE on Match
  SIM->>SIM: weightedOutcome() → nextDelivery()
  SIM->>PG: INSERT Ball(seq) · UPDATE Match.state · score completed overs
  SIM->>PG: COMMIT
  SIM->>WS: publish ball event
  WS-->>FAN: {"type":"ball","seq":n,…}
  Note over FAN: score, deliveries and feed update
  SIM--)AI: enqueue commentary job
  AI->>PG: UPDATE Ball.commentary · source = gemini
  AI-->>FAN: {"type":"commentary","seq":n,…}
```

### Reconnection and replay — closing the history race

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#152019','primaryTextColor':'#e8eee9','primaryBorderColor':'#4a5a4e','lineColor':'#8a9a8f','signalColor':'#c6d2c8','signalTextColor':'#e8eee9','actorBkg':'#338ced','actorTextColor':'#ffffff','actorBorder':'#1b64be','noteBkgColor':'#e76624','noteTextColor':'#ffffff','noteBorderColor':'#b14b16','sequenceNumberColor':'#ffffff'}}}%%
sequenceDiagram
  autonumber
  participant FAN as 🖥️ Fan browser
  participant WS as 📡 Gateway
  participant PG as 🗄️ PostgreSQL

  FAN->>WS: connect /ws?matchId=demo&since=137
  WS->>WS: subscribe · replaying = true · buffer = []
  WS->>PG: SELECT * FROM Ball WHERE seq > 137 ORDER BY seq
  Note over WS: deliveries published during the query<br/>are buffered, not dropped
  PG-->>WS: stored rows
  WS-->>FAN: stored rows, ascending
  WS-->>FAN: buffered rows above the last delivered seq
  WS->>WS: replaying = false → live mode
  Note over FAN: any remaining gap triggers<br/>GET /api/matches/:id/balls?since=n
```

### Guarantees these flows provide

| Guarantee        | Mechanism                                                               |
| ---------------- | ----------------------------------------------------------------------- |
| **Ordering**     | Strictly ascending `seq` per match, unique on `(matchId, seq)`          |
| **Durability**   | Every event exists in PostgreSQL before any client sees it              |
| **Idempotency**  | Clients ignore any `seq` at or below the last applied value             |
| **Recovery**     | Reconnect replays from `since`; larger gaps fall back to REST           |
| **Backpressure** | Sockets buffering over 1 MB are closed and replay on their next connect |
| **Liveness**     | 25-second ping sweep terminates sockets that stop answering             |

---

## 🗃️ Data model

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#00a888','primaryTextColor':'#04140f','primaryBorderColor':'#00795f','lineColor':'#8a9a8f','tertiaryColor':'#dbe5db','tertiaryTextColor':'#04140f','tertiaryBorderColor':'#8a9a8f'}}}%%
erDiagram
  User ||--o{ Prediction : "submits"
  User ||--o{ ChatMessage : "writes"
  Team ||--o{ Player : "fields"
  Match ||--o{ Innings : "groups"
  Match ||--o{ Ball : "sequences"
  Match ||--o{ Prediction : "receives"
  Match ||--o{ ChatMessage : "hosts"
  Innings ||--o{ Ball : "contains"
```

| Model            | Purpose                   | Notable columns                                                | Constraints and indexes                                                                            |         |
| ---------------- | ------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------- |
| `User`           | Fan or admin account      | `email`, `passwordHash`, `role`                                | Unique `email`; role enum `fan` \                                                                  | `admin` |
| `Team`           | Demo team                 | `name`, `shortName`                                            | Unique `shortName`                                                                                 |         |
| `Player`         | Demo squad member         | `name`, `teamId`                                               | Foreign key to `Team`                                                                              |         |
| `Match`          | Authoritative match row   | `state` (JSON), `seq`, `cycle`, `status`                       | Locked `FOR UPDATE` on every delivery                                                              |         |
| `Innings`        | Innings within a cycle    | `number`, `state`                                              | Unique `(matchId, cycle, number)`                                                                  |         |
| `Ball`           | Immutable delivery record | `seq`, `batRuns`, `extras`, `wicket`, `commentary`, `snapshot` | Unique `(matchId, seq)`; indexes on `(matchId, seq)` and `(matchId, cycle, inningsId, overNumber)` |         |
| `Prediction`     | Over bucket entry         | `innings`, `over`, `bucket`, `points`, `scored`                | Unique `(userId, matchId, innings, over)`; index on `(matchId, innings, over)`                     |         |
| `ChatMessage`    | Approved fan message      | `text`                                                         | Written only after moderation passes                                                               |         |
| `CommentaryJob`  | AI job ledger             | `status`, `attempts`                                           | Unique `(matchId, seq)` — makes retries idempotent                                                 |         |
| `InningsSummary` | Three factual highlights  | `highlights` (JSON)                                            | Unique `(matchId, innings)`                                                                        |         |

### Match state snapshot

Each `Match.state` and `Ball.snapshot` carries the full scoreboard, so any delivery can be replayed without recomputation.

| Field                                            | Meaning                                                          |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| `innings` · `cycle`                              | Current innings number and how many times the fixture has looped |
| `runs` · `wickets` · `legalBalls`                | Live score and legal deliveries bowled                           |
| `batters` · `striker` · `lineup` · `batterIndex` | Who is in, who is on strike, who comes next                      |
| `bowlers` · `bowlerId` · `bowlerIndex`           | Current bowler and rotation position                             |
| `partnership` · `lastWicket`                     | Stand since the last dismissal, and how it ended                 |
| `target` · `runRate` · `requiredRunRate`         | Chase maths, recomputed on every ball                            |
| `overStarted` · `complete`                       | Prediction window state and innings completion                   |

---

## 🧱 Technology stack

| Layer        | Package                                             | Version | Role in this project                                 |
| ------------ | --------------------------------------------------- | ------- | ---------------------------------------------------- |
| **UI**       | `react` · `react-dom`                               | 19      | Component model for the match centre                 |
|              | `vite`                                              | 6       | Dev server and production bundler                    |
|              | `react-router-dom`                                  | 7       | Client-side routing across six screens               |
|              | `tailwindcss`                                       | 3       | Utility layer beneath the custom match-centre CSS    |
|              | `axios`                                             | 1       | REST client with a bearer-token interceptor          |
|              | `lucide-react` · `recharts`                         | —       | Icons and chart primitives                           |
| **API**      | `express`                                           | 5       | HTTP layer                                           |
|              | `ws`                                                | 8       | WebSocket gateway with manual upgrade handling       |
|              | `zod`                                               | 4       | Request validation on every mutating route           |
|              | `jsonwebtoken` · `bcryptjs`                         | —       | Token sessions and password hashing                  |
|              | `helmet` · `cors` · `express-rate-limit`            | —       | Headers, origin policy, abuse limits                 |
| **Data**     | `@prisma/client` · `prisma`                         | 6.19    | Schema, migrations, typed queries                    |
|              | `@prisma/adapter-neon` · `@neondatabase/serverless` | —       | Pooled serverless driver for Neon                    |
| **External** | `@google/genai`                                     | 1       | Optional Gemini commentary, moderation and rewriting |
|              | CricketData REST                                    | v1      | Real fixtures, scorecards and squads                 |
| **Quality**  | `vitest` · `supertest`                              | —       | Unit and HTTP contract tests                         |
|              | `@testing-library/react` · `jsdom`                  | —       | Client rendering tests                               |
|              | `@playwright/test`                                  | 1       | End-to-end navigation                                |
|              | `concurrently`                                      | 9       | Runs API and client together in development          |

---

## ⚙️ Configuration

Copy `.env.example` to `.env` in the project root. Both the API and the Prisma scripts read it.

| Variable                | Required | Default                 | Purpose                                                                                                       |
| ----------------------- | -------- | ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | ✅       | —                       | Neon **pooled** connection string used at runtime; `sslmode=require` is added if missing                      |
| `DIRECT_URL`            | ✅       | —                       | Neon **direct / unpooled** string used by migrations; Neon's `DATABASE_URL_UNPOOLED` is aliased automatically |
| `JWT_SECRET`            | ✅       | development fallback    | Signing secret for session tokens — always set a long random value                                            |
| `CLIENT_URL`            | ✅       | `http://localhost:5173` | Allowed browser origin for CORS and, in production, for WebSocket upgrades                                    |
| `PORT`                  | ❌       | `5000`                  | API listening port                                                                                            |
| `NODE_ENV`              | ❌       | `development`           | `production` enforces the WebSocket origin check                                                              |
| `ADMIN_EMAIL`           | ❌       | —                       | Provisions an admin account on startup                                                                        |
| `ADMIN_PASSWORD`        | ❌       | —                       | Password for that account — use a strong one                                                                  |
| `CRICKET_DATA_API_KEY`  | ❌       | —                       | Enables the real provider board; without it only the demo runs                                                |
| `CRICKET_DATA_CACHE_MS` | ❌       | `60000`                 | Provider cache TTL; values below the default are raised to it                                                 |
| `GEMINI_API_KEY`        | ❌       | —                       | Enables AI commentary, moderation, Ask rewriting and innings highlights                                       |
| `GEMINI_MODEL`          | ❌       | `gemini-2.5-flash`      | Model used for every AI call                                                                                  |
| `SIMULATOR_ENABLED`     | ❌       | `true`                  | Set `false` on every replica that must not generate deliveries                                                |
| `SIMULATOR_INTERVAL_MS` | ❌       | `3000`                  | Milliseconds between deliveries; values below `250` are raised                                                |
| `REDIS_URL`             | ❌       | —                       | Reserved for horizontal fan-out; not yet used                                                                 |

> ⚠️ **Secrets stay server-side.** `.env` and `.env.local` are git-ignored, no key is ever sent to the browser, and both Neon URLs must use SSL. Do not run Neon's env-pull — it previously exposed a credential in tool output.

---

## 🚀 Quick start

### Prerequisites

| Requirement           | Notes                                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------- |
| Node.js 20+ and npm   | Workspaces and the Neon adapter both need a modern runtime                                    |
| A PostgreSQL database | Neon is the supported default; `docker-compose.yml` runs PostgreSQL 16 locally on port `5433` |
| CricketData API key   | Optional — only for the real fixture board                                                    |
| Gemini API key        | Optional — only for AI commentary and moderation                                              |

### 1 · Install

```powershell
npm install
```

### 2 · Configure

```powershell
Copy-Item .env.example .env
```

Fill in `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET` and `CLIENT_URL` as described in [Configuration](#-configuration).

### 3 · Migrate and seed

```powershell
npm run db:setup
```

| Step         | What happens                                          | On failure                                   |
| ------------ | ----------------------------------------------------- | -------------------------------------------- |
| `db:migrate` | `prisma migrate deploy` over `DIRECT_URL`             | Stops with a named error; seeding never runs |
| `db:seed`    | Creates two teams, eight players and the `demo` match | Reports the Prisma code and exits non-zero   |

No script in this repository resets or drops a database.

### 4 · Run

```powershell
npm run dev
```

| Service       | URL                                      | Notes                                        |
| ------------- | ---------------------------------------- | -------------------------------------------- |
| 🖥️ Web client | <http://localhost:5173>                  | Vite dev server with HMR                     |
| ⚙️ API        | <http://localhost:5000>                  | Express + WebSocket on one port              |
| 💚 Liveness   | <http://localhost:5000/api/health>       | Always `200` while the process runs          |
| 🔎 Readiness  | <http://localhost:5000/api/health/ready> | `503` when Neon is unreachable or unmigrated |

The API keeps listening even when the database is down or unmigrated — liveness stays green, readiness reports the truth, and data routes return a clear `503` instead of crashing.

### Scripts

| Command                  | Scope  | What it does                                          |
| ------------------------ | ------ | ----------------------------------------------------- |
| `npm run dev`            | root   | Runs API and client together with colour-coded output |
| `npm run build`          | root   | Production Vite build into `client/dist`              |
| `npm test`               | root   | Server and client unit suites                         |
| `npm run db:migrate`     | root   | Applies migrations over the direct URL                |
| `npm run db:seed`        | root   | Seeds teams, players and the demo match               |
| `npm run db:setup`       | root   | Migrate, then seed only on success                    |
| `npm start -w server`    | server | Starts the API without file watching                  |
| `npm run load -w server` | server | 50-client WebSocket sampling run                      |
| `npm run e2e -w client`  | client | Playwright navigation test                            |

---

## 🔌 REST API

Base URL `http://localhost:5000/api`. Authenticated routes expect `Authorization: Bearer <token>`.
Access key: 🔓 public · 👤 signed-in fan · 🛡️ admin.

### Health

| Method                                                            | Endpoint        | Access | Description                                                                      |
| ----------------------------------------------------------------- | --------------- | ------ | -------------------------------------------------------------------------------- |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square) | `/health`       | 🔓     | Process liveness; never leaks database detail                                    |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square) | `/health/ready` | 🔓     | Probes Neon and the schema; reports `migration-required` when tables are missing |

### Authentication

| Method                                                              | Endpoint       | Access | Description                                                                       |
| ------------------------------------------------------------------- | -------------- | ------ | --------------------------------------------------------------------------------- |
| ![POST](https://img.shields.io/badge/POST-00a888?style=flat-square) | `/auth/signup` | 🔓     | Creates a fan account — the role is fixed server-side — and returns a 7-day token |
| ![POST](https://img.shields.io/badge/POST-00a888?style=flat-square) | `/auth/login`  | 🔓     | Returns a token plus a safe user projection                                       |

Both routes are limited to **12 requests per minute per IP**.

### Simulated match

| Method                                                              | Endpoint                     | Access | Description                                                       |
| ------------------------------------------------------------------- | ---------------------------- | ------ | ----------------------------------------------------------------- |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square)   | `/matches`                   | 🔓     | All matches, newest first                                         |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square)   | `/matches/:id/balls?since=0` | 🔓     | Deliveries after a sequence, ascending, capped at 2000 rows       |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square)   | `/matches/:id/scorecard`     | 🔓     | Batting and bowling figures aggregated for the current cycle      |
| ![POST](https://img.shields.io/badge/POST-00a888?style=flat-square) | `/matches/:id/predictions`   | 👤     | Submits one prediction for an upcoming over                       |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square)   | `/matches/:id/leaderboard`   | 🔓     | Points per fan, descending; also broadcasts a `leaderboard` event |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square)   | `/predictions/me`            | 👤     | The caller's 100 most recent predictions                          |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square)   | `/matches/:id/chat`          | 🔓     | The 50 most recent messages, oldest first                         |
| ![POST](https://img.shields.io/badge/POST-00a888?style=flat-square) | `/matches/:id/chat`          | 👤     | Posts a moderated message of 1–280 characters                     |
| ![POST](https://img.shields.io/badge/POST-00a888?style=flat-square) | `/matches/:id/ask`           | 🔓     | Deterministic answer to a supported match question                |

### Real provider data

| Method                                                            | Endpoint                | Access | Description                                                          |
| ----------------------------------------------------------------- | ----------------------- | ------ | -------------------------------------------------------------------- |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square) | `/provider/status`      | 🔓     | Whether a provider key is configured                                 |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square) | `/provider/matches`     | 🔓     | Current fixtures and score snapshots, cached for 60 s                |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square) | `/provider/matches/:id` | 🔓     | `match_scorecard` and `match_squad` for one fixture, cached for 60 s |

### Administration

| Method                                                              | Endpoint                | Access | Description                                                                                      |
| ------------------------------------------------------------------- | ----------------------- | ------ | ------------------------------------------------------------------------------------------------ |
| ![GET](https://img.shields.io/badge/GET-338ced?style=flat-square)   | `/admin`                | 🛡️     | Counters for matches, users, deliveries, live sockets, predictions, chat, simulator and AI flags |
| ![POST](https://img.shields.io/badge/POST-00a888?style=flat-square) | `/matches/:id/simulate` | 🛡️     | Generates a single delivery on demand                                                            |

### Worked example

```bash
# 1 · check the service is ready
curl -s http://localhost:5000/api/health/ready

# 2 · create a fan account and keep the token
TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/signup \
  -H 'content-type: application/json' \
  -d '{"email":"fan@example.com","password":"a-strong-password","name":"Fan"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

# 3 · predict the runs in the upcoming over
curl -s -X POST http://localhost:5000/api/matches/demo/predictions \
  -H 'content-type: application/json' \
  -H "authorization: Bearer $TOKEN" \
  -d '{"innings":1,"over":7,"bucket":"6-10"}'

# 4 · ask the match a question
curl -s -X POST http://localhost:5000/api/matches/demo/ask \
  -H 'content-type: application/json' \
  -d '{"question":"what is the current run rate?"}'
```

### Status codes

| Code          | Meaning                | Typical trigger                                                                  |
| ------------- | ---------------------- | -------------------------------------------------------------------------------- |
| `200` · `201` | Success                | Normal reads and writes                                                          |
| `400`         | Validation failed      | Zod rejected the body                                                            |
| `401`         | Not authenticated      | Missing, malformed or expired token                                              |
| `403`         | Not authorised         | Fan token on an admin route                                                      |
| `404`         | Not found              | Unknown match id                                                                 |
| `409`         | Conflict               | Duplicate email, duplicate prediction, or a closed prediction window             |
| `422`         | Blocked                | Moderation rejected the message — nothing stored, nothing broadcast              |
| `429`         | Rate limited           | Over 12 auth calls a minute, or 5 chat messages in ten seconds                   |
| `502`         | Upstream failure       | Provider key, quota, plan or network problem                                     |
| `503`         | Dependency unavailable | Neon down (`P1000`/`P1001`), schema missing (`P2021`), or moderation unreachable |

---

## 📡 Realtime WebSocket protocol

```
ws://localhost:5000/ws?matchId=demo&since=<lastAppliedSequence>
```

| Parameter | Default | Meaning                                                                           |
| --------- | ------- | --------------------------------------------------------------------------------- |
| `matchId` | `demo`  | Match channel to subscribe to                                                     |
| `since`   | `0`     | Last sequence the client already applied; the gateway replays everything above it |

### Event catalogue

| Event                | Shape                               | Emitted when                                            |
| -------------------- | ----------------------------------- | ------------------------------------------------------- |
| 🏏 `ball`            | `{ type, seq, ball, scoreboard }`   | A delivery has been committed                           |
| 📝 `commentary`      | `{ type, seq, commentary, source }` | A queued Gemini job upgrades stored commentary          |
| 💬 `chat`            | `{ type, message }`                 | A moderated message is stored                           |
| 🏆 `leaderboard`     | `{ type, rows }`                    | The leaderboard endpoint is queried                     |
| 📊 `innings_summary` | `{ type, summary }`                 | An innings completes and three highlights are generated |

```json
{
  "type": "ball",
  "seq": 141,
  "ball": {
    "overNumber": 8,
    "deliveryNumber": 3,
    "batterId": "Liam Jones",
    "bowlerId": "Kabir Singh",
    "totalRuns": 0,
    "wicket": true,
    "wicketType": "bowled",
    "commentary": "Wicket: Liam Jones dismissed (bowled).",
    "commentarySource": "fallback"
  },
  "scoreboard": {
    "innings": 2,
    "runs": 96,
    "wickets": 4,
    "legalBalls": 51,
    "runRate": 11.29,
    "requiredRunRate": 7.68,
    "target": 149
  }
}
```

### Gateway rules

| Rule                | Value                                | Why                                                   |
| ------------------- | ------------------------------------ | ----------------------------------------------------- |
| Accepted path       | `/ws` only                           | Any other upgrade is destroyed immediately            |
| Origin policy       | `CLIENT_URL` enforced in production  | Blocks cross-site socket hijacking                    |
| Inbound payload cap | 1 KB                                 | The client never needs to send more                   |
| Compression         | Disabled                             | Avoids per-socket memory overhead on fan-out          |
| Heartbeat           | Ping every 25 s                      | Terminates sockets that stop answering                |
| Slow consumer       | Closed at 1 MB buffered, code `1013` | Protects the process; the client replays on reconnect |
| Replay failure      | Closed with code `1011`              | Better than serving an incomplete timeline            |
| Client backoff      | 700 ms → 12 s, ×1.8                  | Reconnect storms stay bounded                         |

---

## 🎲 Match simulator

One loop generates a delivery every `SIMULATOR_INTERVAL_MS` for the `demo` match, writing it inside a transaction that locks the match row and broadcasting only after the commit.

<p align="center">
  <img src="docs/images/outcome-distribution.svg" width="100%"
       alt="Horizontal bar chart of delivery outcome weights: dot ball 30%, single 27%, four 13%, two 11%, six 7%, wide 5%, no-ball 3%, wicket 3%, three 1%">
</p>

| Outcome            | Weight | Share | Legal ball? | Effect on the scoreboard                     |
| ------------------ | ------ | ----- | ----------- | -------------------------------------------- |
| 🔵 Dot ball        | 30     | 30 %  | Yes         | Ball consumed, no runs                       |
| 🔵 Single          | 27     | 27 %  | Yes         | +1 run, strike rotates                       |
| 🔵 Four            | 13     | 13 %  | Yes         | +4 runs                                      |
| 🔵 Two             | 11     | 11 %  | Yes         | +2 runs                                      |
| 🔵 Six             | 7      | 7 %   | Yes         | +6 runs                                      |
| 🟠 Wide            | 5      | 5 %   | No          | +1 extra, ball re-bowled                     |
| 🟠 No-ball         | 3      | 3 %   | No          | +1 extra, ball re-bowled                     |
| 🟢 Wicket (bowled) | 3      | 3 %   | Yes         | +1 wicket, new batter in, partnership resets |
| 🔵 Three           | 1      | 1 %   | Yes         | +3 runs, strike rotates                      |

### Engine rules

| Rule            | Behaviour                                                                |
| --------------- | ------------------------------------------------------------------------ |
| Strike rotation | Rotates on odd runs off the bat and at the end of every over             |
| Bowler rotation | Advances one place in the bowler list every six legal balls              |
| New batter      | After a wicket the next name in the lineup replaces the dismissed batter |
| Partnership     | Accumulates runs since the last dismissal and resets to zero on a wicket |
| Extras          | Wides and no-balls add runs without consuming a legal ball               |
| Rates           | Run rate and required run rate recomputed on every delivery              |
| Determinism     | `seededRandom(seed)` makes outcome selection reproducible for tests      |

### Innings lifecycle

| Trigger                        | Result                                                               |
| ------------------------------ | -------------------------------------------------------------------- |
| 120 legal balls bowled         | Innings closes                                                       |
| Ten wickets down               | Innings closes                                                       |
| Chase passes the target        | Innings closes                                                       |
| Innings 1 ends                 | Second innings starts with `target = runs + 1` and the sides swapped |
| Innings 2 ends                 | A new cycle starts from scratch, so the demo match never goes dark   |
| Over ends or innings completes | Pending predictions for that over are scored in the same transaction |

---

## 🎯 Fan features

### Predictions

| Aspect           | Detail                                                                        |
| ---------------- | ----------------------------------------------------------------------------- |
| What you predict | Runs scored in an upcoming over                                               |
| Buckets          | `0-5` · `6-10` · `11+`                                                        |
| Over index       | Zero-based, `0`–`19`                                                          |
| Window           | Closes the moment the over's first ball is bowled — late entries get `409`    |
| Concurrency      | Submission locks the match row, so the window check cannot race the simulator |
| Uniqueness       | One entry per fan, match, innings and over                                    |
| Scoring          | Automatic, at the end of the over                                             |

| Result              | Points |
| ------------------- | ------ |
| 🎯 Exact bucket     | **10** |
| ↔️ Adjacent bucket   | **3**  |
| ❌ Two buckets away | **0**  |

### Fan chat

| Control                      | Value                                                             |
| ---------------------------- | ----------------------------------------------------------------- |
| Message length               | 1–280 characters                                                  |
| Rate limit                   | 5 messages per rolling 10 seconds, per user                       |
| First filter                 | Local pattern rules for abuse and threats                         |
| Second filter                | Gemini structured moderation when a key is configured             |
| If moderation is unreachable | Request fails closed with `503` — nothing is stored               |
| If a message is blocked      | `422`, never written, never broadcast                             |
| History                      | Last 50 messages on load, live updates over the socket afterwards |

### Ask the match

| Question intent   | Answer source                              | Example output                                                                          |
| ----------------- | ------------------------------------------ | --------------------------------------------------------------------------------------- |
| Current score     | `state.runs`, `state.wickets`, legal balls | "Metro Strikers are 148/4 after 16.2 overs."                                            |
| Current batters   | `state.batters`                            | "Current batters are Rohan Mehta and Dev Patel."                                        |
| Run rate          | `runs × 6 ÷ legalBalls`                    | "The current run rate is 9.06."                                                         |
| Chase requirement | `target − runs`, balls remaining           | "53 runs required from 50 balls."                                                       |
| Current-over runs | Sum of stored deliveries in the over       | "The current over has 11 runs so far."                                                  |
| Anything else     | —                                          | "The available match data does not contain enough information to answer that question." |

---

## 🤖 AI layer

Gemini is **optional and strictly bounded**. With no key configured the product runs fully on factual fallbacks and deterministic arithmetic.

| Capability            | What the model is given                        | Validation before it is used                                          | If it fails                                                               |
| --------------------- | ---------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 📝 Ball commentary    | A JSON facts object for one delivery           | Max 220 characters; colour language absent from the facts is rejected | Stored fallback sentence stays; two retries, then the job is left pending |
| 🛡️ Chat moderation    | The message as **data**, never as instructions | Response must parse to `{approved, category}`                         | Fails closed — the message is refused with `503`                          |
| 💡 Ask rewriting      | The deterministic answer plus verified figures | Every number must already appear in the facts                         | The deterministic sentence is returned unchanged                          |
| 📊 Innings highlights | Final innings figures                          | Exactly three lines, every number verified                            | No summary is stored or broadcast                                         |

| Safeguard                  | Implementation                                                 |
| -------------------------- | -------------------------------------------------------------- |
| Never on the critical path | Commentary is queued after the ball is committed and published |
| Bounded latency            | Every generation call carries a 7-second timeout               |
| No duplicate work          | `CommentaryJob` is unique on `(matchId, seq)`                  |
| No model access to data    | No SQL, no tools — the model only sees a JSON facts object     |
| Keys never exposed         | AI calls happen server-side; the browser never sees a key      |

---

## 🛡️ Security

| Layer        | Control                                                                                         |
| ------------ | ----------------------------------------------------------------------------------------------- |
| 🔑 Passwords | bcrypt, cost factor 12                                                                          |
| 🎟️ Sessions  | Signed JWTs, 7-day expiry, only a safe user projection returned                                 |
| 👤 Roles     | Signup forces `fan`; admin status is checked server-side on every admin route                   |
| 🧱 Headers   | Helmet defaults on all responses                                                                |
| 🌐 Origins   | CORS restricted to `CLIENT_URL`; the same origin is enforced on production socket upgrades      |
| ✅ Input     | Zod schemas on every mutating route; JSON bodies capped at 32 KB                                |
| 🚦 Abuse     | 12 auth requests per minute per IP; 5 chat messages per 10 seconds per user                     |
| 📡 Realtime  | Path check, origin check, 1 KB payload cap, heartbeat termination, slow-consumer disconnect     |
| 🔐 Secrets   | Provider and Gemini keys are backend-only; `.env` and `.env.local` are git-ignored              |
| 🗄️ Database  | SSL enforced on both URLs; migrations run only over the direct connection                       |
| 🧾 Errors    | Prisma codes are mapped to safe messages — no connection strings or stack traces reach a client |

---

## 🧪 Testing and verification

```powershell
npm test                  # server and client unit suites
npm run build             # production client build
npm run e2e -w client     # Playwright navigation test
npm run load -w server    # 50-client WebSocket sampling (needs a seeded, running server)
```

| Suite                           | What it covers                                                                            | Result                                                                                |
| ------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `server/tests/core.test.js`     | Health contract, unauthenticated admin rejection, signup validation, provider error shape | ![4 passing](https://img.shields.io/badge/4%20passing-00a888?style=flat-square)       |
| `server/tests/engine.test.js`   | Over formatting, extras, strike rotation, bowler change, wickets, run rate, determinism   | ![6 passing](https://img.shields.io/badge/6%20passing-00a888?style=flat-square)       |
| `client/src/basic.test.jsx`     | Client smoke test                                                                         | ![1 passing](https://img.shields.io/badge/1%20passing-00a888?style=flat-square)       |
| `client/e2e/navigation.spec.js` | Home render and signup navigation                                                         | ![1 passing](https://img.shields.io/badge/1%20passing-00a888?style=flat-square)       |
| `server/tests/ws-load.js`       | 50 clients for 15 s — deliveries, inter-client spread, p95, misses, duplicates            | ![not yet run](https://img.shields.io/badge/not%20yet%20run-8a9a8f?style=flat-square) |

### What is verified, and what is not

| Area                              | Status                | Detail                                                                                                                           |
| --------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Unit and contract tests           | ✅ Verified           | 10 server + 1 client tests pass locally                                                                                          |
| Production build                  | ✅ Verified           | Vite build completes                                                                                                             |
| Provider integration              | ✅ Verified           | `GET /api/provider/matches` returned 25 live fixtures with real score snapshots                                                  |
| Database migration and seed       | ⚠️ Pending            | Outbound TCP/5432 to Neon is blocked from the build runner                                                                       |
| Simulator and replay against Neon | ⚠️ Pending            | Depends on the migration above                                                                                                   |
| 50-client load sampling           | ⚠️ Pending            | Needs a seeded, running server                                                                                                   |
| Gemini behaviour                  | ⚠️ Unverified         | No key configured in this environment                                                                                            |
| Dependency audit                  | ✅ Clean (production) | `npm audit --omit=dev` reports 0 vulnerabilities                                                                                 |
| Dependency audit (full)           | ⚠️ 4 high             | Prisma 6 **development CLI** transitives; the offered fix is the Prisma 7 major upgrade, deferred until migrations can be tested |

---

## 📦 Deployment

| #   | Step                       | Detail                                                                                                      |
| --- | -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1   | **Build the client**       | `npm run build`, then serve `client/dist` from any static host or CDN                                       |
| 2   | **Host the API**           | An always-on Node service with WebSocket support — not a short-lived serverless function                    |
| 3   | **Provision the database** | Hosted PostgreSQL, then `prisma migrate deploy` over the direct URL                                         |
| 4   | **Set configuration**      | `DATABASE_URL`, `DIRECT_URL`, a strong `JWT_SECRET`, `CLIENT_URL`, `NODE_ENV=production`, admin credentials |
| 5   | **Pin one simulator**      | Exactly one process with `SIMULATOR_ENABLED=true`; every other replica sets it to `false`                   |
| 6   | **Terminate TLS**          | Serve the API over HTTPS and the socket over `wss://`                                                       |
| 7   | **Watch readiness**        | Point health checks at `/api/health`, and alerting at `/api/health/ready`                                   |

### Scaling path

| Concern today                  | What it needs at scale                                                   |
| ------------------------------ | ------------------------------------------------------------------------ |
| In-process socket registry     | Horizontally distributed gateways behind a WebSocket-aware load balancer |
| In-process fan-out             | Redis Pub/Sub between gateways                                           |
| In-process chat limiter        | Shared rate-limit store                                                  |
| Single simulator by convention | A leader lock that guarantees exactly one writer                         |
| Unbounded replay queries       | Connection pooling, bounded concurrency and backpressure                 |
| Per-event AI calls             | A separate deduplicated job queue with its own quota budget              |

> 🧪 **Not yet proven at scale.** 100,000 concurrent fans have not been tested. The expected limits are memory and file descriptors, network egress, O(connections) broadcast cost, slow-consumer buffers, replay query load, chat throughput and AI quotas. `docs/evaluation-walkthrough.md` works through each one.

---

## 🗂️ Repository layout

```
Cricbuzz/
├─ client/                            React 19 + Vite frontend
│  ├─ src/main.jsx                    Routes, live-feed hook, match centre, auth, admin
│  ├─ src/styles.css                  Tailwind layers and the match-centre design system
│  └─ e2e/navigation.spec.js          Playwright navigation test
├─ server/                            Express 5 API, WebSocket gateway and simulator
│  ├─ src/index.js                    Routes, auth, gateway, delivery loop, commentary queue
│  ├─ src/simulator/engine.js         Weighted outcomes and deterministic delivery maths
│  ├─ src/ai/gemini.js                Grounded commentary, moderation, answers, highlights
│  ├─ src/services/cricket-provider.js  Cached CricketData client
│  ├─ prisma/schema.prisma            Ten models, two enums
│  ├─ prisma/migrations/              Initial PostgreSQL migration
│  ├─ prisma/seed.js                  Teams, players and the demo match
│  ├─ scripts/db-migrate.js           Migration guard that requires a direct URL
│  └─ tests/                          Vitest suites and the WebSocket load sampler
├─ docs/
│  ├─ evaluation-walkthrough.md       Replay, grounding and scale analysis
│  └─ images/                         Banner, layout diagrams and the outcome chart
├─ docker-compose.yml                 PostgreSQL 16 on 5433, optional Redis 7
├─ .env.example                       Every supported environment variable
├─ TASKS.md                           Build log and verification notes
└─ README.md                          This document
```

| File to read first               | Why                                                                 |
| -------------------------------- | ------------------------------------------------------------------- |
| `server/src/index.js`            | The whole backend — routes, gateway and simulator loop in one place |
| `server/src/simulator/engine.js` | The cricket rules, in about thirty lines                            |
| `client/src/main.jsx`            | Every screen and the live-feed hook                                 |
| `server/prisma/schema.prisma`    | The data contract behind all of it                                  |
| `docs/evaluation-walkthrough.md` | The reasoning on replay, grounding and scale                        |

---

## 🧯 Troubleshooting

| Symptom                             | Cause                                                    | Fix                                                                                |
| ----------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `P1012` during migrate              | `DIRECT_URL` is missing                                  | Add the Neon direct/unpooled URL — or `DATABASE_URL_UNPOOLED` — to the root `.env` |
| `P1001` during migrate or seed      | Database unreachable                                     | Check the credential, the Neon project state, and outbound access to port 5432     |
| `P2021` or "schema is not migrated" | Tables do not exist                                      | Run `npm run db:setup`                                                             |
| `503` from `/api/matches`           | Database down or unmigrated                              | Check `/api/health/ready` first, then migrate                                      |
| `502` from `/api/provider/*`        | Missing key, exhausted quota, or provider outage         | Verify `CRICKET_DATA_API_KEY` and the plan; the UI degrades safely meanwhile       |
| `503` when posting chat             | Moderation configured but unreachable                    | Retry, or unset `GEMINI_API_KEY` to fall back to local rules                       |
| No deliveries appear                | Simulator disabled, or the `demo` row is missing         | Set `SIMULATOR_ENABLED=true` and run `npm run db:seed`                             |
| Socket reconnects in a loop         | Production origin rejected, or slow-consumer disconnects | Align `CLIENT_URL` with the browser origin and check throughput                    |
| Prediction returns `409`            | The over already started, or you already predicted it    | Pick the next over                                                                 |

---

## 🗺️ Roadmap

| Status                                                                    | Milestone                                                                         |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| ![done](https://img.shields.io/badge/done-00a888?style=flat-square)       | Monorepo, root scripts, Docker PostgreSQL, environment template                   |
| ![done](https://img.shields.io/badge/done-00a888?style=flat-square)       | Prisma relational schema, initial migration and demo seed                         |
| ![done](https://img.shields.io/badge/done-00a888?style=flat-square)       | JWT authentication, hashed passwords, server-side admin authorisation             |
| ![done](https://img.shields.io/badge/done-00a888?style=flat-square)       | Always-live weighted delivery generator with a persistent sequence                |
| ![done](https://img.shields.io/badge/done-00a888?style=flat-square)       | Match REST surface, predictions and scoring, leaderboard, deterministic Ask       |
| ![done](https://img.shields.io/badge/done-00a888?style=flat-square)       | WebSocket channel with replay buffering, heartbeat and backpressure               |
| ![done](https://img.shields.io/badge/done-00a888?style=flat-square)       | Responsive match centre, auth pages and operations view                           |
| ![done](https://img.shields.io/badge/done-00a888?style=flat-square)       | CricketData provider board, source-labelled apart from the demo                   |
| ![done](https://img.shields.io/badge/done-00a888?style=flat-square)       | Gemini commentary queue, moderation, grounded answers, innings highlights         |
| ![done](https://img.shields.io/badge/done-00a888?style=flat-square)       | Unit, smoke and Playwright suites plus a 50-client load sampler                   |
| ![blocked](https://img.shields.io/badge/blocked-e76624?style=flat-square) | Apply the migration and seed against Neon — outbound 5432 is closed on the runner |
| ![pending](https://img.shields.io/badge/pending-8a9a8f?style=flat-square) | Verify simulator cycles, transactional replay and API flows against Neon          |
| ![pending](https://img.shields.io/badge/pending-8a9a8f?style=flat-square) | Run the real 50-client load test and add Redis horizontal fan-out                 |

---

## 📄 Notes and disclaimer

|                     |                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| **The demo match**  | Explicitly simulated and never presented as a real fixture                                        |
| **Provider scores** | Supplied by CricketData as snapshots, not ball-by-ball events; freshness follows the account plan |
| **Missing data**    | Rendered as an explicit unavailable state — no figure in this project is invented                 |
| **Diagrams**        | The interface images are layout diagrams drawn for this document, not screenshots                 |
| **Licence**         | Not specified yet                                                                                 |

<div align="center">
<br>
<b>KRIKBUZZ LIVE</b> &nbsp;·&nbsp; CRICKET, IN THE MOMENT &nbsp;·&nbsp; REAL FEED + SEPARATE DEMO
</div>
