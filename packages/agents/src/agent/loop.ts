import type { AgentEvent } from "@crafter/shared";
import {
  addUsage,
  collectStream,
  emptyUsage,
  textOf,
  toolUsesOf,
  type ChatMessage,
  type ContentBlock,
  type Effort,
  type LLMProvider,
  type LLMResponse,
  type StreamEvent,
  type ToolResultBlock,
  type Usage,
} from "../llm/types";
import { costOf, totalInputTokens, type ModelPrice } from "../llm/pricing";
import type { ToolRegistry } from "../tools/registry";
import type { ToolContext } from "../tools/tool";
import { compactMessages, type CompactionOptions } from "./compact";

export type EventSink = (event: AgentEvent) => void | Promise<void>;

export type StepInfo = { step: number; response: LLMResponse; usage: Usage };

export type BudgetCheck = (step: number) => boolean | Promise<boolean>;

export type AgentHooks = {
  onEvent?: EventSink;
  onStep?: (info: StepInfo) => void | Promise<void>;
  onRound?: (result: AgentLoopResult) => void | Promise<void>;
  budget?: BudgetCheck;
};

export type AgentLoopOptions = AgentHooks & {
  llm: LLMProvider;
  model: string;
  maxTokens: number;
  effort?: Effort;
  system: string;
  tools: ToolRegistry;
  context: ToolContext;
  maxSteps?: number;
  compaction?: CompactionOptions | false;
  prices?: Record<string, ModelPrice>;
  signal?: AbortSignal;
};

export type AgentLoopStatus = "completed" | "max_steps" | "refused" | "aborted" | "budget_exhausted";

export type AgentLoopResult = {
  status: AgentLoopStatus;
  text: string;
  messages: ChatMessage[];
  usage: Usage;
  steps: number;
};

export const EVENT_OUTPUT_CHARS = 2_000;

const TRUNCATED_TOOL_INPUT =
  "Your response hit the output limit before this tool call was complete, so it was not run. Split the work into smaller calls, for example several edit_file calls instead of one large write_file.";

async function respond(options: AgentLoopOptions, messages: ChatMessage[], emit: EventSink): Promise<LLMResponse> {
  async function* forward(events: AsyncIterable<StreamEvent>): AsyncIterable<StreamEvent> {
    for await (const event of events) {
      if (event.type === "text_delta") await emit({ type: "assistant_delta", text: event.text });
      yield event;
    }
  }
  return collectStream(
    forward(
      options.llm.stream({
        model: options.model,
        maxTokens: options.maxTokens,
        system: options.system,
        messages,
        tools: options.tools.specs(),
        ...(options.effort ? { effort: options.effort } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
      }),
    ),
  );
}

async function runTools(content: ContentBlock[], options: AgentLoopOptions, emit: EventSink): Promise<ToolResultBlock[]> {
  const results: ToolResultBlock[] = [];
  for (const call of toolUsesOf(content)) {
    await emit({ type: "tool_call", callId: call.id, name: call.name, input: call.input });
    const result = await options.tools.dispatch(call.name, call.input, options.context);
    await emit({
      type: "tool_result",
      callId: call.id,
      name: call.name,
      ok: result.ok,
      output: result.output.slice(0, EVENT_OUTPUT_CHARS),
    });
    results.push({ type: "tool_result", toolUseId: call.id, content: result.output, isError: !result.ok });
  }
  return results;
}

export async function runAgentLoop(input: string | ChatMessage[], options: AgentLoopOptions): Promise<AgentLoopResult> {
  const emit: EventSink = options.onEvent ?? (() => undefined);
  const messages: ChatMessage[] =
    typeof input === "string" ? [{ role: "user", content: [{ type: "text", text: input }] }] : [...input];
  const maxSteps = options.maxSteps ?? 40;
  let usage = emptyUsage();
  let text = "";
  const finish = async (status: AgentLoopStatus, steps: number): Promise<AgentLoopResult> => {
    const result: AgentLoopResult = { status, text, messages, usage, steps };
    await options.onRound?.(result);
    return result;
  };

  for (let step = 1; step <= maxSteps; step += 1) {
    if (options.signal?.aborted) return finish("aborted", step - 1);
    if (options.budget && !(await options.budget(step))) return finish("budget_exhausted", step - 1);
    if (options.compaction !== false) messages.splice(0, messages.length, ...compactMessages(messages, options.compaction));
    const response = await respond(options, messages, emit);
    usage = addUsage(usage, response.usage);
    await emit({
      type: "usage",
      inputTokens: totalInputTokens(response.usage),
      outputTokens: response.usage.outputTokens,
      costUsd: costOf(response.model, response.usage, options.prices),
    });
    await options.onStep?.({ step, response, usage });
    messages.push({ role: "assistant", content: response.content });
    const stepText = textOf(response.content);
    if (stepText) {
      text = stepText;
      await emit({ type: "assistant_text", text: stepText });
    }
    if (response.stopReason === "refusal") return finish("refused", step);
    if (response.stopReason === "pause") continue;
    const calls = toolUsesOf(response.content);
    if (calls.length === 0) return finish("completed", step);
    if (response.stopReason === "max_tokens") {
      messages.push({
        role: "user",
        content: calls.map((call) => ({ type: "tool_result", toolUseId: call.id, content: TRUNCATED_TOOL_INPUT, isError: true })),
      });
      continue;
    }
    messages.push({ role: "user", content: await runTools(response.content, options, emit) });
  }
  return finish("max_steps", maxSteps);
}
