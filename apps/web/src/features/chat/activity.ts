import type { EventEnvelope } from "@crafter/shared/client";
import type { ToolCall } from "@/features/feed/tool-card";

export type ActivityEntry =
  | { key: string; role: "assistant"; text: string; streaming?: boolean }
  | { key: string; role: "error"; text: string }
  | { key: string; role: "tool"; call: ToolCall };

export class ActivityReader {
  private readonly calls = new Map<string, ToolCall>();

  read({ id, runId, event }: EventEnvelope): ActivityEntry[] {
    const key = `${runId}:${id}`;
    if (event.type === "tool_call") {
      const call: ToolCall = { callId: event.callId, name: event.name, input: event.input };
      this.calls.set(`${event.task ?? ""}:${event.callId}`, call);
      return [{ key, role: "tool", call }];
    }
    if (event.type === "tool_result") {
      const call = this.calls.get(`${event.task ?? ""}:${event.callId}`);
      if (call) Object.assign(call, { ok: event.ok, output: event.output });
    }
    if (event.type === "assistant_text" && event.text.trim()) return [{ key, role: "assistant", text: event.text }];
    if (event.type === "run_failed") return [{ key, role: "error", text: event.error }];
    return [];
  }
}
