import { z } from "zod";
import type { JsonSchema, ToolSpec } from "../llm/types";
import { runCommandTool } from "./command";
import { editFileTool } from "./edit";
import { listFilesTool, readFileTool, writeFileTool } from "./files";
import { failure, type Tool, type ToolContext, type ToolOutput } from "./tool";
import { guardOutput } from "./untrusted";

export function toInputSchema(schema: z.ZodType): JsonSchema {
  const inputSchema = z.toJSONSchema(schema, { io: "input" }) as JsonSchema;
  delete inputSchema.$schema;
  return inputSchema;
}

export function toToolSpec(tool: Tool): ToolSpec {
  return { name: tool.name, description: tool.description, inputSchema: toInputSchema(tool.schema) };
}

export class ToolRegistry {
  private readonly tools = new Map<string, Tool>();

  constructor(tools: Tool[]) {
    for (const tool of tools) {
      if (this.tools.has(tool.name)) throw new Error(`duplicate tool name: ${tool.name}`);
      this.tools.set(tool.name, tool);
    }
  }

  get names(): string[] {
    return [...this.tools.keys()];
  }

  specs(): ToolSpec[] {
    return [...this.tools.values()].map(toToolSpec);
  }

  with(...extra: Tool[]): ToolRegistry {
    return new ToolRegistry([...this.tools.values(), ...extra]);
  }

  only(...names: string[]): ToolRegistry {
    return new ToolRegistry([...this.tools.values()].filter((tool) => names.includes(tool.name)));
  }

  async dispatch(name: string, input: unknown, context: ToolContext): Promise<ToolOutput> {
    const tool = this.tools.get(name);
    if (!tool) return failure(`unknown tool "${name}". Available tools: ${this.names.join(", ")}`);
    const parsed = tool.schema.safeParse(input);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
      return failure(`INVALID_INPUT for ${name}: ${issues.join("; ")}. Received: ${JSON.stringify(input)?.slice(0, 500)}`);
    }
    try {
      const result = await tool.run(parsed.data, context);
      return { ...result, output: guardOutput(result.output) };
    } catch (error) {
      return failure(`${name} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export const CODING_TOOLS: Tool[] = [readFileTool, listFilesTool, writeFileTool, editFileTool, runCommandTool];

export const codingTools = (): ToolRegistry => new ToolRegistry(CODING_TOOLS);
