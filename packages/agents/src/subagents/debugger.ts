import { REPAIR_ERROR_LIMIT } from "../agent/repair";
import { formatBuildErrors, type BuildError } from "../preview/build-errors";
import { CODING_TOOLS } from "../tools/registry";
import { SubAgent, type SubAgentDeps, type SubAgentReport } from "./base";
import type { TestIssue } from "./tester";

export type DebugRequest = {
  goal: string;
  errors: BuildError[];
  issues: TestIssue[];
  attempt: number;
  maxAttempts: number;
  background?: string;
};

export const debuggerAgent = new SubAgent({
  role: "debugger",
  persona: "an engineer who finds root causes and fixes them with small changes",
  rules: [
    "Read every file named in the report before you change anything.",
    "Fix the cause. Never silence an error with any, ts-ignore, an empty catch or by deleting the feature.",
    "Change as little as possible. Do not refactor and do not add features.",
    "When two files disagree about a name or a type, follow the one that more files already use.",
    "Your summary says what was wrong and what you changed.",
  ],
  tools: CODING_TOOLS,
  maxSteps: 25,
  writesCode: true,
});

export function debugDetail({ goal, errors, issues, attempt, maxAttempts }: DebugRequest): string {
  const hidden = errors.length - REPAIR_ERROR_LIMIT;
  const parts = [`The app was built for this request:\n${goal}`, `This is fix attempt ${attempt} of ${maxAttempts}.`];
  if (errors.length > 0) {
    const more = hidden > 0 ? `\nand ${hidden} more errors.` : "";
    parts.push(`Build errors:\n${formatBuildErrors(errors.slice(0, REPAIR_ERROR_LIMIT))}${more}`);
  }
  if (issues.length > 0) {
    parts.push(`Problems found in review:\n${issues.map(({ file, message }) => `- ${file ? `${file}: ` : ""}${message}`).join("\n")}`);
  }
  parts.push("Fix all of them, then run npx tsc --noEmit and make sure it is clean.");
  return parts.join("\n\n");
}

export function runDebugger(request: DebugRequest, deps: SubAgentDeps): Promise<SubAgentReport> {
  const { background } = request;
  return debuggerAgent.run({ title: "Fix the app", detail: debugDetail(request), ...(background ? { background } : {}) }, deps);
}
