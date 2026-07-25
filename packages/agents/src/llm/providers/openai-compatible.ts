import { readSseData } from "../sse";
import type { ChatMessage, ContentBlock, LLMProvider, LLMRequest, LLMResponse, StopReason, StreamEvent, Usage } from "../types";

type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
type WireMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };
type WireUsage = { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } };

export type OpenAICompatibleOptions = { name?: string; apiKey: string; baseURL: string; fetch?: typeof fetch };

export class ProviderHttpError extends Error {
  constructor(readonly status: number, body: string) {
    super(`provider responded ${status}: ${body.slice(0, 500)}`);
    this.name = "ProviderHttpError";
  }
}

function toWireMessages(system: string, messages: ChatMessage[]): WireMessage[] {
  const wire: WireMessage[] = [{ role: "system", content: system }];
  for (const message of messages) {
    const text = message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("\n");
    if (message.role === "assistant") {
      const calls = message.content.flatMap((block): ToolCall[] =>
        block.type === "tool_use"
          ? [{ id: block.id, type: "function", function: { name: block.name, arguments: JSON.stringify(block.input) } }]
          : [],
      );
      wire.push({ role: "assistant", content: text || null, ...(calls.length ? { tool_calls: calls } : {}) });
      continue;
    }
    for (const block of message.content) {
      if (block.type === "tool_result") wire.push({ role: "tool", tool_call_id: block.toolUseId, content: block.content });
    }
    if (text) wire.push({ role: "user", content: text });
  }
  return wire;
}

function parseArguments(raw: string): unknown {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return raw;
  }
}

function mapFinish(reason: string | null | undefined): StopReason {
  if (reason === "stop") return "end_turn";
  if (reason === "tool_calls" || reason === "function_call") return "tool_use";
  if (reason === "length") return "max_tokens";
  if (reason === "content_filter") return "refusal";
  return "other";
}

function mapUsage(usage: WireUsage | undefined): Usage {
  const cached = usage?.prompt_tokens_details?.cached_tokens ?? 0;
  return {
    inputTokens: (usage?.prompt_tokens ?? 0) - cached,
    outputTokens: usage?.completion_tokens ?? 0,
    cacheReadTokens: cached,
    cacheWriteTokens: 0,
  };
}

function buildContent(text: string, calls: ToolCall[]): ContentBlock[] {
  const content: ContentBlock[] = text ? [{ type: "text", text }] : [];
  for (const call of calls) {
    content.push({ type: "tool_use", id: call.id, name: call.function.name, input: parseArguments(call.function.arguments) });
  }
  return content;
}

export class OpenAICompatibleProvider implements LLMProvider {
  readonly name: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: OpenAICompatibleOptions) {
    this.name = options.name ?? "openai-compatible";
    this.fetchImpl = options.fetch ?? fetch;
  }

  private async post(request: LLMRequest, stream: boolean): Promise<Response> {
    const response = await this.fetchImpl(`${this.options.baseURL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      signal: request.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${this.options.apiKey}` },
      body: JSON.stringify({
        model: request.model,
        max_tokens: request.maxTokens,
        messages: toWireMessages(request.system, request.messages),
        ...(request.tools?.length
          ? { tools: request.tools.map((tool) => ({ type: "function", function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } })) }
          : {}),
        ...(stream ? { stream: true, stream_options: { include_usage: true } } : {}),
      }),
    });
    if (!response.ok) throw new ProviderHttpError(response.status, await response.text());
    return response;
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const data = (await (await this.post(request, false)).json()) as {
      model: string;
      choices: { message: { content: string | null; tool_calls?: ToolCall[] }; finish_reason: string }[];
      usage?: WireUsage;
    };
    const choice = data.choices[0];
    return {
      model: data.model,
      content: buildContent(choice?.message.content ?? "", choice?.message.tool_calls ?? []),
      stopReason: mapFinish(choice?.finish_reason),
      usage: mapUsage(data.usage),
    };
  }

  async *stream(request: LLMRequest): AsyncIterable<StreamEvent> {
    const response = await this.post(request, true);
    let model = request.model;
    let text = "";
    let finish: string | undefined;
    let usage: WireUsage | undefined;
    const calls: ToolCall[] = [];
    for await (const data of readSseData(response.body!)) {
      if (data === "[DONE]") break;
      const chunk = JSON.parse(data) as {
        model?: string;
        usage?: WireUsage;
        choices?: { delta: { content?: string; tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[] }; finish_reason?: string }[];
      };
      model = chunk.model ?? model;
      usage = chunk.usage ?? usage;
      const choice = chunk.choices?.[0];
      if (!choice) continue;
      finish = choice.finish_reason ?? finish;
      if (choice.delta.content) {
        text += choice.delta.content;
        yield { type: "text_delta", text: choice.delta.content };
      }
      for (const delta of choice.delta.tool_calls ?? []) {
        let call = calls[delta.index];
        if (!call) {
          call = { id: delta.id ?? `call_${delta.index}`, type: "function", function: { name: delta.function?.name ?? "", arguments: "" } };
          calls[delta.index] = call;
          yield { type: "tool_use_start", id: call.id, name: call.function.name };
        }
        const fragment = delta.function?.arguments ?? "";
        call.function.arguments += fragment;
        if (fragment) yield { type: "tool_input_delta", id: call.id, partialJson: fragment };
      }
    }
    yield {
      type: "done",
      response: { model, content: buildContent(text, calls.filter(Boolean)), stopReason: mapFinish(finish), usage: mapUsage(usage) },
    };
  }
}
