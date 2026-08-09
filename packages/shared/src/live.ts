import { z } from "zod";
import { agentEventSchema, eventEnvelopeSchema, type AgentEvent, type EventEnvelope } from "./events";

export const runEventsChannel = (runId: string) => `run:${runId}:events`;

export const ephemeralMessageSchema = z.object({ ephemeral: z.literal(true), runId: z.string(), event: agentEventSchema });

export const liveMessageSchema = z.union([eventEnvelopeSchema, ephemeralMessageSchema]);

export type EphemeralMessage = z.infer<typeof ephemeralMessageSchema>;
export type LiveMessage = EventEnvelope | EphemeralMessage;

export const isEphemeral = (message: LiveMessage): message is EphemeralMessage => "ephemeral" in message;

export const EPHEMERAL_EVENTS: ReadonlySet<AgentEvent["type"]> = new Set(["assistant_delta"]);

export function parseLiveMessage(raw: string): LiveMessage | undefined {
  try {
    const parsed = liveMessageSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}
