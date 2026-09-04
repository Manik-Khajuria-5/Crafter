import type { z } from "zod";
import type { EventSink } from "../agent/loop";
import { toInputSchema } from "../tools/registry";
import { usageEvent } from "./pricing";
import type { ResolvedModel } from "./registry";
import { collectStream, textOf, toolUsesOf, type ChatMessage, type LLMResponse } from "./types";

export type StructuredOptions<Schema extends z.ZodObject> = {
  model: ResolvedModel;
  system: string;
  messages: ChatMessage[];
  name: string;
  description: string;
  schema: Schema;
  attempts?: number;
  maxTokens?: number;
  onEvent?: EventSink;
  signal?: AbortSignal;
};

export class StructuredOutputError extends Error {
  constructor(
    readonly output: string,
    readonly issues: string[],
  ) {
    super(`model did not return a valid ${output}: ${issues.join("; ")}`);
    this.name = "StructuredOutputError";
  }
}

export const STRUCTURED_ATTEMPTS = 3;
export const STRUCTURED_MAX_TOKENS = 8_000;

type Candidate = { input: unknown; callId?: string };

export function parseJsonText(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text)?.[1] ?? text;
  const start = fenced.indexOf("{");
  const end = fenced.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  try {
    return JSON.parse(fenced.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

function candidateFrom(response: LLMResponse, name: string): Candidate {
  const call = toolUsesOf(response.content).find((block) => block.name === name);
  return call ? { input: call.input, callId: call.id } : { input: parseJsonText(textOf(response.content)) };
}

function correction(response: LLMResponse, name: string, issues: string[]): ChatMessage[] {
  const text = `That ${name} was not valid: ${issues.join("; ")}. Call ${name} once more with every problem fixed.`;
  const calls = toolUsesOf(response.content);
  const reply: ChatMessage = {
    role: "user",
    content: calls.length > 0 ? calls.map((call) => ({ type: "tool_result", toolUseId: call.id, content: text, isError: true })) : [{ type: "text", text }],
  };
  return response.content.length > 0 ? [{ role: "assistant", content: response.content }, reply] : [reply];
}

export async function generateStructured<Schema extends z.ZodObject>(options: StructuredOptions<Schema>): Promise<z.infer<Schema>> {
  const { model, name, schema } = options;
  const inputSchema = toInputSchema(schema);
  const attempts = options.attempts ?? STRUCTURED_ATTEMPTS;
  const messages = [...options.messages];
  let issues: string[] = [];

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const response = await collectStream(
      model.llm.stream({
        model: model.model,
        maxTokens: Math.min(model.maxTokens, options.maxTokens ?? STRUCTURED_MAX_TOKENS),
        system: `${options.system}\n\nAnswer only by calling the ${name} tool exactly once.`,
        messages,
        tools: [{ name, description: options.description, inputSchema }],
        ...(model.effort ? { effort: model.effort } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
      }),
    );
    await options.onEvent?.(usageEvent(response));
    if (response.stopReason === "refusal") throw new StructuredOutputError(name, ["the model refused"]);
    const parsed = schema.safeParse(candidateFrom(response, name).input);
    if (parsed.success) return parsed.data;
    issues = parsed.error.issues.map((issue) => `${issue.path.join(".") || name}: ${issue.message}`);
    messages.push(...correction(response, name, issues));
  }
  throw new StructuredOutputError(name, issues);
}
