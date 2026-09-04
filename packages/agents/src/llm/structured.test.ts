import { describe, expect, test } from "bun:test";
import type { AgentEvent } from "@crafter/shared";
import { z } from "zod";
import { FakeProvider, callTool, reply, say, type ScriptStep } from "./providers/fake";
import { StructuredOutputError, generateStructured, parseJsonText, type StructuredOptions } from "./structured";

const schema = z.object({ kind: z.enum(["build", "chat"]), reason: z.string().min(1) });

function setup(script: ScriptStep[], extra: Partial<StructuredOptions<typeof schema>> = {}) {
  const llm = new FakeProvider(script);
  const result = generateStructured({
    model: { provider: "fake", model: "fake-model", maxTokens: 64_000, effort: "low", llm },
    system: "Decide.",
    messages: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
    name: "decision",
    description: "Record the decision",
    schema,
    ...extra,
  });
  return { llm, result };
}

describe("generateStructured", () => {
  test("offers the schema as a tool and returns its parsed input", async () => {
    const events: AgentEvent[] = [];
    const { llm, result } = setup([callTool("t1", "decision", { kind: "chat", reason: "greeting" })], { onEvent: (event) => void events.push(event) });
    expect(await result).toEqual({ kind: "chat", reason: "greeting" });
    const [request] = llm.requests;
    expect(request).toMatchObject({ maxTokens: 8_000, effort: "low", system: expect.stringContaining("calling the decision tool") });
    expect(request!.tools![0]).toMatchObject({ name: "decision", inputSchema: { type: "object", required: ["kind", "reason"] } });
    expect(events.map((event) => event.type)).toEqual(["usage"]);
  });

  test("accepts json written as text", async () => {
    const { result } = setup([say('Sure:\n```json\n{"kind":"build","reason":"app"}\n```')]);
    expect(await result).toEqual({ kind: "build", reason: "app" });
  });

  test("explains each problem to the model and tries again", async () => {
    const { llm, result } = setup([
      callTool("t1", "decision", { kind: "maybe" }),
      say("I think it is a build."),
      callTool("t3", "decision", { kind: "build", reason: "app" }),
    ]);
    expect(await result).toMatchObject({ kind: "build" });
    const second = llm.requests[1]!.messages.at(-1)!;
    expect(second.content[0]).toMatchObject({ type: "tool_result", toolUseId: "t1", isError: true, content: expect.stringMatching(/kind: .*reason: /) });
    expect(llm.requests[2]!.messages.at(-1)!.content[0]).toMatchObject({ type: "text" });
    expect(llm.requests[2]!.messages.map((message) => message.role)).toEqual(["user", "assistant", "user", "assistant", "user"]);
  });

  test("fails with the last problems once attempts run out", async () => {
    const { llm, result } = setup([say("no"), callTool("t2", "decision", { kind: "chat", reason: "" })], { attempts: 2 });
    const error = await result.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(StructuredOutputError);
    expect((error as StructuredOutputError).issues).toEqual([expect.stringContaining("reason: ")]);
    expect(llm.requests).toHaveLength(2);
  });

  test("does not argue with a refusal", async () => {
    const { llm, result } = setup([reply([], "refusal"), say("{}")]);
    await expect(result).rejects.toThrow("the model refused");
    expect(llm.requests).toHaveLength(1);
  });
});

test("parseJsonText finds the object or gives up", () => {
  expect(parseJsonText('x {"a":{"b":1}} y')).toEqual({ a: { b: 1 } });
  expect(parseJsonText("{broken}")).toBeUndefined();
  expect(parseJsonText("nothing")).toBeUndefined();
});
