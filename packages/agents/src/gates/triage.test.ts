import { describe, expect, test } from "bun:test";
import { FakeProvider, callTool, reply, say, type ScriptStep } from "../llm/providers/fake";
import type { ModelRole } from "../llm/registry";
import type { ChatMessage } from "../llm/types";
import { DIGEST_CHARS, DIGEST_MESSAGES, conversationDigest, type GateDeps } from "./gate";
import { triage } from "./triage";

const text = (role: ChatMessage["role"], value: string): ChatMessage => ({ role, content: [{ type: "text", text: value }] });

function setup(script: ScriptStep[], extra: Partial<GateDeps> = {}) {
  const llm = new FakeProvider(script);
  const roles: ModelRole[] = [];
  const registry: GateDeps["registry"] = {
    forRole: (role) => {
      roles.push(role);
      return { provider: "fake", model: "fake-model", maxTokens: 1_000, llm };
    },
  };
  return { llm, roles, deps: { registry, ...extra } };
}

describe("triage", () => {
  test("sends app work to the builder on the cheap model", async () => {
    const { deps, roles, llm } = setup([callTool("t1", "triage", { kind: "build" })]);
    expect(await triage("a habit tracker", deps)).toEqual({ kind: "build" });
    expect(roles).toEqual(["triage"]);
    expect(llm.requests[0]!.messages).toEqual([text("user", "<request>\na habit tracker\n</request>")]);
  });

  test("answers small talk directly", async () => {
    const { deps } = setup([callTool("t1", "triage", { kind: "chat", reply: " Hi! What should we build? " })]);
    expect(await triage("hello", deps)).toEqual({ kind: "chat", reply: "Hi! What should we build?" });
  });

  test("insists on a reply for chats", async () => {
    const { deps, llm } = setup([callTool("t1", "triage", { kind: "chat" }), callTool("t2", "triage", { kind: "chat", reply: "Hi!" })]);
    expect(await triage("hello", deps)).toEqual({ kind: "chat", reply: "Hi!" });
    expect(llm.requests[1]!.messages.at(-1)!.content[0]).toMatchObject({ content: expect.stringContaining("a chat needs a reply") });
  });

  test("builds when the model cannot decide or refuses", async () => {
    expect(await triage("x", setup([say("?"), say("?"), say("?")]).deps)).toEqual({ kind: "build" });
    expect(await triage("x", setup([reply([], "refusal")]).deps)).toEqual({ kind: "build" });
  });

  test("passes on provider failures", async () => {
    const { deps } = setup([() => { throw new Error("overloaded"); }]);
    await expect(triage("x", deps)).rejects.toThrow("overloaded");
  });

  test("shows the recent conversation as data", async () => {
    const { deps, llm } = setup([callTool("t1", "triage", { kind: "build" })], { history: [text("user", "a timer"), text("assistant", "Built it.")] });
    await triage("make it blue", deps);
    expect(llm.requests[0]!.messages[0]!.content[0]).toEqual({
      type: "text",
      text: "<conversation>\nuser: a timer\nassistant: Built it.\n</conversation>\n\n<request>\nmake it blue\n</request>",
    });
  });
});

test("conversationDigest keeps recent text short and drops tool traffic", () => {
  const history: ChatMessage[] = [
    ...Array.from({ length: DIGEST_MESSAGES }, (_, index) => text("user", `message ${index}`)),
    { role: "user", content: [{ type: "tool_result", toolUseId: "t", content: "secret output" }] },
    text("assistant", "x".repeat(DIGEST_CHARS + 50)),
  ];
  const lines = conversationDigest(history).split("\n");
  expect(lines).toHaveLength(DIGEST_MESSAGES);
  expect(lines[0]).toBe("user: message 1");
  expect(lines.at(-1)).toHaveLength("assistant: ".length + DIGEST_CHARS + 1);
});
