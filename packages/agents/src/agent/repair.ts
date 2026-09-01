import { addUsage, type ChatMessage } from "../llm/types";
import { formatBuildErrors, type BuildError } from "../preview/build-errors";
import { runAgentLoop, type AgentLoopOptions, type AgentLoopResult } from "./loop";

export type RepairOptions = {
  loop: AgentLoopOptions;
  check: () => Promise<BuildError[]>;
  maxRepairs?: number;
};

export type RepairResult = AgentLoopResult & { repairs: number; errors: BuildError[] };

export const DEFAULT_MAX_REPAIRS = 3;

export const REPAIR_ERROR_LIMIT = 20;

export function repairPrompt(errors: BuildError[], attempt: number, maxRepairs: number): string {
  const shown = errors.slice(0, REPAIR_ERROR_LIMIT);
  const hidden = errors.length - shown.length;
  return [
    `The app does not build cleanly. Fix these errors (repair attempt ${attempt} of ${maxRepairs}):`,
    formatBuildErrors(shown),
    ...(hidden > 0 ? [`and ${hidden} more errors.`] : []),
    "Read the affected files, fix the root cause, run npx tsc --noEmit again, then summarize what you changed.",
  ].join("\n\n");
}

function merge(previous: AgentLoopResult, next: AgentLoopResult): AgentLoopResult {
  return { ...next, usage: addUsage(previous.usage, next.usage), steps: previous.steps + next.steps };
}

export async function runWithRepair(input: string | ChatMessage[], options: RepairOptions): Promise<RepairResult> {
  const maxRepairs = options.maxRepairs ?? DEFAULT_MAX_REPAIRS;
  const emit = options.loop.onEvent ?? (() => undefined);
  let result = await runAgentLoop(input, options.loop);
  let repairs = 0;

  while (result.status === "completed") {
    const errors = await options.check();
    if (errors.length === 0) return { ...result, repairs, errors };
    for (const error of errors) {
      await emit({ type: "build_error", message: error.message, ...(error.file ? { file: error.file } : {}) });
    }
    if (repairs >= maxRepairs) return { ...result, repairs, errors };
    repairs += 1;
    const request: ChatMessage = { role: "user", content: [{ type: "text", text: repairPrompt(errors, repairs, maxRepairs) }] };
    await options.loop.onMessage?.(request);
    result = merge(result, await runAgentLoop([...result.messages, request], options.loop));
  }
  return { ...result, repairs, errors: [] };
}
