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
    yield { type: "done", response: await this.complete(request) };
  }
}
