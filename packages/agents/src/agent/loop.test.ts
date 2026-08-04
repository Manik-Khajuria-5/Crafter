import { describe, expect, test } from "bun:test";
import type { AgentEvent } from "@crafter/shared";
import { FakeProvider, callTool, reply, say } from "../llm/providers/fake";
import { FakeSandbox } from "../sandbox/fake";
import { codingTools } from "../tools/registry";
import { runAgentLoop, type AgentLoopOptions } from "./loop";

function setup(provider: FakeProvider, overrides: Partial<AgentLoopOptions> = {}) {
  const sandbox = new FakeSandbox({ "src/App.tsx": "export default 1;" });
  const events: AgentEvent[] = [];
  const options: AgentLoopOptions = {
    llm: provider,
    model: "fake-model",
    maxTokens: 1000,
    system: "build apps",
    tools: codingTools(),
    context: { sandbox },
    onEvent: (event) => {
      events.push(event);
    },
    ...overrides,
  };
  return { sandbox, events, options };
}

describe("runAgentLoop", () => {
  test("runs tool calls and feeds results back until the model finishes", async () => {
    const provider = new FakeProvider([
      callTool("t1", "write_file", { path: "src/Todo.tsx", content: "todo" }, "Creating the component."),
      say("Done, the todo list is ready."),
    ]);
    const { sandbox, events, options } = setup(provider);
    const result = await runAgentLoop("build a todo app", options);

    expect(result).toMatchObject({ status: "completed", steps: 2, text: "Done, the todo list is ready." });
    expect(result.usage.inputTokens).toBe(20);
    expect(sandbox.file("src/Todo.tsx")).toBe("todo");
    expect(events.map((event) => event.type)).toEqual([
      "assistant_delta",
      "usage",
      "assistant_text",
      "tool_call",
      "tool_result",
      "assistant_delta",
      "usage",
      "assistant_text",
    ]);
    const second = provider.requests[1]!;
    expect(second.messages.at(-1)).toEqual({
      role: "user",
      content: [{ type: "tool_result", toolUseId: "t1", content: "created src/Todo.tsx (1 lines)", isError: false }],
    });
    expect(second.tools?.map((tool) => tool.name)).toContain("edit_file");
  });

  test("returns invalid tool input to the model as an error", async () => {
    const provider = new FakeProvider([callTool("t1", "write_file", { path: 1 }), say("fixed")]);
    const { options } = setup(provider);
    await runAgentLoop("go", options);
    const result = provider.requests[1]!.messages.at(-1)!.content[0];
    expect(result).toMatchObject({ type: "tool_result", isError: true, content: expect.stringContaining("INVALID_INPUT") });
  });

  test("never runs tools from a refused or truncated turn", async () => {
    const refused = setup(new FakeProvider([reply([{ type: "tool_use", id: "t1", name: "write_file", input: { path: "x", content: "" } }], "refusal")]));
    expect((await runAgentLoop("go", refused.options)).status).toBe("refused");
    expect(refused.sandbox.file("x")).toBeUndefined();

    const provider = new FakeProvider([
      reply([{ type: "tool_use", id: "t1", name: "write_file", input: { path: "y", content: "partial" } }], "max_tokens"),
      say("ok"),
    ]);
    const truncated = setup(provider);
    expect((await runAgentLoop("go", truncated.options)).status).toBe("completed");
    expect(truncated.sandbox.file("y")).toBeUndefined();
    expect(provider.requests[1]!.messages.at(-1)!.content[0]).toMatchObject({ isError: true, content: expect.stringContaining("output limit") });
  });

  test("stops at the step cap and when aborted", async () => {
    const looping = new FakeProvider(Array.from({ length: 5 }, (_, index) => callTool(`t${index}`, "list_files", {})));
    const capped = setup(looping, { maxSteps: 3 });
    expect(await runAgentLoop("go", capped.options)).toMatchObject({ status: "max_steps", steps: 3 });

    const controller = new AbortController();
    controller.abort();
    const aborted = setup(new FakeProvider([]), { signal: controller.signal });
    expect(await runAgentLoop("go", aborted.options)).toMatchObject({ status: "aborted", steps: 0 });
  });

  test("reports steps and rounds and stops when the budget runs out", async () => {
    const steps: number[] = [];
    const rounds: string[] = [];
    const provider = new FakeProvider([callTool("t1", "list_files", {}), callTool("t2", "list_files", {}), say("never")]);
    const { options } = setup(provider, {
      onStep: ({ step, usage }) => {
        steps.push(step * 100 + usage.inputTokens);
      },
      onRound: (result) => {
        rounds.push(result.status);
      },
      budget: (step) => step <= 2,
    });
    const result = await runAgentLoop("go", options);
    expect(result).toMatchObject({ status: "budget_exhausted", steps: 2 });
    expect(steps).toEqual([110, 220]);
    expect(rounds).toEqual(["budget_exhausted"]);
    expect(provider.requests).toHaveLength(2);
  });
});
