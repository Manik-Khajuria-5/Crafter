import { describe, expect, test } from "bun:test";
import { DEFAULT_MODELS, ProviderRegistry, loadModelConfig, parseModelOverride } from "./registry";
import type { LLMProvider } from "./types";

const fake = (name: string): LLMProvider => ({
  name,
  complete: () => Promise.reject(new Error("unused")),
  stream: () => ({ [Symbol.asyncIterator]: () => ({ next: () => Promise.reject(new Error("unused")) }) }),
});

describe("model config", () => {
  test("uses defaults and applies env overrides per role", () => {
    const config = loadModelConfig({ MODEL_UI_EXPERT: "openai-compatible:deepseek-chat" });
    expect(config.coder).toEqual(DEFAULT_MODELS.coder);
    expect(config.uiExpert).toMatchObject({ provider: "openai-compatible", model: "deepseek-chat", maxTokens: 64000 });
  });

  test("rejects malformed overrides", () => {
    expect(() => parseModelOverride("claude-opus-5-5", DEFAULT_MODELS.planner)).toThrow("provider:model");
  });
});

describe("ProviderRegistry", () => {
  test("resolves the provider for a role", () => {
    const registry = new ProviderRegistry(new Map([["anthropic", fake("anthropic")]]));
    const resolved = registry.forRole("planner");
    expect(resolved.model).toBe("claude-opus-5-5");
    expect(resolved.llm.name).toBe("anthropic");
  });

  test("fails loudly when a role points at a missing provider", () => {
    const registry = new ProviderRegistry(new Map(), loadModelConfig({ MODEL_CODER: "nope:model" }));
    expect(() => registry.forRole("coder")).toThrow('no provider "nope"');
  });
});
