# Architecture

Crafter has three programs of its own. The **web app** shows a run, the **API** records and streams it, and the **worker** does it.

```mermaid
flowchart LR
  web["Web app<br/>React on Vercel"]
  api["API<br/>Elysia"]
  worker["Worker<br/>agents"]
  redis[("Redis<br/>queue, locks, pub/sub")]
  pg[("Postgres<br/>runs and events")]
  store[("Object storage<br/>git bundles")]
  box["E2B sandbox<br/>one per project"]
  llm["Model providers"]
  vercel["Vercel<br/>published apps"]

  web -- "REST and event stream" --> api
  api -- "queue a run" --> redis
  redis -- "jobs" --> worker
  worker -- "live events" --> redis
  redis -- "live events" --> api
  api --> pg
  worker --> pg
  worker --> llm
  worker --> box
  worker --> store
  worker --> vercel
  web -. "preview frame" .-> box
```

The API never imports the agents and never runs generated code. A slow model cannot slow down the API, and each side scales on its own.

## One run

```mermaid
sequenceDiagram
  actor User
  participant API
  participant Queue as Redis
  participant Worker
  participant Sandbox

  User->>API: prompt
  API->>Queue: lock the project, queue the run
  User->>API: open the event stream
  Worker->>Queue: take the job
  Worker->>Worker: triage, size, questions
  opt something is unclear
    Worker-->>User: questions or mockups
    User->>API: answer
    API->>Queue: queue the rest of the run
  end
  Worker->>Sandbox: open, or restore from the last bundle
  loop each round
    Worker->>Sandbox: write files, run commands
    Worker->>Sandbox: type-check, commit
    Worker-->>User: events, through Redis and the API
  end
  Worker-->>User: run completed, preview ready
```

Every event gets a number and is saved in Postgres before it goes to Redis. A browser that reconnects sends the last number it saw and gets the rest. The API also refetches when it notices a skipped number or when its Redis connection comes back.

A pause ends the job, so a run that waits three days for an answer holds no worker. If a worker crashes, the job is retried once and continues from the saved conversation. A planned shutdown lets active runs finish for up to nine minutes in production, and then stops them. [ADR-002](docs/adr/002-durable-execution.md) has the details.

## A bigger app

```mermaid
flowchart LR
  plan["Planner"] --> level["Next level of tasks"]
  level --> a["Coder<br/>worktree"]
  level --> b["UI expert<br/>worktree"]
  level --> c["Coder<br/>worktree"]
  a --> merge["Merge"]
  b --> merge
  c --> merge
  merge --> check{"Types OK?"}
  check -- "no" --> debug["Debugger"]
  debug --> check
  check -- "yes, more tasks" --> level
  check -- "yes, last level" --> tester["Tester"]
  tester -- "issues" --> debug
  tester -- "clean" --> done["Done"]
```

The planner makes at most eight tasks. Tasks that do not depend on each other form a level and run at the same time. The fix loop runs at most three times for each level.

## Trust boundaries

| Boundary | How it is kept |
| --- | --- |
| Users and each other's projects | Every query filters by owner. A stranger gets the same 404 as for a missing project |
| Generated code and the servers | Code runs only in E2B. The worker refuses to write its own secrets into a sandbox |
| Text from files and websites, and the agents | It is marked as data. Output that looks like instructions gets a warning around it. This lowers the risk but cannot remove it |
| Spending | One step is taken from the account before every model call, in a single SQL statement |
| Users' own model keys | AES-256-GCM with a key that lives outside the database |
| Traffic | Token buckets in Redis for each address, stricter for sign-in and builds. If Redis fails, requests pass |

## Watching it

Both servers open a private port with `/health`, `/ready` and Prometheus `/metrics`. Log lines carry the request, run and project ids. Langfuse shows the model calls of a run when its keys are set.

## Known limits

- Generated apps have no server or shared database.
- Email addresses are not verified, and there is no password reset.
- A user cannot delete their own account. An operator has to do it.
- Work since the last round is lost if the worker and the sandbox die together.
