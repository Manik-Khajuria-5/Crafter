import type { EventSink } from "../agent/loop";
import type { BuildError } from "../preview/build-errors";
import type { FinishedLevel } from "./orchestrate";
import { assignErrors, type OwnedError, type Ownership } from "./ownership";

export type MergeGateOptions = {
  check: () => Promise<BuildError[]>;
  onEvent: EventSink;
  ownership: Ownership;
};

export type GateVerdict = { passed: boolean; errors: OwnedError[] };

export async function checkLevel(level: FinishedLevel, { check, onEvent, ownership }: MergeGateOptions): Promise<GateVerdict> {
  if (level.todos.every(({ key }) => level.states.get(key)?.status !== "DONE")) return { passed: true, errors: [] };
  const errors = assignErrors(await check(), ownership);
  for (const { message, file, task } of errors) {
    await onEvent({ type: "build_error", message, ...(file ? { file } : {}), ...(task ? { task } : {}) });
  }
  return { passed: errors.length === 0, errors };
}
