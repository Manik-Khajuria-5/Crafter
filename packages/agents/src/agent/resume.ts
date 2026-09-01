import { toolUsesOf, type ChatMessage } from "../llm/types";

export const INTERRUPTED_TOOL_CALL = "The build was interrupted before this result was saved. Check the current state before you repeat it.";

export const CONTINUE_PROMPT = "The build was interrupted. Check what is already done and continue from there.";

export function closeToolCalls(messages: ChatMessage[]): ChatMessage[] {
  const last = messages.at(-1);
  if (last?.role !== "assistant") return [];
  const calls = toolUsesOf(last.content);
  if (calls.length === 0) return [];
  return [{ role: "user", content: calls.map((call) => ({ type: "tool_result", toolUseId: call.id, content: INTERRUPTED_TOOL_CALL, isError: true })) }];
}

export function continuation(messages: ChatMessage[]): ChatMessage[] {
  if (messages.at(-1)?.role !== "assistant") return [];
  const closed = closeToolCalls(messages);
  return closed.length > 0 ? closed : [{ role: "user", content: [{ type: "text", text: CONTINUE_PROMPT }] }];
}
