import { expect, test } from "bun:test";
import { FakeProvider, callTool, say, type ScriptStep } from "../llm/providers/fake";
import { classifyComplexity, type ComplexityCache } from "./complexity";

function setup(script: ScriptStep[], known: boolean | null = null) {
  const llm = new FakeProvider(script);
  const written: boolean[] = [];
  const cache: ComplexityCache = { read: async () => known, write: async (value) => void written.push(value) };
  const deps = { registry: { forRole: () => ({ provider: "fake", model: "fake", maxTokens: 100, llm }) } };
  return { llm, written, cache, deps };
}

test("classifies once and remembers the answer", async () => {
  const { cache, deps, written } = setup([callTool("t", "complexity", { reason: "many screens", isComplex: true })]);
  expect(await classifyComplexity("a crm", deps, cache)).toBe(true);
  expect(written).toEqual([true]);
});

test("uses the remembered answer without a model call", async () => {
  const { cache, deps, llm } = setup([], false);
  expect(await classifyComplexity("a crm", deps, cache)).toBe(false);
  expect(llm.requests).toHaveLength(0);
});

test("treats an unusable answer as simple but does not remember it", async () => {
  const { cache, deps, written } = setup([say("?"), say("?"), say("?")]);
  expect(await classifyComplexity("a crm", deps, cache)).toBe(false);
  expect(written).toEqual([]);
});
