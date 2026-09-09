# @crafter/agents

The agent runtime. It turns a prompt into code inside a sandbox. It has no database, HTTP or queue code; callers inject every side effect.

## Modules

| Path | What it does |
|---|---|
| `llm/types.ts` | Provider-neutral messages, tool specs, stream events and usage |
| `llm/providers/claude.ts` | Claude Messages adapter with streaming and eager tool input |
| `llm/providers/openai-compatible.ts` | Chat Completions adapter for other providers |
| `llm/registry.ts` | Model choice per role, overridable with `MODEL_<ROLE>=provider:model` |
| `llm/retry.ts` | Backoff with jitter on 408, 409, 429, 5xx and dropped streams |
| `llm/pricing.ts` | Dollar cost per call and a per-model usage meter |
| `sandbox/` | `Sandbox` interface, the E2B implementation and an in-memory fake |
| `tools/` | `read_file`, `list_files`, `write_file`, `edit_file`, `run_command` and the zod registry |
| `agent/loop.ts` | Stream, run tools, repeat until the model stops or a limit hits |
| `agent/prompt.ts` | System prompt built from the project's files and dependencies |
| `agent/compact.ts` | Replaces old tool output once history grows large |
| `agent/repair.ts` | Feeds build errors back to the agent, capped at three attempts |
| `agent/resume.ts` | Closes interrupted tool calls so a saved conversation can continue |
| `llm/structured.ts` | Zod-validated answers from any provider, with retries |
| `gates/` | Triage, complexity and clarifying questions, run before a build |
| `snapshot/` | A git commit per round, portable bundles, restore and rewind |
| `preview/dev-server.ts` | Starts Vite in the sandbox and waits for its port |
| `preview/build-errors.ts` | Reads new Vite log lines and `tsc --noEmit` output |

## Running the loop

```ts
const registry = ProviderRegistry.fromEnv();
const coder = registry.forRole("coder");
const result = await runAgentLoop("build a todo app", {
  llm: coder.llm,
  model: coder.model,
  maxTokens: coder.maxTokens,
  system: buildSystemPrompt(await buildProjectContext(sandbox)),
  tools: codingTools(),
  context: { sandbox },
  onEvent: (event) => sink.write(event),
  budget: (step) => budgets.reserve(runId, step),
  signal: controller.signal,
});
```

### Hooks

| Option | Called |
|---|---|
| `onEvent` | For every `AgentEvent`: deltas, text, tool calls and results, usage |
| `onStep` | After each model call, with the running usage total |
| `onRound` | Once, when the loop returns |
| `budget` | Before each model call. Returning `false` ends the run as `budget_exhausted` |

### Result status

`completed`, `max_steps`, `refused`, `aborted` or `budget_exhausted`. A run that is aborted between tool calls records the skipped calls as cancelled, so the history can be resumed.

## Testing

`FakeProvider` replays a script of responses, and `FakeSandbox` keeps files in memory and answers commands from registered handlers. Nothing in the test suite touches the network.

```sh
bun test
```

From the repo root, `bun run build-app "a pomodoro timer"` runs the whole flow against E2B. It needs `E2B_API_KEY` and `ANTHROPIC_API_KEY` in `.env`.
