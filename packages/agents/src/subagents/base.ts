import type { AgentRole } from "@crafter/shared";
import { buildProjectContext, buildSystemPrompt } from "../agent/prompt";
import { runAgentLoop, type AgentLoopStatus, type BudgetCheck, type EventSink } from "../agent/loop";
import { inAgentScope } from "../agent/scope";
import type { ProviderRegistry } from "../llm/registry";
import type { Usage } from "../llm/types";
import type { Sandbox } from "../sandbox/types";
import type { Tool } from "../tools/tool";
import type { SkillLibrary } from "./skills";
import { ToolRegistry } from "../tools/registry";

export type SubAgentSpec = {
  role: AgentRole;
  persona: string;
  rules: string[];
  tools: Tool[];
  maxSteps: number;
  writesCode: boolean;
};

export type SubAgentTask = { title: string; detail: string; files?: string[]; background?: string };

export type SubAgentDeps = {
  sandbox: Sandbox;
  registry: Pick<ProviderRegistry, "forRole">;
  onEvent: EventSink;
  previewUrl?: string;
  budget?: BudgetCheck;
  signal?: AbortSignal;
  skills?: SkillLibrary;
  extraTools?: Tool[];
  extraRules?: string[];
};

export type SubAgentReport = { ok: boolean; status: AgentLoopStatus; summary: string; steps: number; usage: Usage };

export function taskPrompt(task: SubAgentTask): string {
  const parts = [`# Task: ${task.title}`, task.detail];
  if (task.files && task.files.length > 0) {
    parts.push(`Files this task owns:\n${task.files.map((file) => `- ${file}`).join("\n")}\nStay inside these files unless the task cannot work otherwise.`);
  }
  if (task.background) parts.push(`# Background\n${task.background}`);
  return parts.filter((part) => part.trim().length > 0).join("\n\n");
}

export class SubAgent {
  constructor(readonly spec: SubAgentSpec) {}

  async run(task: SubAgentTask, deps: SubAgentDeps): Promise<SubAgentReport> {
    const { role, persona, rules, tools, maxSteps, writesCode } = this.spec;
    const { title } = task;
    const model = deps.registry.forRole(role);
    await deps.onEvent({ type: "agent_started", role, title });
    const context = await buildProjectContext(deps.sandbox, deps.previewUrl ? { previewUrl: deps.previewUrl } : {});
    const loop = () => runAgentLoop(taskPrompt(task), {
      llm: model.llm,
      model: model.model,
      maxTokens: model.maxTokens,
      ...(model.effort ? { effort: model.effort } : {}),
      system: buildSystemPrompt(context, { role: persona, rules: [...rules, ...(deps.skills?.rulesFor(role) ?? []), ...(deps.extraRules ?? [])], writesCode }),
      tools: new ToolRegistry([...tools, ...(deps.skills?.toolsFor(role) ?? []), ...(deps.extraTools ?? [])]),
      context: { sandbox: deps.sandbox },
      onEvent: deps.onEvent,
      maxSteps,
      ...(deps.budget ? { budget: deps.budget } : {}),
      ...(deps.signal ? { signal: deps.signal } : {}),
    });
    const result = await inAgentScope(title, loop);
    const { status, text, steps, usage } = result;
    const report = { ok: status === "completed", status, summary: text.trim(), steps, usage };
    await deps.onEvent({ type: "agent_finished", role, title, ok: report.ok, summary: report.summary });
    return report;
  }
}
