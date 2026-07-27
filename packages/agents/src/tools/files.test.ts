import { describe, expect, test } from "bun:test";
import { FakeSandbox } from "../sandbox/fake";
import { applyEdits, editFileTool } from "./edit";
import { listFilesTool, readFileTool, writeFileTool } from "./files";

const context = (files: Record<string, string> = {}) => ({ sandbox: new FakeSandbox(files) });

describe("applyEdits", () => {
  test("applies edits in order", () => {
    const result = applyEdits("a b c", [
      { oldText: "a", newText: "x" },
      { oldText: "x b", newText: "y" },
    ]);
    expect(result).toEqual({ ok: true, content: "y c", replacements: 2 });
  });

  test("rejects missing, ambiguous and no-op edits", () => {
    expect(applyEdits("abc", [{ oldText: "z", newText: "y" }])).toMatchObject({ ok: false, error: expect.stringContaining("not found") });
    expect(applyEdits("aa", [{ oldText: "a", newText: "b" }])).toMatchObject({ ok: false, error: expect.stringContaining("2 times") });
    expect(applyEdits("a", [{ oldText: "a", newText: "a" }])).toMatchObject({ ok: false });
  });

  test("replaceAll replaces every occurrence", () => {
    expect(applyEdits("aa", [{ oldText: "a", newText: "b", replaceAll: true }])).toEqual({ ok: true, content: "bb", replacements: 2 });
  });
});

describe("file tools", () => {
  test("edit_file leaves the file untouched when any edit fails", async () => {
    const ctx = context({ "a.ts": "const a = 1;" });
    const result = await editFileTool.run(
      { path: "a.ts", edits: [{ oldText: "1", newText: "2" }, { oldText: "missing", newText: "x" }] },
      ctx,
    );
    expect(result.ok).toBe(false);
    expect(ctx.sandbox.file("a.ts")).toBe("const a = 1;");
  });

  test("write_file then read_file with a line range", async () => {
    const ctx = context();
    expect((await writeFileTool.run({ path: "src/x.ts", content: "1\n2\n3" }, ctx)).output).toBe("created src/x.ts (3 lines)");
    expect((await readFileTool.run({ path: "src/x.ts", startLine: 2, endLine: 3 }, ctx)).output).toBe("2\n3");
    expect((await readFileTool.run({ path: "nope.ts" }, ctx)).ok).toBe(false);
  });

  test("list_files hides dependency folders", async () => {
    const ctx = context({ "src/App.tsx": "", "node_modules/react/index.js": "" });
    const result = await listFilesTool.run({ path: ".", depth: 3 }, ctx);
    expect(result.output).toBe("src/\nsrc/App.tsx");
  });
});
