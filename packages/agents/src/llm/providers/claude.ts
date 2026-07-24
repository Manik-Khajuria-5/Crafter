import Anthropic from "@anthropic-ai/sdk";
import type { LLMProvider, LLMRequest, LLMResponse, StreamEvent } from "../types";
import { buildParams, fromClaudeContent, mapStopReason, mapUsage, type ClaudeMessage } from "./claude-wire";

export type ClaudeProviderOptions = {
  apiKey?: string;
  baseURL?: string;
  fetch?: typeof fetch;
  maxRetries?: number;
  fallbacks?: boolean;
};

export class StreamInterruptedError extends Error {
  constructor(override readonly cause: unknown) {
    super(`stream interrupted: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = "StreamInterruptedError";
  }
}

export function fromClaudeMessage(message: ClaudeMessage): LLMResponse {
  return {
    model: message.model,
    content: fromClaudeContent(message.content),
    stopReason: mapStopReason(message.stop_reason),
    usage: mapUsage(message.usage),
  };
}

export class ClaudeProvider implements LLMProvider {
  readonly name = "anthropic";
  protected readonly client: Anthropic;
  protected readonly fallbacks: boolean;

  constructor(options: ClaudeProviderOptions = {}) {
    this.client = new Anthropic({
      ...(options.apiKey ? { apiKey: options.apiKey } : {}),
      ...(options.baseURL ? { baseURL: options.baseURL } : {}),
      ...(options.fetch ? { fetch: options.fetch } : {}),
      maxRetries: options.maxRetries ?? 2,
    });
    this.fallbacks = options.fallbacks ?? true;
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const params = buildParams(request, { fallbacks: this.fallbacks, eager: false });
    const message = await this.client.beta.messages.create(
      { ...params, stream: false },
      { signal: request.signal },
    );
    return fromClaudeMessage(message);
  }

  async *stream(request: LLMRequest): AsyncIterable<StreamEvent> {
    const params = buildParams(request, { fallbacks: this.fallbacks, eager: true });
    const stream = this.client.beta.messages.stream(params, { signal: request.signal });
    const toolIds = new Map<number, string>();
    try {
      for await (const event of stream) {
        if (event.type === "content_block_start" && event.content_block.type === "tool_use") {
          toolIds.set(event.index, event.content_block.id);
          yield { type: "tool_use_start", id: event.content_block.id, name: event.content_block.name };
        } else if (event.type === "content_block_delta") {
          if (event.delta.type === "text_delta") {
            yield { type: "text_delta", text: event.delta.text };
          } else if (event.delta.type === "input_json_delta") {
            const id = toolIds.get(event.index) ?? "";
            yield { type: "tool_input_delta", id, partialJson: event.delta.partial_json };
          }
        }
      }
      yield { type: "done", response: fromClaudeMessage(await stream.finalMessage()) };
    } catch (error) {
      if (error instanceof Anthropic.APIError || request.signal?.aborted) throw error;
      throw new StreamInterruptedError(error);
    }
  }
}
