# ADR-001: Overall architecture

Status: accepted

## Context

Crafter turns a plain-language prompt into a running React app. A build takes minutes, calls a model dozens of times and runs untrusted code. The browser has to see progress live, survive reconnects and show the app as it changes.

## Decision

```
apps/web ──REST──▶ apps/api ──enqueue──▶ BullMQ "run-agent"
   ▲                  │                         │
   └──── SSE ◀── Redis pub/sub ◀── apps/worker ─┘
                                       │
                         E2B sandbox (Vite template) + Postgres
```

1. **Bun and Turborepo monorepo.** Apps are `web`, `api`, `worker`, `cli`, `react-template` and `sandbox-template`. Libraries are `shared`, `db`, `agents`, `queue` and `config`.
2. **The API never imports the agent runtime.** It validates input, writes rows and enqueues a job. The worker owns everything slow or heavy, so API latency does not depend on model latency and the two scale apart.
3. **The agent loop takes side effects as callbacks.** `onEvent`, `onStep`, `onRound` and `budget` are injected. The loop has no database or HTTP code, so it runs the same in the CLI, the worker and tests.
4. **Run status is derived only from events.** `STATUS_FOR_EVENT` in `@crafter/shared` maps event types to statuses. The worker persists the event and applies the status in one place, so the event log and `runs.status` cannot disagree.
5. **Every run gets a sandbox built from a pre-baked template.** The template already has dependencies installed and a git repository, so a sandbox is ready in seconds. Code is never run on our own hosts.
6. **Events are persisted, then published.** Postgres keeps the full ordered log for replay. Redis pub/sub fans out live events. SSE clients send `Last-Event-ID`, get the missed rows from Postgres, and then tail Redis.
7. **Models are chosen per role.** Claude is the default (Opus for planning, Sonnet for coding, Haiku for triage). Any role can be pointed at an OpenAI-compatible provider through the environment.

## Consequences

- Adding a feature to the agent rarely touches the API, and the reverse.
- Tests use `FakeProvider`, `FakeSandbox` and in-memory PGlite, so the whole pipeline is tested offline.
- Redis is required at runtime for the queue, pub/sub and the per-project lock.
- Durable resume after a worker crash is not covered here. See [ADR-002](002-durable-execution.md).
