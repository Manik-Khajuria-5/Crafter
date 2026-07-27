import type { z } from "zod";
import type { Sandbox } from "../sandbox/types";

export type ToolContext = { sandbox: Sandbox; signal?: AbortSignal };

export type ToolOutput = { ok: boolean; output: string };

export type Tool<Schema extends z.ZodType = z.ZodType> = {
  name: string;
  description: string;
  schema: Schema;
  run(input: z.infer<Schema>, context: ToolContext): Promise<ToolOutput>;
};

type ToolDefinition<Schema extends z.ZodType> = {
  name: string;
  description: string;
  schema: Schema;
  run(input: z.infer<Schema>, context: ToolContext): Promise<ToolOutput | string>;
};

export function defineTool<Schema extends z.ZodType>(definition: ToolDefinition<Schema>): Tool<Schema> {
  return {
    ...definition,
    async run(input, context) {
      const result = await definition.run(input, context);
      return typeof result === "string" ? { ok: true, output: result } : result;
    },
  };
}

export const failure = (output: string): ToolOutput => ({ ok: false, output });

export const MAX_OUTPUT_CHARS = 60_000;

export function truncate(text: string, limit = MAX_OUTPUT_CHARS): string {
  if (text.length <= limit) return text;
  const head = text.slice(0, Math.floor(limit * 0.4));
  const tail = text.slice(text.length - Math.floor(limit * 0.6));
  return `${head}\n\n[... ${text.length - head.length - tail.length} characters omitted ...]\n\n${tail}`;
}
