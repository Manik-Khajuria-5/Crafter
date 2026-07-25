import { describe, expect, test } from "bun:test";
import type { LLMRequest, StreamEvent } from "../types";
import { OpenAICompatibleProvider } from "./openai-compatible";

const request: LLMRequest = {
  model: "deepseek-chat",
  system: "sys",
  maxTokens: 1000,
  tools: [{ name: "read_file", description: "Read", inputSchema: { type: "object" } }],
  messages: [
    { role: "user", content: [{ type: "text", text: "hi" }] },
    { role: "assistant", content: [{ type: "tool_use", id: "c1", name: "read_file", input: { path: "a" } }] },
    { role: "user", content: [{ type: "tool_result", toolUseId: "c1", content: "file body" }] },
  ],
};

function stubFetch(body: string, contentType: string, sent: Record<string, unknown>[]): typeof fetch {
  return (async (_input: string | URL | Request, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)));
    return new Response(body, { headers: { "content-type": contentType } });
  }) as typeof fetch;
}

describe("OpenAICompatibleProvider", () => {
  test("maps tool calls and results both ways", async () => {
    const sent: Record<string, unknown>[] = [];
    const body = JSON.stringify({
      model: "deepseek-chat",
      choices: [{ finish_reason: "tool_calls", message: { content: null, tool_calls: [{ id: "c2", type: "function", function: { name: "read_file", arguments: "{\"path\":\"b\"}" } }] } }],
      usage: { prompt_tokens: 30, completion_tokens: 5, prompt_tokens_details: { cached_tokens: 10 } },
    });
    const provider = new OpenAICompatibleProvider({ apiKey: "k", baseURL: "https://x.test/v1/", fetch: stubFetch(body, "application/json", sent) });
    const response = await provider.complete(request);
    expect(sent[0]!.messages).toEqual([
      { role: "system", content: "sys" },
      { role: "user", content: "hi" },
      { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "read_file", arguments: "{\"path\":\"a\"}" } }] },
      { role: "tool", tool_call_id: "c1", content: "file body" },
    ]);
    expect(response.stopReason).toBe("tool_use");
    expect(response.content).toEqual([{ type: "tool_use", id: "c2", name: "read_file", input: { path: "b" } }]);
    expect(response.usage).toEqual({ inputTokens: 20, outputTokens: 5, cacheReadTokens: 10, cacheWriteTokens: 0 });
  });

  test("assembles streamed text and tool call fragments", async () => {
    const chunks = [
      { model: "deepseek-chat", choices: [{ delta: { content: "Hel" } }] },
      { choices: [{ delta: { content: "lo" } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, id: "c3", function: { name: "read_file", arguments: "{\"pa" } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: "th\":\"c\"}" } }] }, finish_reason: "tool_calls" }] },
      { choices: [], usage: { prompt_tokens: 9, completion_tokens: 4 } },
    ];
    const body = `${chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("")}data: [DONE]\n\n`;
    const provider = new OpenAICompatibleProvider({ apiKey: "k", baseURL: "https://x.test/v1", fetch: stubFetch(body, "text/event-stream", []) });
    const events: StreamEvent[] = [];
    for await (const event of provider.stream(request)) events.push(event);
    const done = events.at(-1);
    if (done?.type !== "done") throw new Error("expected done");
    expect(done.response.content).toEqual([
      { type: "text", text: "Hello" },
      { type: "tool_use", id: "c3", name: "read_file", input: { path: "c" } },
    ]);
    expect(done.response.usage.outputTokens).toBe(4);
    expect(events.filter((event) => event.type === "tool_input_delta")).toHaveLength(2);
  });
});
