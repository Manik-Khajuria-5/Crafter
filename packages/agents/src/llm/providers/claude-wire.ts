import type Anthropic from "@anthropic-ai/sdk";
import type { ChatMessage, ContentBlock, LLMRequest, StopReason, ToolSpec, Usage } from "../types";

export type ClaudeMessage = Anthropic.Beta.BetaMessage;
type ClaudeBlock = Anthropic.Beta.BetaContentBlock;
type ClaudeBlockParam = Anthropic.Beta.BetaContentBlockParam;
type ClaudeUsage = Anthropic.Beta.BetaUsage;

export const PROVIDER = "anthropic";
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";

function toBlockParam(block: ContentBlock): ClaudeBlockParam | undefined {
  switch (block.type) {
    case "text":
      return { type: "text", text: block.text };
    case "tool_use":
      return { type: "tool_use", id: block.id, name: block.name, input: block.input };
    case "tool_result":
      return {
        type: "tool_result",
        tool_use_id: block.toolUseId,
        content: block.content,
        is_error: block.isError ?? false,
      };
    case "opaque":
      return block.provider === PROVIDER ? (block.data as ClaudeBlockParam) : undefined;
  }
}

export function toClaudeMessages(messages: ChatMessage[]): Anthropic.Beta.BetaMessageParam[] {
  return messages.map((message) => ({
    role: message.role,
    content: message.content.flatMap((block) => {
      const param = toBlockParam(block);
      return param ? [param] : [];
    }),
  }));
}

export function fromClaudeContent(blocks: ClaudeBlock[]): ContentBlock[] {
  return blocks.map((block): ContentBlock => {
    if (block.type === "text") return { type: "text", text: block.text };
    if (block.type === "tool_use") return { type: "tool_use", id: block.id, name: block.name, input: block.input };
    return { type: "opaque", provider: PROVIDER, data: block };
  });
}

export function toClaudeTools(tools: ToolSpec[] | undefined, eager: boolean): Anthropic.Beta.BetaTool[] | undefined {
  if (!tools || tools.length === 0) return undefined;
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
    ...(eager ? { eager_input_streaming: true } : {}),
  }));
}

export function mapStopReason(reason: ClaudeMessage["stop_reason"]): StopReason {
  switch (reason) {
    case "end_turn":
    case "stop_sequence":
      return "end_turn";
    case "tool_use":
      return "tool_use";
    case "max_tokens":
    case "model_context_window_exceeded":
      return "max_tokens";
    case "refusal":
      return "refusal";
    case "pause_turn":
      return "pause";
    default:
      return "other";
  }
}

export function mapUsage(usage: Pick<ClaudeUsage, "input_tokens" | "output_tokens" | "cache_read_input_tokens" | "cache_creation_input_tokens">): Usage {
  return {
    inputTokens: usage.input_tokens,
    outputTokens: usage.output_tokens,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
  };
}

export function buildParams(request: LLMRequest, options: { fallbacks: boolean; eager: boolean }) {
  const tools = toClaudeTools(request.tools, options.eager);
  return {
    model: request.model,
    max_tokens: request.maxTokens,
    system: request.system,
    messages: toClaudeMessages(request.messages),
    thinking: { type: "adaptive" as const },
    cache_control: { type: "ephemeral" as const },
    ...(request.effort ? { output_config: { effort: request.effort } } : {}),
    ...(tools ? { tools } : {}),
    ...(options.fallbacks ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
  };
}
