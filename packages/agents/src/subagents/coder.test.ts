import { expect, test } from "bun:test";
import { FakeProvider, callTool, say } from "../llm/providers/fake";
import { FakeSandbox } from "../sandbox/fake";
import { coder } from "./coder";
import { defaultSkills } from "./skills";

test("the coder writes its task's files and reports what others need", async () => {
  const sandbox = new FakeSandbox({ "src/App.tsx": "app" });
  const llm = new FakeProvider([
    callTool("t1", "read_skill", { name: "react-structure" }),
    callTool("t2", "write_file", { path: "src/lib/store.ts", content: "export const store = 1;" }),
    say("Exports store from src/lib/store.ts."),
  ]);
  const report = await coder.run(
    { title: "Store", detail: "Add a store.", files: ["src/lib/store.ts"] },
    {
      sandbox,
      registry: { forRole: () => ({ provider: "fake", model: "fake", maxTokens: 100, llm }) },
      onEvent: () => undefined,
      skills: await defaultSkills(),
    },
  );
  expect(report).toMatchObject({ ok: true, summary: "Exports store from src/lib/store.ts." });
  expect(sandbox.file("src/lib/store.ts")).toBe("export const store = 1;");
  expect(llm.requests[1]!.messages.at(-1)!.content[0]).toMatchObject({ content: expect.stringContaining("# React structure"), isError: false });
});
