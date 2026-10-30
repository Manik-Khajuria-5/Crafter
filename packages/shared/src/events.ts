import { z } from "zod";

export const agentRoleSchema = z.enum(["coder", "uiExpert", "tester", "debugger", "researcher"]);
export type AgentRole = z.infer<typeof agentRoleSchema>;

export const questionSchema = z.object({
  id: z.string(),
  question: z.string(),
  options: z.array(z.string()).optional(),
});
export type Question = z.infer<typeof questionSchema>;

export const answerSchema = z.object({ questionId: z.string(), question: z.string(), answer: z.string() });
export type Answer = z.infer<typeof answerSchema>;

export const plannedTodoSchema = z.object({
  key: z.string(),
  title: z.string(),
  detail: z.string().default(""),
  role: agentRoleSchema,
  dependsOn: z.array(z.string()),
  files: z.array(z.string()).default([]),
});
export type PlannedTodo = z.infer<typeof plannedTodoSchema>;

export const todoStatusSchema = z.enum(["PENDING", "RUNNING", "DONE", "FAILED", "SKIPPED"]);
export type TodoStatus = z.infer<typeof todoStatusSchema>;

const event = <Type extends string, Shape extends z.ZodRawShape>(type: Type, shape: Shape) =>
  z.object({ type: z.literal(type), task: z.string().optional(), ...shape });

export const agentEventSchema = z.discriminatedUnion("type", [
  event("run_queued", {}),
  event("run_started", { prompt: z.string() }),
  event("run_resumed", { answers: z.array(answerSchema).optional(), designId: z.string().optional() }),
  event("assistant_delta", { text: z.string() }),
  event("assistant_text", { text: z.string() }),
  event("tool_call", { callId: z.string(), name: z.string(), input: z.unknown() }),
  event("tool_result", { callId: z.string(), name: z.string(), ok: z.boolean(), output: z.string() }),
  event("round_completed", { round: z.number().int().nonnegative(), commitSha: z.string().optional() }),
  event("preview_ready", { url: z.url() }),
  event("build_error", { message: z.string(), file: z.string().optional() }),
  event("clarification_needed", { questions: z.array(questionSchema).min(1) }),
  event("select_design", {
    variants: z.array(z.object({ id: z.string(), title: z.string(), previewUrl: z.string() })).min(1),
  }),
  event("ui_preference_needed", { questions: z.array(questionSchema).min(1) }),
  event("todo_planned", { todos: z.array(plannedTodoSchema) }),
  event("todo_updated", { key: z.string(), status: todoStatusSchema, summary: z.string().optional() }),
  event("agent_started", { role: agentRoleSchema, title: z.string() }),
  event("agent_finished", { role: agentRoleSchema, title: z.string(), ok: z.boolean(), summary: z.string() }),
  event("usage", {
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
    costUsd: z.number().nonnegative(),
  }),
  event("run_completed", { summary: z.string(), previewUrl: z.string().optional() }),
  event("run_failed", { error: z.string() }),
  event("run_stopped", { reason: z.string().optional() }),
]);

export type AgentEvent = z.infer<typeof agentEventSchema>;
export type AgentEventType = AgentEvent["type"];
export type AgentEventOf<Type extends AgentEventType> = Extract<AgentEvent, { type: Type }>;

export const eventEnvelopeSchema = z.object({
  id: z.number().int().nonnegative(),
  runId: z.string(),
  ts: z.iso.datetime(),
  event: agentEventSchema,
});

export type EventEnvelope = z.infer<typeof eventEnvelopeSchema>;

export function envelope(id: number, runId: string, event: AgentEvent, at = new Date()): EventEnvelope {
  return { id, runId, ts: at.toISOString(), event };
}

export function parseEnvelope(raw: unknown): EventEnvelope {
  return eventEnvelopeSchema.parse(raw);
}
