import { describe, expect, test } from "bun:test";
import type { LLMRequest, StreamEvent } from "../types";
import { ClaudeProvider } from "./claude";

type Captured = { url: string; headers: Headers; body: Record<string, unknown> };

function fixtureFetch(file: string, contentType: string, captured: Captured[]): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    captured.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)),
    });
    const body = await Bun.file(new URL(`./fixtures/${file}`, import.meta.url)).text();
    return new Response(body, { status: 200, headers: { "content-type": contentType } });
  }) as typeof fetch;
}

const request: LLMRequest = {
  model: "claude-sonnet-5-5",
  system: "You build apps.",
  maxTokens: 16000,
  effort: "medium",
  messages: [
    { role: "user", content: [{ type: "text", text: "make a todo app" }] },
    { role: "assistant", content: [{ type: "opaque", provider: "openai", data: { dropped: true } }] },
  ],
  tools: [{ name: "write_file", description: "Write a file", inputSchema: { type: "object" } }],
};

describe("ClaudeProvider.complete", () => {
  test("maps the request and the response", async () => {
    const captured: Captured[] = [];
    const provider = new ClaudeProvider({ apiKey: "test", fetch: fixtureFetch("claude-message.json", "application/json", captured) });
    const response = await provider.complete(request);

    const sent = captured[0]!;
    expect(sent.url).toEndWith("/v1/messages");
    expect(sent.headers.get("anthropic-beta")).toContain("server-side-fallback-2026-07-01");
    expect(sent.body).toMatchObject({
      model: "claude-sonnet-5-5",
      thinking: { type: "adaptive" },
      fallbacks: "default",
      output_config: { effort: "medium" },
      cache_control: { type: "ephemeral" },
    });
    expect((sent.body.messages as unknown[])[1]).toEqual({ role: "assistant", content: [] });
    expect((sent.body.tools as Record<string, unknown>[])[0]).not.toHaveProperty("eager_input_streaming");

    expect(response.stopReason).toBe("tool_use");
    expect(response.usage).toEqual({ inputTokens: 120, outputTokens: 40, cacheReadTokens: 100, cacheWriteTokens: 20 });
    expect(response.content[0]).toMatchObject({ type: "opaque", provider: "anthropic" });
    expect(response.content[2]).toEqual({
      type: "tool_use",
      id: "toolu_01",
      name: "write_file",
      input: { path: "src/App.tsx", content: "x" },
    });
  });

  test("can turn fallbacks off", async () => {
    const captured: Captured[] = [];
    const provider = new ClaudeProvider({ apiKey: "test", fallbacks: false, fetch: fixtureFetch("claude-message.json", "application/json", captured) });
    await provider.complete(request);
    expect(captured[0]!.body).not.toHaveProperty("fallbacks");
  });
});

describe("ClaudeProvider.stream", () => {
  test("emits deltas then the assembled response", async () => {
    const captured: Captured[] = [];
    const provider = new ClaudeProvider({ apiKey: "test", fetch: fixtureFetch("claude-stream.sse", "text/event-stream", captured) });
    const events: StreamEvent[] = [];
    for await (const event of provider.stream(request)) events.push(event);

    expect((captured[0]!.body.tools as Record<string, unknown>[])[0]).toHaveProperty("eager_input_streaming", true);
    expect(events.filter((event) => event.type === "text_delta").map((event) => event.text).join("")).toBe("Writing now.");
    expect(events).toContainEqual({ type: "tool_use_start", id: "toolu_02", name: "write_file" });
    expect(events.filter((event) => event.type === "tool_input_delta")).toHaveLength(2);

    const done = events.at(-1);
    if (done?.type !== "done") throw new Error("expected done");
    expect(done.response.stopReason).toBe("tool_use");
    expect(done.response.usage.outputTokens).toBe(30);
    expect(done.response.content[1]).toEqual({ type: "tool_use", id: "toolu_02", name: "write_file", input: { path: "a.ts", content: "b" } });
  });
});
