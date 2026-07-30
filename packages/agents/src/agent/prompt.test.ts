import { describe, expect, test } from "bun:test";
import { FakeSandbox } from "../sandbox/fake";
import { CONTEXT_FILE_LIMIT, buildProjectContext, buildSystemPrompt } from "./prompt";

const manifest = JSON.stringify({ dependencies: { react: "^19.0.0" }, devDependencies: { vite: "^7.0.0" } });

describe("buildProjectContext", () => {
  test("lists source files and dependencies but skips ignored directories", async () => {
    const sandbox = new FakeSandbox({
      "package.json": manifest,
      "src/App.tsx": "",
      "src/components/Button.tsx": "",
      "node_modules/react/index.js": "",
      "dist/index.html": "",
    });
    const context = await buildProjectContext(sandbox, { previewUrl: "https://preview.test" });
    expect(context).toEqual({
      files: ["package.json", "src/App.tsx", "src/components/Button.tsx"],
      dependencies: ["react@^19.0.0", "vite@^7.0.0"],
      previewUrl: "https://preview.test",
    });
  });

  test("tolerates a missing or broken package.json and caps the listing", async () => {
    const files = Object.fromEntries(Array.from({ length: CONTEXT_FILE_LIMIT + 5 }, (_, index) => [`src/f${index}.ts`, ""]));
    const context = await buildProjectContext(new FakeSandbox({ ...files, "package.json": "{" }));
    expect(context.dependencies).toEqual([]);
    expect(context.files).toHaveLength(CONTEXT_FILE_LIMIT);
  });
});

describe("buildSystemPrompt", () => {
  test("includes rules, files and optional sections", () => {
    const prompt = buildSystemPrompt(
      { files: ["src/App.tsx"], dependencies: ["react@19"], previewUrl: "https://p.test", priorSummary: "Built a todo list." },
      { role: "a UI expert", rules: ["Use a dark theme."] },
    );
    expect(prompt).toStartWith("You are Crafter, a UI expert.");
    expect(prompt).toContain("- Use a dark theme.");
    expect(prompt).toContain("# Project files\nsrc/App.tsx");
    expect(prompt).toContain("# Dependencies\nreact@19");
    expect(prompt).toContain("https://p.test");
    expect(prompt).toContain("# Previous work\nBuilt a todo list.");
  });

  test("omits empty sections", () => {
    const prompt = buildSystemPrompt({ files: [], dependencies: [] });
    expect(prompt).toContain("The project is empty.");
    expect(prompt).not.toContain("# Dependencies");
    expect(prompt).not.toContain("# Preview");
  });
});
