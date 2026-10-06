import { OUT_OF_STEPS } from "../llm/budget";
import type { ProviderRegistry } from "../llm/registry";
import type { ChatMessage } from "../llm/types";
import { BuildErrorWatcher } from "../preview/build-errors";
import { DevServer } from "../preview/dev-server";
import type { Sandbox } from "../sandbox/types";
import { RoundRecorder, type RoundListener } from "../snapshot/rounds";
import { codingTools } from "../tools/registry";
import type { EventSink, MessageListener } from "./loop";
import { buildProjectContext, buildSystemPrompt } from "./prompt";
import { continuation } from "./resume";
import { runWithRepair, type RepairResult } from "./repair";

export type BuildDeps = {
  sandbox: Sandbox;
  registry: Pick<ProviderRegistry, "forRole">;
  onEvent: EventSink;
  devServer?: DevServer;
  maxSteps?: number;
  signal?: AbortSignal;
  history?: ChatMessage[];
  priorSummary?: string;
  onRound?: RoundListener;
  firstRound?: number;
  announced?: boolean;
  onMessage?: MessageListener;
  resume?: ChatMessage[];
};

export type BuildOutcome = { result: RepairResult; previewUrl: string };

export function stopReason(signal: AbortSignal | undefined): string {
  return typeof signal?.reason === "string" ? signal.reason : "stopped by user";
}

function finalEvent(result: RepairResult, previewUrl: string, signal: AbortSignal | undefined) {
  if (result.status === "aborted") return { type: "run_stopped" as const, reason: stopReason(signal) };
  if (result.status === "completed" && result.errors.length === 0) {
    return { type: "run_completed" as const, summary: result.text, previewUrl };
  }
  if (result.status === "budget_exhausted") return { type: "run_failed" as const, error: OUT_OF_STEPS };
  const error = result.errors.length > 0 ? `${result.errors.length} build errors remain` : `agent stopped: ${result.status}`;
  return { type: "run_failed" as const, error };
}

export async function runBuild(prompt: string, deps: BuildDeps): Promise<BuildOutcome> {
  const devServer = deps.devServer ?? new DevServer(deps.sandbox);
  const previewUrl = await devServer.ensureRunning();
  const saved = deps.resume ?? [];
  if (!deps.announced) await deps.onEvent(saved.length > 0 ? { type: "run_resumed" } : { type: "run_started", prompt });
  await deps.onEvent({ type: "preview_ready", url: previewUrl });
  const rounds = new RoundRecorder({
    sandbox: deps.sandbox,
    onEvent: deps.onEvent,
    ...(deps.onRound ? { onRound: deps.onRound } : {}),
    ...(deps.firstRound ? { firstRound: deps.firstRound } : {}),
  });
  await rounds.prepare();
  const extras = { previewUrl, ...(deps.priorSummary ? { priorSummary: deps.priorSummary } : {}) };
  const system = buildSystemPrompt(await buildProjectContext(deps.sandbox, extras));
  const coder = deps.registry.forRole("coder");
  const watcher = new BuildErrorWatcher(deps.sandbox, devServer.logPath);
  await watcher.poll();
  const opening: ChatMessage[] = saved.length > 0 ? continuation(saved) : [{ role: "user", content: [{ type: "text", text: prompt }] }];
  for (const message of opening) await deps.onMessage?.(message);
  const input: ChatMessage[] = [...(deps.history ?? []), ...saved, ...opening];
  const result = await runWithRepair(input, {
    check: () => watcher.check(),
    loop: {
      llm: coder.llm,
      model: coder.model,
      maxTokens: coder.maxTokens,
      ...(coder.effort ? { effort: coder.effort } : {}),
      system,
      tools: codingTools(),
      context: { sandbox: deps.sandbox },
      onEvent: deps.onEvent,
      ...(deps.onMessage ? { onMessage: deps.onMessage } : {}),
      onRound: async (round) => void (await rounds.record(round)),
      ...(deps.maxSteps ? { maxSteps: deps.maxSteps } : {}),
      ...(deps.signal ? { signal: deps.signal } : {}),
    },
  });
  await deps.onEvent(finalEvent(result, previewUrl, deps.signal));
  return { result, previewUrl };
}
