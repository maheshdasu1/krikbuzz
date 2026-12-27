# Evaluation walkthrough

## Reconnecting fans

Every committed ball has a monotonically increasing match sequence, unique on `(matchId, seq)`. The browser persists the last applied sequence and reconnects with `since`. A socket enters replay mode and joins its match subscription before PostgreSQL history is queried. Publications arriving during that query are buffered. The gateway sends stored rows ascending, drains buffered events above the last delivered sequence, deduplicates by sequence, then switches to live mode. This closes the history/live race. Slow consumers are closed and can replay from PostgreSQL again.

## Preventing invented statistics

Ask requests are classified by fixed supported intents. Safe Prisma reads and deterministic arithmetic produce the answer; no model gets SQL access or authority over numbers. Unsupported questions return the exact insufficient-data response. Current implementation does not invoke Gemini for Ask, so no model-generated numerical answer can diverge from verified values. Gemini generation and response validation remain unimplemented.

## What breaks at 100,000 fans

One process reaches file-descriptor, memory, CPU and network-egress limits; broadcasting each ball is O(connections), and slow clients accumulate buffers. Fan-in replay can overload PostgreSQL without pooling and bounded query concurrency. Chat rate limits are process-local. AI quotas/latency are unsuitable per-fan. Scale with horizontally distributed WebSocket gateways behind a WebSocket-capable load balancer, Redis Pub/Sub for fanout and shared rate limits, exactly one simulator leader, PostgreSQL pooling, bounded replay, backpressure and separately queued, deduplicated AI jobs. No 100,000-client test has been run.
