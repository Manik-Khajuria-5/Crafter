# @crafter/web

The browser app for Crafter. People describe an app, watch the build stream in, look at the live preview, and keep asking for changes.

## Stack

- React 19, Vite 7 and React Router 7
- Tailwind CSS 4 with shadcn-style components in `src/components/ui`
- TanStack Query for server state and better-auth for sessions
- Server-sent events for run progress, shiki for code and sonner for toasts

## Running it

The web app talks to `apps/api`, so start the infrastructure, the API and the worker first.

```sh
bun run infra:up
bun --filter @crafter/api dev
bun --filter @crafter/worker dev
bun --filter @crafter/web dev
```

The app runs on http://localhost:5173. Point it at another API with `VITE_API_URL`. The default is `http://localhost:3001`.

## Scripts

| Script | What it does |
|---|---|
| `dev` | Vite dev server with hot reload |
| `build` | Typecheck, then a production build into `dist` |
| `typecheck` | `tsc` over `src`, `e2e` and the configs |
| `lint` | ESLint over `src` and `e2e` |
| `test` | Unit and component tests with `bun test` and happy-dom |
| `test:e2e` | Playwright smoke tests against a fake backend |

Run `bunx playwright install chromium` once before the first `test:e2e`.

## Layout

| Path | Purpose |
|---|---|
| `src/app` | Router, shell, session guard, theme, query client and toasts |
| `src/routes` | Pages that are not part of a feature: home, auth, projects, settings |
| `src/features/builder` | The builder page: layout, header, workspace tabs and `useBuilder` |
| `src/features/chat` | Transcript, composer and the chat panel |
| `src/features/feed` | Tool cards and the live status line |
| `src/features/run` | SSE hook, events reducer and run queries |
| `src/features/preview` | Preview iframe, device sizes and the trouble panel |
| `src/features/code` | File tree and the shiki code viewer |
| `src/features/diff` | Unified diff parser and the changes tab |
| `src/features/projects` | Project list, cards and starting a project from a prompt |
| `src/features/settings` | Profile and coding model settings |
| `src/lib` | API client, auth client, shortcuts and small helpers |
| `e2e` | Playwright specs and the fake backend they use |

Each feature exposes its public pieces through an `index.ts`. Other features import from that entry point and not from the files inside it.

## How a build streams

1. The home prompt creates a project and its first run.
2. `useRunEvents` opens `/runs/:id/events` and resumes from the last seen event id after a reconnect.
3. `feedReducer` drops replayed ids, joins `assistant_delta` chunks into a draft, and tracks the run status and the preview url.
4. The transcript, the status line and the preview all render from that one feed.

## Keyboard shortcuts

| Keys | Action |
|---|---|
| `Mod+1` / `Mod+2` / `Mod+3` | Preview, Code or Changes tab |
| `Mod+.` | Stop the running build |
| `Enter` | Send a follow-up, with `Shift+Enter` for a new line |
| `Mod+Enter` | Submit the home prompt |

`Mod` is Cmd on macOS and Ctrl elsewhere.
