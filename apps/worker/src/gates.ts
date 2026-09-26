import { clarifyingQuestions, classifyComplexity, describePreferences, designVariants, triage, uiPreferenceQuestions, type Design, type ChatMessage, type ComplexityCache, type EventSink, type GateDeps } from "@crafter/agents";
import type { Answer, RunJob } from "@crafter/shared";
import type { Decisions, SavedDesign } from "./decisions";

export type GateChainDeps = {
  registry: GateDeps["registry"];
  onEvent: EventSink;
  complexity: ComplexityCache;
  history: ChatMessage[];
  firstBuild: boolean;
  decisions: Decisions;
  saveDesigns: (designs: Design[]) => Promise<SavedDesign[]>;
  signal?: AbortSignal;
};

export type GateVerdict = "build" | "answered" | "paused";

async function openingGates(job: RunJob, deps: GateChainDeps, gate: GateDeps): Promise<GateVerdict> {
  const decision = await triage(job.prompt, gate);
  if (decision.kind === "chat") {
    await deps.onEvent({ type: "assistant_text", text: decision.reply });
    await deps.onEvent({ type: "run_completed", summary: decision.reply });
    return "answered";
  }
  if (!deps.firstBuild) return "build";
  const sizing = { ...deps.complexity, read: async () => null };
  const [, questions] = await Promise.all([classifyComplexity(job.prompt, gate, sizing), clarifyingQuestions(job.prompt, gate)]);
  if (questions.length === 0) return "build";
  await deps.onEvent({ type: "clarification_needed", questions });
  return "paused";
}

async function designGate(job: RunJob, deps: GateChainDeps, gate: GateDeps): Promise<GateVerdict> {
  const brief = [briefFor(job.prompt, deps.decisions), describePreferences(deps.decisions.preferences)].filter(Boolean).join("\n\n");
  const designs = await designVariants(brief, gate);
  if (designs.length === 0) return "build";
  const saved = await deps.saveDesigns(designs);
  await deps.onEvent({ type: "select_design", variants: saved.map(({ id, title }) => ({ id, title, previewUrl: `/runs/${job.runId}/designs/${id}` })) });
  return "paused";
}

async function preferenceGate(job: RunJob, deps: GateChainDeps, gate: GateDeps): Promise<GateVerdict> {
  const questions = await uiPreferenceQuestions(briefFor(job.prompt, deps.decisions), gate);
  if (questions.length === 0) return "build";
  await deps.onEvent({ type: "ui_preference_needed", questions });
  return "paused";
}

export async function runGates(job: RunJob, deps: GateChainDeps): Promise<GateVerdict> {
  const { registry, onEvent, history, signal, decisions, firstBuild } = deps;
  const gate: GateDeps = { registry, onEvent, history, ...(signal ? { signal } : {}) };
  if (job.kind !== "continue") {
    const verdict = await openingGates(job, deps, gate);
    if (verdict !== "build") return verdict;
  }
  if (!firstBuild || decisions.lastPause === "select_design" || !(await deps.complexity.read())) return "build";
  if (decisions.lastPause !== "ui_preference_needed" && (await preferenceGate(job, deps, gate)) === "paused") return "paused";
  return designGate(job, deps, gate);
}

export function promptWithAnswers(prompt: string, answers: Answer[]): string {
  if (answers.length === 0) return `${prompt}\n\nI skipped your questions. Choose sensible defaults.`;
  const lines = answers.map(({ question, answer }) => `- ${question}\n  ${answer}`);
  return `${prompt}\n\nMy answers to your questions:\n${lines.join("\n")}`;
}

export function briefFor(prompt: string, { lastPause, answers }: Decisions): string {
  return lastPause === "clarification_needed" || answers.length > 0 ? promptWithAnswers(prompt, answers) : prompt;
}
