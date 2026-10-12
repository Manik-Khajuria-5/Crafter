import type { z } from "zod";
import type { EventSink } from "../agent/loop";
import type { ProviderRegistry } from "../llm/registry";
import { StructuredOutputError, generateStructured } from "../llm/structured";
import { textOf, type ChatMessage } from "../llm/types";
import { fenced } from "../tools/untrusted";

export type GateDeps = {
  registry: Pick<ProviderRegistry, "forRole">;
  history?: ChatMessage[];
  onEvent?: EventSink;
  signal?: AbortSignal;
};

export type GateRequest<Schema extends z.ZodObject, Fallback> = {
  name: string;
  description: string;
  system: string;
  prompt: string;
  schema: Schema;
  fallback: Fallback;
};

export const DIGEST_MESSAGES = 8;
export const DIGEST_CHARS = 600;

export function conversationDigest(history: ChatMessage[]): string {
  return history
    .map((message) => ({ role: message.role, text: textOf(message.content).trim() }))
    .filter((message) => message.text.length > 0)
    .slice(-DIGEST_MESSAGES)
    .map(({ role, text }) => `${role}: ${text.length > DIGEST_CHARS ? `${text.slice(0, DIGEST_CHARS)}…` : text}`)
    .join("\n");
}

export function gatePrompt(prompt: string, history: ChatMessage[] = []): string {
  const digest = conversationDigest(history);
  const request = fenced("request", prompt);
  return digest ? `${fenced("conversation", digest)}\n\n${request}` : request;
}

export async function askGate<Schema extends z.ZodObject, Fallback>(
  request: GateRequest<Schema, Fallback>,
  deps: GateDeps,
): Promise<z.infer<Schema> | Fallback> {
  try {
    return await generateStructured({
      model: deps.registry.forRole("triage"),
      system: request.system,
      messages: [{ role: "user", content: [{ type: "text", text: gatePrompt(request.prompt, deps.history) }] }],
      name: request.name,
      description: request.description,
      schema: request.schema,
      ...(deps.onEvent ? { onEvent: deps.onEvent } : {}),
      ...(deps.signal ? { signal: deps.signal } : {}),
    });
  } catch (error) {
    if (error instanceof StructuredOutputError) return request.fallback;
    throw error;
  }
}
