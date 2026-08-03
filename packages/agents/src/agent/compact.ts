import type { ChatMessage, ContentBlock } from "../llm/types";

export type CompactionOptions = {
  triggerChars?: number;
  keepRecentTurns?: number;
  minResultChars?: number;
  maxInputChars?: number;
};

export const COMPACTION_DEFAULTS: Required<CompactionOptions> = {
  triggerChars: 150_000,
  keepRecentTurns: 6,
  minResultChars: 600,
  maxInputChars: 2_000,
};

const COMPACTED_MARKER = "[earlier ";

function blockChars(block: ContentBlock): number {
  if (block.type === "text") return block.text.length;
  if (block.type === "tool_result") return block.content.length;
  if (block.type === "tool_use") return JSON.stringify(block.input ?? null).length;
  return JSON.stringify(block.data ?? null).length;
}

export function messageChars(messages: ChatMessage[]): number {
  return messages.reduce((total, message) => total + message.content.reduce((sum, block) => sum + blockChars(block), 0), 0);
}

const hasToolResults = (message: ChatMessage) => message.content.some((block) => block.type === "tool_result");

function shrinkInput(input: unknown, limit: number): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) =>
      typeof value === "string" && value.length > limit ? [key, `[${value.length} characters omitted from history]`] : [key, value],
    ),
  );
}

function compactBlock(block: ContentBlock, names: Map<string, string>, settings: Required<CompactionOptions>): ContentBlock {
  if (block.type === "tool_use") return { ...block, input: shrinkInput(block.input, settings.maxInputChars) };
  if (block.type !== "tool_result" || block.content.length <= settings.minResultChars) return block;
  if (block.content.startsWith(COMPACTED_MARKER)) return block;
  const name = names.get(block.toolUseId) ?? "tool";
  return {
    ...block,
    content: `${COMPACTED_MARKER}${name} output of ${block.content.length} characters removed to save context; run the tool again if you still need it]`,
  };
}

export function compactMessages(messages: ChatMessage[], options: CompactionOptions = {}): ChatMessage[] {
  const settings = { ...COMPACTION_DEFAULTS, ...options };
  if (messageChars(messages) <= settings.triggerChars) return messages;

  const resultTurns = messages.flatMap((message, index) => (hasToolResults(message) ? [index] : []));
  const keepFrom = resultTurns.length > settings.keepRecentTurns ? resultTurns.at(-settings.keepRecentTurns)! : 0;
  const names = new Map<string, string>();
  for (const message of messages) {
    for (const block of message.content) if (block.type === "tool_use") names.set(block.id, block.name);
  }
  return messages.map((message, index) =>
    index >= keepFrom - 1 ? message : { ...message, content: message.content.map((block) => compactBlock(block, names, settings)) },
  );
}
