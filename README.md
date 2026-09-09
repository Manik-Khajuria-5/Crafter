# Crafter

Describe an app in plain language and Crafter builds it live inside an isolated cloud sandbox.

## Layout

| Path | Purpose |
|---|---|
| `apps/*` | Deployable apps: web, api, worker, cli, sandbox templates |
| `packages/*` | Shared libraries: config, shared, db, queue, storage, agents |

## Getting started

```sh
mise install
bun install
bun run typecheck
bun run test
```

See `apps/web/README.md` for the browser app, and `docs/adr` for how the system is designed.
