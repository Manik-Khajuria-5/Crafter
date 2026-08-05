import { describe, expect, test } from "bun:test";
import { ProviderHttpError } from "./providers/openai-compatible";
import { say } from "./providers/fake";
import { RetryingProvider, backoffDelay, isRetryable } from "./retry";
import { collectStream, type LLMProvider, type LLMRequest, type LLMResponse, type StreamEvent } from "./types";

const request: LLMRequest = { model: "m", system: "s", messages: [], maxTokens: 10 };

class FlakyProvider implements LLMProvider {
  readonly name = "flaky";
  calls = 0;
  constructor(private readonly failures: unknown[], private readonly failAfterFirstEvent = false) {}

  async complete(): Promise<LLMResponse> {
    this.calls += 1;
    const failure = this.failures.shift();
    if (failure) throw failure;
    return say("ok");
  }

  async *stream(): AsyncIterable<StreamEvent> {
    this.calls += 1;
    const failure = this.failures.shift();
    if (failure && !this.failAfterFirstEvent) throw failure;
    yield { type: "text_delta", text: "ok" };
    if (failure) throw failure;
    yield { type: "done", response: say("ok") };
  }
}

const delays: number[] = [];
const fastRetry = { sleep: async (ms: number) => void delays.push(ms), random: () => 1, baseDelayMs: 100 };

describe("isRetryable", () => {
  test("retries rate limits, overloads, server errors and dropped connections", () => {
    expect(isRetryable(new ProviderHttpError(429, ""))).toBe(true);
    expect(isRetryable(new ProviderHttpError(529, ""))).toBe(true);
    expect(isRetryable(new ProviderHttpError(500, ""))).toBe(true);
    expect(isRetryable(Object.assign(new Error("x"), { name: "StreamInterruptedError" }))).toBe(true);
  });

  test("does not retry client errors or aborts", () => {
    expect(isRetryable(new ProviderHttpError(400, ""))).toBe(false);
    expect(isRetryable(new ProviderHttpError(401, ""))).toBe(false);
    expect(isRetryable(Object.assign(new Error("x"), { name: "AbortError" }))).toBe(false);
    expect(isRetryable("boom")).toBe(false);
  });
});

test("backoffDelay grows exponentially with jitter and a cap", () => {
  expect([1, 2, 3].map((attempt) => backoffDelay(attempt, 100, 1_000, () => 1))).toEqual([100, 200, 400]);
  expect(backoffDelay(10, 100, 1_000, () => 0)).toBe(500);
});

describe("RetryingProvider", () => {
  test("retries complete until it succeeds", async () => {
    delays.length = 0;
    const inner = new FlakyProvider([new ProviderHttpError(429, ""), new ProviderHttpError(503, "")]);
    expect(await new RetryingProvider(inner, fastRetry).complete(request)).toMatchObject({ stopReason: "end_turn" });
    expect(inner.calls).toBe(3);
    expect(delays).toEqual([100, 200]);
  });

  test("gives up after the attempt limit or on a permanent error", async () => {
    const exhausted = new FlakyProvider(Array.from({ length: 5 }, () => new ProviderHttpError(500, "")));
    await expect(new RetryingProvider(exhausted, { ...fastRetry, maxAttempts: 2 }).complete(request)).rejects.toThrow("500");
    const invalid = new FlakyProvider([new ProviderHttpError(400, "bad")]);
    await expect(new RetryingProvider(invalid, fastRetry).complete(request)).rejects.toThrow("400");
    expect(invalid.calls).toBe(1);
  });

  test("retries a stream only before it produced output", async () => {
    const early = new FlakyProvider([new ProviderHttpError(529, "")]);
    expect(await collectStream(new RetryingProvider(early, fastRetry).stream(request))).toMatchObject({ model: "fake-model" });
    expect(early.calls).toBe(2);

    const late = new FlakyProvider([new ProviderHttpError(529, "")], true);
    await expect(collectStream(new RetryingProvider(late, fastRetry).stream(request))).rejects.toThrow("529");
    expect(late.calls).toBe(1);
  });
});
