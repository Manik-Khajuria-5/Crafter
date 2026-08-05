import type { LLMProvider, LLMRequest, LLMResponse, StreamEvent } from "./types";

export type RetryOptions = {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  random?: () => number;
  onRetry?: (info: { attempt: number; delayMs: number; error: unknown }) => void;
};

const RETRYABLE_STATUS = new Set([408, 409, 429, 500, 502, 503, 504, 529]);
const RETRYABLE_NAMES = new Set(["StreamInterruptedError", "APIConnectionError", "APIConnectionTimeoutError"]);

export function isRetryable(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "AbortError" || error.name === "APIUserAbortError") return false;
  const status = (error as { status?: unknown }).status;
  if (typeof status === "number") return RETRYABLE_STATUS.has(status) || status >= 500;
  return RETRYABLE_NAMES.has(error.name);
}

export function backoffDelay(attempt: number, base: number, max: number, random: () => number): number {
  return Math.round(Math.min(max, base * 2 ** (attempt - 1)) * (0.5 + random() / 2));
}

const abortableSleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
      },
      { once: true },
    );
  });

export class RetryingProvider implements LLMProvider {
  readonly name: string;
  private readonly settings: Required<Omit<RetryOptions, "onRetry">> & Pick<RetryOptions, "onRetry">;

  constructor(
    private readonly inner: LLMProvider,
    options: RetryOptions = {},
  ) {
    this.name = inner.name;
    this.settings = {
      maxAttempts: options.maxAttempts ?? 4,
      baseDelayMs: options.baseDelayMs ?? 1_000,
      maxDelayMs: options.maxDelayMs ?? 30_000,
      sleep: options.sleep ?? abortableSleep,
      random: options.random ?? Math.random,
      onRetry: options.onRetry,
    };
  }

  private async wait(attempt: number, error: unknown, signal?: AbortSignal): Promise<void> {
    const { baseDelayMs, maxDelayMs, random, sleep, onRetry } = this.settings;
    const delayMs = backoffDelay(attempt, baseDelayMs, maxDelayMs, random);
    onRetry?.({ attempt, delayMs, error });
    await sleep(delayMs, signal);
  }

  private shouldRetry(error: unknown, attempt: number, request: LLMRequest): boolean {
    return attempt < this.settings.maxAttempts && !request.signal?.aborted && isRetryable(error);
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.inner.complete(request);
      } catch (error) {
        if (!this.shouldRetry(error, attempt, request)) throw error;
        await this.wait(attempt, error, request.signal);
      }
    }
  }

  async *stream(request: LLMRequest): AsyncIterable<StreamEvent> {
    for (let attempt = 1; ; attempt += 1) {
      let yielded = false;
      try {
        for await (const event of this.inner.stream(request)) {
          yielded = true;
          yield event;
        }
        return;
      } catch (error) {
        if (yielded || !this.shouldRetry(error, attempt, request)) throw error;
        await this.wait(attempt, error, request.signal);
      }
    }
  }
}
