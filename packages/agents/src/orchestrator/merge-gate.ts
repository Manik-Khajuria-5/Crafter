import type { EventSink } from "../agent/loop";
import type { BuildError } from "../preview/build-errors";
import type { FinishedLevel } from "./orchestrate";

export type MergeGateOptions = {
  check: () => Promise<BuildError[]>;
  onEvent: EventSink;
};

export type GateVerdict = { passed: boolean; errors: BuildError[] };

export async function checkLevel(level: FinishedLevel, { check, onEvent }: MergeGateOptions): Promise<GateVerdict> {
  if (level.todos.every(({ key }) => level.states.get(key)?.status !== "DONE")) return { passed: true, errors: [] };
  const errors = await check();
  for (const { message, file } of errors) await onEvent({ type: "build_error", message, ...(file ? { file } : {}) });
  return { passed: errors.length === 0, errors };
}
