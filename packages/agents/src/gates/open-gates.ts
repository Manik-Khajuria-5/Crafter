import { FakeProvider, callTool } from "../llm/providers/fake";
import type { LLMRequest } from "../llm/types";

export type GateAnswers = { triage?: unknown; complexity?: unknown; clarify?: unknown; preferences?: unknown; design?: unknown };

const DEFAULTS: Required<GateAnswers> = {
  triage: { kind: "build" },
  complexity: { reason: "one screen", isComplex: false },
  clarify: { questions: [] },
  preferences: { questions: [] },
  design: {},
};

export function gateProvider(answers: GateAnswers = {}): FakeProvider {
  const respond = (request: LLMRequest) => {
    const name = request.tools?.[0]?.name as keyof GateAnswers;
    return callTool(`gate-${name}`, name, answers[name] ?? DEFAULTS[name]);
  };
  return new FakeProvider(Array.from({ length: 30 }, () => respond));
}
