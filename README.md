# Crafter

Describe a web app in plain language and watch a team of AI agents plan it, write it and check it in a live preview. Then change it by chatting, go back to any version, or publish it.

## What it does

- Asks up to three questions when a request is vague, and offers three mockups for bigger apps.
- Splits bigger apps into tasks with dependencies. Agents work in parallel, each on its own git worktree.
- Type-checks the app after every merge, fixes what broke, and has a tester review the result.
- Streams every step to the browser and continues after a lost connection or a crashed worker.
- Runs generated code only in an isolated E2B sandbox, one for each project.
- Publishes finished apps to Vercel.

[ARCHITECTURE.md](ARCHITECTURE.md) explains how the parts fit together. The decisions behind them are in [docs/adr](docs/adr).

## Running it locally

You need [mise](https://mise.jdx.dev) or Bun 1.4.5, Docker, and keys for [Anthropic](https://console.anthropic.com) and [E2B](https://e2b.dev).

```sh
mise install
bun install
cp .env.example .env
bun run infra:up
```

Fill in `ANTHROPIC_API_KEY`, `E2B_API_KEY` and `BETTER_AUTH_SECRET` in `.env`. Delete the optional lines you leave empty. Then create the tables and build the sandbox template, once:

```sh
bun --env-file=.env packages/db/src/migrate.ts
(cd apps/sandbox-template && bun --env-file=../../.env src/build.ts dev)
bun run dev
```

The app opens on http://localhost:5173.

| Optional setting | What it turns on |
| --- | --- |
| `VERCEL_TOKEN`, `PUBLISH_DOMAIN` | Publishing apps |
| `KEY_ENCRYPTION_KEY` | Users adding their own Anthropic key. Make one with `openssl rand -base64 32` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in |
| `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` | Traces of every model call |
| `ACCESS_MODE=invite` | Sign-up for invited people only |

## Who can use it

`bun run access` manages invites, guest links and administrators. Run it without arguments to see the commands. `bun run access make-admin <email>` opens the Admin page for an account that already exists.

Email addresses are not verified. An invite says who may sign up, but it does not prove that the person owns the address.

## Checks

| Command | What it does |
| --- | --- |
| `bun run typecheck`, `bun run lint` | Types and style |
| `bun run test` | Unit and integration tests, with Postgres in memory and fake models |
| `bun run --cwd apps/web test:e2e` | Browser tests against a fake backend |
| `bun run --cwd apps/load start` | [k6](https://k6.io) load test of the event streams, against a local API started with `TRUSTED_PROXY_HOPS=1` |

## Layout

| Path | Purpose |
| --- | --- |
| `apps/web`, `apps/api`, `apps/worker` | The product |
| `apps/cli` | Builds an app from the terminal, and manages access |
| `apps/ops`, `apps/load` | Database backups and the load test |
| `apps/react-template`, `apps/sandbox-template` | The starting project inside every sandbox |
| `packages/agents` | Models, tools, agents, planning and sandboxes |
| `packages/access`, `db`, `deploy`, `observability`, `queue`, `shared`, `storage` | Libraries used by the apps |
| `deploy` | Kubernetes manifests and the [deployment guide](deploy/README.md) |
