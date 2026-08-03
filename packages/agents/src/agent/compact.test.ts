import { describe, expect, test } from "bun:test";
import { FakeProvider, callTool, say } from "../llm/providers/fake";
import type { ChatMessage } from "../llm/types";
import { FakeSandbox } from "../sandbox/fake";
import { codingTools } from "../tools/registry";
import { compactMessages, messageChars } from "./compact";
import { runAgentLoop } from "./loop";

const big = "x".repeat(1_000);

function history(turns: number): ChatMessage[] {
  const messages: ChatMessage[] = [{ role: "user", content: [{ type: "text", text: "build" }] }];
  for (let turn = 0; turn < turns; turn += 1) {
    messages.push({ role: "assistant", content: [{ type: "tool_use", id: `t${turn}`, name: "write_file", input: { path: `f${turn}`, content: big } }] });
    messages.push({ role: "user", content: [{ type: "tool_result", toolUseId: `t${turn}`, content: big }] });
  }
  return messages;
}

const options = { triggerChars: 100, keepRecentTurns: 2, minResultChars: 100, maxInputChars: 100 };

describe("compactMessages", () => {
  test("leaves small histories untouched", () => {
    const messages = history(3);
    expect(compactMessages(messages, { triggerChars: 1_000_000 })).toBe(messages);
  });

  test("replaces old tool output and inputs but keeps recent turns", () => {
    const compacted = compactMessages(history(4), options);
    expect(messageChars(compacted)).toBeLessThan(messageChars(history(4)));
    expect(compacted[2]!.content[0]).toMatchObject({ type: "tool_result", toolUseId: "t0", content: expect.stringContaining("earlier write_file output of 1000 characters") });
    expect(compacted[1]!.content[0]).toMatchObject({ input: { path: "f0", content: "[1000 characters omitted from history]" } });
    expect(compacted[5]!.content[0]).toMatchObject({ input: { content: big } });
    expect(compacted[6]!.content[0]).toMatchObject({ content: big });
    expect(compacted[8]!.content[0]).toMatchObject({ content: big });
  });

  test("keeps short results, text and the original array intact", () => {
    const messages = history(4);
    messages[2] = { role: "user", content: [{ type: "tool_result", toolUseId: "t0", content: "ok" }, { type: "text", text: big }] };
    const compacted = compactMessages(messages, options);
    expect(compacted[2]!.content).toEqual(messages[2]!.content);
    expect(messages[4]!.content[0]).toMatchObject({ content: big });
  });

  test("is idempotent", () => {
    const once = compactMessages(history(5), options);
    expect(compactMessages(once, options)).toEqual(once);
  });
});

test("the loop sends compacted history to the model unless disabled", async () => {
  const script = () => [
    callTool("t1", "read_file", { path: "big.txt" }),
    callTool("t2", "list_files", {}),
    callTool("t3", "list_files", {}),
    say("done"),
  ];
  const run = async (compaction: false | typeof options) => {
    const provider = new FakeProvider(script());
    const sandbox = new FakeSandbox({ "big.txt": big });
    await runAgentLoop("go", { llm: provider, model: "m", maxTokens: 10, system: "s", tools: codingTools(), context: { sandbox }, compaction });
    return provider.requests.at(-1)!.messages[2]!.content[0];
  };
  expect(await run({ ...options, keepRecentTurns: 1 })).toMatchObject({ content: expect.stringContaining("earlier read_file output") });
  expect(await run(false)).toMatchObject({ content: big });
});
