import type { PlannedTodo } from "@crafter/shared";
import { stopReason } from "../agent/build";
import type { BudgetCheck, EventSink } from "../agent/loop";
import { forTask } from "../agent/task-events";
import { describeDesign, type Design } from "../gates/designs";
import type { ProviderRegistry } from "../llm/registry";
import { BuildErrorWatcher } from "../preview/build-errors";
import { DevServer } from "../preview/dev-server";
import type { Sandbox } from "../sandbox/types";
import { RoundRecorder, type RoundListener } from "../snapshot/rounds";
import type { SubAgentDeps } from "../subagents/base";
import { runDebugger } from "../subagents/debugger";
import { conflictResolver } from "../subagents/resolver";
import { defaultSkills } from "../subagents/skills";
import { TEAM } from "../subagents/team";
import { runTester } from "../subagents/tester";
import { LevelMerger } from "./merge";
import { checkLevel, type FixRequest, type GateVerdict } from "./merge-gate";
import { NOTES_RULE, TeamNotes } from "./notes";
import { orchestrate, type FinishedLevel, type TaskContext, type TaskOutcome, type TaskState } from "./orchestrate";
import { describeOwners } from "./ownership";
import { inParallel } from "./parallel";
import { planTodos } from "./planner";
import { summarizeRun } from "./summary";
import { WorktreeManager } from "./worktrees";

export const FIX_TASK = "@fix";
export const REVIEW_TASK = "@review";

export type SavedTodo = PlannedTodo & TaskState;

export type ComplexBuildDeps = {
  sandbox: Sandbox;
  registry: Pick<ProviderRegistry, "forRole">;
  onEvent: EventSink;
  devServer?: DevServer;
  background?: string;
  design?: Design;
  saved?: SavedTodo[];
  onRound?: RoundListener;
  firstRound?: number;
  budget?: BudgetCheck;
  signal?: AbortSignal;
};

export type ComplexOutcome = { status: "completed" | "failed" | "stopped"; previewUrl: string };

const WORKTREE_RULE = "You work on your own copy of the project. It is merged when you finish, so the preview does not show your changes yet.";

const planOnly = ({ key, title, detail, role, dependsOn, files }: SavedTodo): PlannedTodo => ({ key, title, detail, role, dependsOn, files });

const titlesOf = ({ todos, states }: FinishedLevel) => todos.filter(({ key }) => states.get(key)?.status === "DONE").map(({ title }) => title);

export async function runComplexBuild(goal: string, deps: ComplexBuildDeps): Promise<ComplexOutcome> {
  const { sandbox, registry, onEvent, signal, background, saved = [] } = deps;
  const devServer = deps.devServer ?? new DevServer(sandbox);
  const previewUrl = await devServer.ensureRunning();
  if (saved.length > 0) await onEvent({ type: "run_resumed" });
  await onEvent({ type: "preview_ready", url: previewUrl });

  const shared = { registry, onEvent, ...(signal ? { signal } : {}) };
  const { onRound, firstRound } = deps;
  const rounds = new RoundRecorder({ sandbox, onEvent, ...(onRound ? { onRound } : {}), ...(firstRound ? { firstRound } : {}) });
  await rounds.prepare();
  const worktrees = new WorktreeManager(sandbox);
  await worktrees.clear();
  const watcher = new BuildErrorWatcher(sandbox, devServer.logPath);
  await watcher.poll();

  const styled = [background, deps.design ? describeDesign(deps.design) : ""].filter(Boolean).join("\n\n");
  const todos = saved.length > 0 ? saved.map(planOnly) : await planTodos({ prompt: goal, ...(styled ? { background: styled } : {}) }, { ...shared, sandbox });
  if (saved.length === 0) await onEvent({ type: "todo_planned", todos });

  const agentDeps: SubAgentDeps = { ...shared, sandbox, previewUrl, skills: await defaultSkills(), ...(deps.budget ? { budget: deps.budget } : {}) };
  const notes = await TeamNotes.load(sandbox);
  const merger = new LevelMerger({ sandbox, onEvent, resolve: conflictResolver(agentDeps) });
  const wholeApp = `The whole app, for orientation only:\n${goal}`;

  const runTask = async (todo: PlannedTodo, context: TaskContext): Promise<TaskOutcome> => {
    const { title, detail, files, key, role } = todo;
    const task = { title, detail, files, background: [wholeApp, role === "uiExpert" ? styled : background, notes.describe(), context.background].filter(Boolean).join("\n\n") };
    const report = await TEAM[role].run(task, {
      ...agentDeps,
      sandbox: context.sandbox ?? sandbox,
      onEvent: forTask(onEvent, key),
      extraTools: [notes.toolFor(title)],
      extraRules: [WORKTREE_RULE, NOTES_RULE],
    });
    return { ok: report.ok, summary: report.ok ? report.summary : `stopped early: ${report.status}` };
  };

  const fix = async ({ level, ...request }: FixRequest) => {
    const known = [describeOwners(request.errors, todos, level.states), notes.describe()].filter(Boolean).join("\n\n");
    const work = runDebugger({ ...request, goal, ...(known ? { background: known } : {}) }, { ...agentDeps, onEvent: forTask(onEvent, FIX_TASK) });
    await work.catch(() => undefined);
  };

  const review = () => {
    const task = { title: "Review the finished app", detail: `The user asked for:\n${goal}` };
    return runTester(task, { ...agentDeps, onEvent: forTask(onEvent, REVIEW_TASK) }).catch(() => ({ passed: true, issues: [], conclusive: false }));
  };

  let verdict: GateVerdict | undefined;
  const closeLevel = async (level: FinishedLevel): Promise<boolean> => {
    const ownership = { todos, touched: merger.touched };
    verdict = await checkLevel(level, { check: () => watcher.check(), onEvent, ownership, fix, review, ...(signal ? { signal } : {}) });
    await rounds.record({ text: titlesOf(level).join(", ") || "No finished work" });
    return verdict.passed;
  };

  const { before, land, after } = merger;
  const finished = new Map(saved.map(({ key, status, summary }) => [key, { status, summary }]));
  const { states } = await orchestrate(todos, {
    onEvent,
    runTask,
    finished,
    strategy: inParallel({ worktrees, before, land, after }),
    afterLevel: closeLevel,
    ...(signal ? { signal } : {}),
  });

  if (signal?.aborted) {
    await rounds.record({ text: "Stopped early" });
    await onEvent({ type: "run_stopped", reason: stopReason(signal) });
    return { status: "stopped", previewUrl };
  }
  const done = [...states.values()].some((state) => state.status === "DONE");
  if (done && !verdict) await closeLevel({ todos, states, isLast: true });
  if (!done || !verdict?.passed) {
    const reason = [...states.values()].find((state) => state.status === "FAILED")?.summary ?? "no todo was finished";
    await onEvent({ type: "run_failed", error: done ? `${verdict?.errors.length ?? 0} build errors remain` : `nothing could be built: ${reason}` });
    return { status: "failed", previewUrl };
  }
  const summary = await summarizeRun({ goal, todos, states, issues: verdict.issues }, shared);
  await onEvent({ type: "run_completed", summary, previewUrl });
  return { status: "completed", previewUrl };
}
