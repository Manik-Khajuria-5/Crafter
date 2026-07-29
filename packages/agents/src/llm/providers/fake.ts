import type { ContentBlock, LLMProvider, LLMRequest, LLMResponse, StopReason, StreamEvent } from "../types";

export type ScriptStep = LLMResponse | ((request: LLMRequest) => LLMResponse);

export function reply(content: ContentBlock[], stopReason?: StopReason): LLMResponse {
  const hasTools = content.some((block) => block.type === "tool_use");
  return {
    model: "fake-model",
    content,
    stopReason: stopReason ?? (hasTools ? "tool_use" : "end_turn"),
    usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0 },
  };
}

export const say = (text: string): LLMResponse => reply([{ type: "text", text }]);

export const callTool = (id: string, name: string, input: unknown, text?: string): LLMResponse =>
  reply([...(text ? [{ type: "text" as const, text }] : []), { type: "tool_use", id, name, input }]);

export class FakeProvider implements LLMProvider {
  readonly name = "fake";
  readonly requests: LLMRequest[] = [];
  private position = 0;

  constructor(private readonly script: ScriptStep[]) {}

  async complete(request: LLMRequest): Promise<LLMResponse> {
    this.requests.push(structuredClone({ ...request, signal: undefined }));
    const step = this.script[this.position];
    this.position += 1;
    if (!step) throw new Error(`fake provider script exhausted after ${this.script.length} responses`);
    return typeof step === "function" ? step(request) : step;
  }

  async *stream(request: LLMRequest): AsyncIterable<StreamEvent> {
    const response = await this.complete(request);
    for (const block of response.content) {
      if (block.type === "text") yield { type: "text_delta", text: block.text };
    }
    yield { type: "done", response };
  }
}
