import {
  BuildErrorWatcher,
  DevServer,
  buildProjectContext,
  buildSystemPrompt,
  codingTools,
  runWithRepair,
  type EventSink,
  type ProviderRegistry,
  type RepairResult,
  type Sandbox,
} from "@crafter/agents";

export type BuildDeps = {
  sandbox: Sandbox;
  registry: Pick<ProviderRegistry, "forRole">;
  onEvent: EventSink;
  devServer?: DevServer;
  maxSteps?: number;
};

export type BuildOutcome = { result: RepairResult; previewUrl: string };

export async function buildApp(prompt: string, deps: BuildDeps): Promise<BuildOutcome> {
  const devServer = deps.devServer ?? new DevServer(deps.sandbox);
  const previewUrl = await devServer.ensureRunning();
  await deps.onEvent({ type: "run_started", prompt });
  await deps.onEvent({ type: "preview_ready", url: previewUrl });
  const system = buildSystemPrompt(await buildProjectContext(deps.sandbox, { previewUrl }));
  const coder = deps.registry.forRole("coder");
  const watcher = new BuildErrorWatcher(deps.sandbox, devServer.logPath);
  await watcher.poll();
  const result = await runWithRepair(prompt, {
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
      ...(deps.maxSteps ? { maxSteps: deps.maxSteps } : {}),
    },
  });
  if (result.status === "completed" && result.errors.length === 0) {
    await deps.onEvent({ type: "run_completed", summary: result.text, previewUrl });
  } else {
    const reason = result.errors.length > 0 ? `${result.errors.length} build errors remain` : `agent stopped: ${result.status}`;
    await deps.onEvent({ type: "run_failed", error: reason });
  }
  return { result, previewUrl };
}
