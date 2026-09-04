import type { AgentEventOf } from "@crafter/shared";
import { addUsage, emptyUsage, type LLMResponse, type Usage } from "./types";

export type ModelPrice = { input: number; output: number; cacheRead: number; cacheWrite: number };

const CACHE_WRITE_MULTIPLIER = 1.25;

const price = (input: number, output: number, cacheRead: number): ModelPrice => ({
  input,
  output,
  cacheRead,
  cacheWrite: input * CACHE_WRITE_MULTIPLIER,
});

export const MODEL_PRICES: Record<string, ModelPrice> = {
  "claude-opus-5-5": price(4, 20, 0.2),
  "claude-sonnet-5-5": price(2, 10, 0.1),
  "claude-haiku-5-5": price(0.1, 0.5, 0.01),
};

const PER_TOKEN = 1 / 1_000_000;

export function priceFor(model: string, prices: Record<string, ModelPrice> = MODEL_PRICES): ModelPrice | undefined {
  return prices[model] ?? prices[model.replace(/^[a-z-]+[:/]/, "")];
}

export function costOf(model: string, usage: Usage, prices: Record<string, ModelPrice> = MODEL_PRICES): number {
  const rates = priceFor(model, prices);
  if (!rates) return 0;
  const dollars =
    usage.inputTokens * rates.input +
    usage.outputTokens * rates.output +
    usage.cacheReadTokens * rates.cacheRead +
    usage.cacheWriteTokens * rates.cacheWrite;
  return Math.round(dollars * PER_TOKEN * 1_000_000) / 1_000_000;
}

export const totalInputTokens = (usage: Usage): number => usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens;

export function usageEvent(response: LLMResponse, prices?: Record<string, ModelPrice>): AgentEventOf<"usage"> {
  const { model, usage } = response;
  return { type: "usage", inputTokens: totalInputTokens(usage), outputTokens: usage.outputTokens, costUsd: costOf(model, usage, prices) };
}

export type ModelTotals = { calls: number; usage: Usage; costUsd: number };

export class UsageMeter {
  private readonly byModel = new Map<string, ModelTotals>();

  constructor(private readonly prices: Record<string, ModelPrice> = MODEL_PRICES) {}

  record(model: string, usage: Usage): number {
    const cost = costOf(model, usage, this.prices);
    const current = this.byModel.get(model) ?? { calls: 0, usage: emptyUsage(), costUsd: 0 };
    this.byModel.set(model, { calls: current.calls + 1, usage: addUsage(current.usage, usage), costUsd: current.costUsd + cost });
    return cost;
  }

  get costUsd(): number {
    return [...this.byModel.values()].reduce((total, entry) => total + entry.costUsd, 0);
  }

  totals(): Record<string, ModelTotals> {
    return Object.fromEntries(this.byModel);
  }
}
