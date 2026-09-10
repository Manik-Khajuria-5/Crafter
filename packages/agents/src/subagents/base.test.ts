import { expect, test } from "bun:test";
import { FakeProvider, callTool, say, type ScriptStep } from "../llm/providers/fake";
import type { ModelRole } from "../llm/registry";
import { FakeSandbox } from "../sandbox/fake";
import { readFileTool } from "../tools/files";
import { SubAgent, taskPrompt } from "./base";

function setup(script: ScriptStep[]) {
  const llm = new FakeProvider(script);
  const roles: ModelRole[] = [];
  const registry = {
    forRole: (role: ModelRole) => {
      roles.push(role);
      return { provider: "fake", model: "fake", maxTokens: 100, llm };
    },
  };
  return { llm, roles, deps: { sandbox: new FakeSandbox({ "src/App.tsx": "app" }), registry, onEvent: () => undefined } };
}

const reader = new SubAgent({ role: "tester", persona: "a reviewer", rules: ["Be brief."], tools: [readFileTool], maxSteps: 2, writesCode: false });

test("runs with its own model, persona, rules and tools", async () => {
  const { llm, roles, deps } = setup([say(" All good. ")]);
  expect(await reader.run({ title: "Review", detail: "Look." }, deps)).toMatchObject({ ok: true, summary: "All good.", steps: 1 });
  expect(roles).toEqual(["tester"]);
  const { system, tools } = llm.requests[0]!;
  expect(system).toContain("You are Crafter, a reviewer.");
  expect(system).toContain("- Be brief.");
  expect(system).not.toContain("write_file for new files");
  expect(tools!.map((tool) => tool.name)).toEqual(["read_file"]);
});

test("stops at its step limit and reports that it did not finish", async () => {
  const read = (id: string) => callTool(id, "read_file", { path: "src/App.tsx" });
  const { deps } = setup([read("1"), read("2"), read("3")]);
  expect(await reader.run({ title: "Review", detail: "Look." }, deps)).toMatchObject({ ok: false, status: "max_steps", steps: 2 });
});

test("taskPrompt lists owned files and background only when present", () => {
  expect(taskPrompt({ title: "Nav", detail: "Build it." })).toBe("# Task: Nav\n\nBuild it.");
  const full = taskPrompt({ title: "Nav", detail: "Build it.", files: ["src/Nav.tsx"], background: "Use tabs." });
  expect(full).toContain("- src/Nav.tsx");
  expect(full).toEndWith("# Background\nUse tabs.");
});
