import { clarifyingQuestions, classifyComplexity, triage, type ChatMessage, type ComplexityCache, type EventSink, type GateDeps } from "@crafter/agents";
import type { Answer, RunJob } from "@crafter/shared";

export type GateChainDeps = {
  registry: GateDeps["registry"];
  onEvent: EventSink;
  complexity: ComplexityCache;
  history: ChatMessage[];
  firstBuild: boolean;
  signal?: AbortSignal;
};

export type GateVerdict = "build" | "answered" | "paused";

export async function runGates(job: RunJob, deps: GateChainDeps): Promise<GateVerdict> {
  const { registry, onEvent, history, signal } = deps;
  const gate: GateDeps = { registry, onEvent, history, ...(signal ? { signal } : {}) };

  const decision = await triage(job.prompt, gate);
  if (decision.kind === "chat") {
    await onEvent({ type: "assistant_text", text: decision.reply });
    await onEvent({ type: "run_completed", summary: decision.reply });
    return "answered";
  }
  if (!deps.firstBuild) return "build";

  const [, questions] = await Promise.all([classifyComplexity(job.prompt, gate, deps.complexity), clarifyingQuestions(job.prompt, gate)]);
  if (questions.length === 0) return "build";
  await onEvent({ type: "clarification_needed", questions });
  return "paused";
}

export function promptWithAnswers(prompt: string, answers: Answer[]): string {
  if (answers.length === 0) return `${prompt}\n\nI skipped your questions. Choose sensible defaults.`;
  const lines = answers.map(({ question, answer }) => `- ${question}\n  ${answer}`);
  return `${prompt}\n\nMy answers to your questions:\n${lines.join("\n")}`;
}
