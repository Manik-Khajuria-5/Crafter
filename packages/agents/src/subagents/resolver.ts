import type { PlannedTodo } from "@crafter/shared";
import { forTask } from "../agent/task-events";
import type { ConflictResolver } from "../orchestrator/merge";
import { CODING_TOOLS } from "../tools/registry";
import { SubAgent, type SubAgentDeps } from "./base";

export const resolver = new SubAgent({
  role: "debugger",
  persona: "an engineer who merges the work of two colleagues",
  rules: [
    "Git left conflict markers in the listed files. The part under HEAD comes from the task described below. The other part comes from tasks that are already merged.",
    "Keep what both sides were trying to do. Never drop a feature to make the conflict go away.",
    "Remove every conflict marker. The result must be complete, working code.",
    "Edit files only. Never run git commit, git merge, git reset or git checkout.",
    "Change nothing outside the listed files unless the merged code cannot work otherwise.",
  ],
  tools: CODING_TOOLS,
  maxSteps: 20,
  writesCode: true,
});

const detailFor = (todo: PlannedTodo) => `Resolve the merge conflicts for this task.\n\nWhat the task was about:\n${todo.title}\n${todo.detail}`;

export function conflictResolver(deps: SubAgentDeps): ConflictResolver {
  return async ({ todo, files, sandbox }) => {
    const task = { title: `Merge "${todo.title}"`, detail: detailFor(todo), files };
    const report = await resolver.run(task, { ...deps, sandbox, onEvent: forTask(deps.onEvent, todo.key) });
    return report.ok;
  };
}
