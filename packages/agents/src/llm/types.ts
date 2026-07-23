export type TextBlock = { type: "text"; text: string };

export type ToolUseBlock = { type: "tool_use"; id: string; name: string; input: unknown };

export type ToolResultBlock = {
  type: "tool_result";
  toolUseId: string;
  content: string;
  isError?: boolean;
};

export type OpaqueBlock = { type: "opaque"; provider: string; data: unknown };

export type ContentBlock = TextBlock | ToolUseBlock | ToolResultBlock | OpaqueBlock;

export type ChatRole = "user" | "assistant";

export type ChatMessage = { role: ChatRole; content: ContentBlock[] };

export type JsonSchema = Record<string, unknown>;

export type ToolSpec = { name: string; description: string; inputSchema: JsonSchema };

export type StopReason = "end_turn" | "tool_use" | "max_tokens" | "refusal" | "pause" | "other";

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export type Usage = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

export type LLMRequest = {
  model: string;
  system: string;
  messages: ChatMessage[];
  tools?: ToolSpec[];
  maxTokens: number;
  effort?: Effort;
  signal?: AbortSignal;
};

export type LLMResponse = {
  model: string;
  content: ContentBlock[];
  stopReason: StopReason;
  usage: Usage;
};

export type StreamEvent =
  | { type: "text_delta"; text: string }
  | { type: "tool_use_start"; id: string; name: string }
  | { type: "tool_input_delta"; id: string; partialJson: string }
  | { type: "done"; response: LLMResponse };

export interface LLMProvider {
  readonly name: string;
  complete(request: LLMRequest): Promise<LLMResponse>;
  stream(request: LLMRequest): AsyncIterable<StreamEvent>;
}

export const emptyUsage = (): Usage => ({
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
});

export function addUsage(total: Usage, next: Usage): Usage {
  return {
    inputTokens: total.inputTokens + next.inputTokens,
    outputTokens: total.outputTokens + next.outputTokens,
    cacheReadTokens: total.cacheReadTokens + next.cacheReadTokens,
    cacheWriteTokens: total.cacheWriteTokens + next.cacheWriteTokens,
  };
}

export function textOf(content: ContentBlock[]): string {
  return content
    .filter((block): block is TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");
}

export function toolUsesOf(content: ContentBlock[]): ToolUseBlock[] {
  return content.filter((block): block is ToolUseBlock => block.type === "tool_use");
}

export async function collectStream(events: AsyncIterable<StreamEvent>): Promise<LLMResponse> {
  for await (const event of events) {
    if (event.type === "done") return event.response;
  }
  throw new Error("stream ended without a final response");
}
