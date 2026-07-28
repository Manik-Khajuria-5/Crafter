import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { FakeSandbox } from "../sandbox/fake";
import { ToolRegistry, codingTools } from "./registry";
import { readFileTool } from "./files";
import { defineTool } from "./tool";

const context = () => ({ sandbox: new FakeSandbox({ "a.txt": "hello" }) });

describe("ToolRegistry", () => {
  test("produces JSON schemas with defaults left optional", () => {
    const spec = codingTools().specs().find((tool) => tool.name === "list_files");
    expect(spec?.inputSchema).toMatchObject({ type: "object", properties: { path: { type: "string", default: "." } } });
    expect(spec?.inputSchema).not.toHaveProperty("$schema");
    expect((spec?.inputSchema.required as string[] | undefined) ?? []).not.toContain("path");
  });

  test("validates input before running a tool", async () => {
    const result = await codingTools().dispatch("read_file", { path: 42 }, context());
    expect(result.ok).toBe(false);
    expect(result.output).toStartWith("INVALID_INPUT for read_file: path:");
  });

  test("reports unknown tools and thrown errors as failures", async () => {
    const boom = defineTool({
      name: "boom",
      description: "always throws",
      schema: z.object({}),
      run: async () => {
        throw new Error("kaput");
      },
    });
    const registry = codingTools().with(boom);
    expect((await registry.dispatch("nope", {}, context())).output).toContain("unknown tool");
    expect(await registry.dispatch("boom", {}, context())).toEqual({ ok: false, output: "boom failed: kaput" });
  });

  test("can narrow and rejects duplicates", () => {
    expect(codingTools().only("read_file", "list_files").names).toEqual(["read_file", "list_files"]);
    expect(() => new ToolRegistry([readFileTool, readFileTool])).toThrow("duplicate tool name");
  });
});
