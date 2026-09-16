import type { AgentEvent } from "@crafter/shared";

function describeInput(input: unknown): string {
  if (input && typeof input === "object") {
    const record = input as Record<string, unknown>;
    const target = record.path ?? record.command;
    if (typeof target === "string") return target;
  }
  return "";
}

export function formatEvent(event: AgentEvent): string | undefined {
  switch (event.type) {
    case "run_started":
      return `building: ${event.prompt}\n`;
    case "preview_ready":
      return `preview: ${event.url}\n`;
    case "assistant_delta":
      return event.task ? undefined : event.text;
    case "agent_started":
      return `[${event.role}] ${event.title}\n`;
    case "assistant_text":
      return "\n";
    case "tool_call":
      return `  > ${event.name} ${describeInput(event.input)}\n`;
    case "tool_result":
      return event.ok ? undefined : `  x ${event.name}: ${event.output.split("\n")[0]}\n`;
    case "build_error":
      return `  ! ${event.file ? `${event.file}: ` : ""}${event.message}\n`;
    case "run_completed":
      return `\ndone. open ${event.previewUrl ?? "the preview"}\n`;
    case "run_failed":
      return `\nfailed: ${event.error}\n`;
    default:
      return undefined;
  }
}
