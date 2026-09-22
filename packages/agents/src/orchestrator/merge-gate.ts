import type { EventSink } from "../agent/loop";
import type { BuildError } from "../preview/build-errors";
import type { TestIssue, Verdict } from "../subagents/tester";
import type { FinishedLevel } from "./orchestrate";
import { assignErrors, type OwnedError, type Ownership } from "./ownership";

export const MAX_FIX_ATTEMPTS = 3;

export type FixRequest = { errors: OwnedError[]; issues: TestIssue[]; attempt: number; maxAttempts: number; level: FinishedLevel };

export type MergeGateOptions = {
  check: () => Promise<BuildError[]>;
  onEvent: EventSink;
  ownership: Ownership;
  fix?: (request: FixRequest) => Promise<void>;
  review?: () => Promise<Verdict>;
  maxAttempts?: number;
  signal?: AbortSignal;
};

export type GateVerdict = { passed: boolean; errors: OwnedError[]; issues: TestIssue[]; attempts: number };

async function findErrors({ check, onEvent, ownership }: MergeGateOptions): Promise<OwnedError[]> {
  const errors = assignErrors(await check(), ownership);
  for (const { message, file, task } of errors) {
    await onEvent({ type: "build_error", message, ...(file ? { file } : {}), ...(task ? { task } : {}) });
  }
  return errors;
}

export async function checkLevel(level: FinishedLevel, options: MergeGateOptions): Promise<GateVerdict> {
  const { fix, review, signal, maxAttempts = MAX_FIX_ATTEMPTS } = options;
  const anyDone = [...level.states.values()].some((state) => state.status === "DONE");
  const changed = level.todos.some(({ key }) => level.states.get(key)?.status === "DONE");
  if (!anyDone || (!changed && !level.isLast)) return { passed: true, errors: [], issues: [], attempts: 0 };
  for (let attempts = 0; ; attempts += 1) {
    const errors = await findErrors(options);
    const ready = errors.length === 0 && level.isLast && !signal?.aborted;
    const issues = ready && review ? (await review()).issues : [];
    const clean = errors.length === 0 && issues.length === 0;
    if (clean || !fix || attempts >= maxAttempts || signal?.aborted) return { passed: errors.length === 0, errors, issues, attempts };
    await fix({ errors, issues, attempt: attempts + 1, maxAttempts, level });
  }
}
