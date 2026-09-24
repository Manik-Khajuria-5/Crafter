import { expect, test } from "bun:test";
import { FakeProvider, callTool, say, type ScriptStep } from "../llm/providers/fake";
import { textOf, type LLMRequest } from "../llm/types";
import { DIRECTIONS, describeDesign, designVariants } from "./designs";

const html = "<!doctype html><html><body><h1>CRM</h1></body></html>";
const directionOf = (request: LLMRequest) => DIRECTIONS.findIndex((direction) => textOf(request.messages[0]!.content).includes(direction));

function setup(respond: ScriptStep) {
  const llm = new FakeProvider(Array.from({ length: 9 }, () => respond));
  return { llm, registry: { forRole: () => ({ provider: "fake", model: "fake", maxTokens: 64_000, llm }) } };
}

test("draws one mockup per direction, in order", async () => {
  const { llm, registry } = setup((request) => callTool("t1", "design", { title: `Look ${directionOf(request)}`, html }));
  const designs = await designVariants("a crm", { registry });
  expect(designs.map(({ title }) => title)).toEqual(["Look 0", "Look 1", "Look 2"]);
  expect(llm.requests).toHaveLength(3);
  expect(llm.requests[0]!.maxTokens).toBe(16_000);
  expect(describeDesign(designs[0]!)).toContain(html);
});

test("keeps the mockups that worked when others fail", async () => {
  const { registry } = setup((request) => {
    if (directionOf(request) === 0) throw new Error("overloaded");
    return callTool("t1", "design", { title: "Look", html: directionOf(request) === 1 ? "<p>half" : html });
  });
  expect(await designVariants("a crm", { registry })).toEqual([{ title: "Look", html }]);
});

test("a stop is not mistaken for a failed mockup", async () => {
  const { registry } = setup(say("?"));
  const signal = AbortSignal.abort("stopped by user");
  await expect(designVariants("a crm", { registry, signal })).rejects.toBe("stopped by user");
});
