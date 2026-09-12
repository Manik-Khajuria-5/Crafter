import { z } from "zod";
import { runCommandTool } from "../tools/command";
import { listFilesTool, readFileTool } from "../tools/files";
import { defineTool, type Tool } from "../tools/tool";
import { SubAgent, type SubAgentDeps, type SubAgentTask } from "./base";

export type TestIssue = { message: string; file?: string | undefined };

export type Verdict = { passed: boolean; issues: TestIssue[]; conclusive: boolean };

export const MAX_ISSUES = 8;

const verdictSchema = z
  .object({
    passed: z.boolean(),
    issues: z
      .array(z.object({ message: z.string().min(1).max(600), file: z.string().optional() }))
      .max(MAX_ISSUES)
      .default([]),
  })
  .refine((value) => value.passed !== value.issues.length > 0, { path: ["issues"], message: "list issues exactly when passed is false" });

export const tester = new SubAgent({
  role: "tester",
  persona: "a careful QA engineer who checks finished work against the request",
  rules: [
    "Never change project files. Read the code and run commands only to check it.",
    "Check that every requested feature exists, is reachable from src/App.tsx and is wired to real state.",
    "Look for broken imports, dead buttons, missing handlers, crashes on empty data and lost user input.",
    "Report only problems a user would notice. Style opinions and possible refactors are not issues.",
    "Describe each issue so an engineer can fix it without asking you anything, and name the file.",
    "Finish by calling report_verdict exactly once.",
  ],
  tools: [readFileTool, listFilesTool, runCommandTool],
  maxSteps: 20,
  writesCode: false,
});

export async function runTester(task: SubAgentTask, deps: SubAgentDeps): Promise<Verdict> {
  let verdict: Verdict | undefined;
  const report: Tool = defineTool({
    name: "report_verdict",
    description: "Record the result of your review. Set passed to true only when there are no issues.",
    schema: verdictSchema,
    async run({ passed, issues }) {
      verdict = { passed, issues, conclusive: true };
      return "recorded";
    },
  });
  await tester.run(task, { ...deps, extraTools: [...(deps.extraTools ?? []), report] });
  return verdict ?? { passed: true, issues: [], conclusive: false };
}
