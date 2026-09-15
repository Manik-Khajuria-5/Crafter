import { describe, expect, test } from "bun:test";
import { DagError, findCycle, topoLevels, type DagNode } from "./dag";
import { planSchema } from "./planner";

const graph = (edges: Record<string, string[]>): DagNode[] => Object.entries(edges).map(([key, dependsOn]) => ({ key, dependsOn }));
const keys = (nodes: DagNode[]) => topoLevels(nodes).map((level) => level.map((node) => node.key));

describe("topoLevels", () => {
  test("puts every todo as early as its dependencies allow", () => {
    expect(keys(graph({ app: ["list", "form"], list: ["store", "theme"], store: [], form: ["store"], theme: [], docs: [] }))).toEqual([
      ["store", "theme", "docs"],
      ["list", "form"],
      ["app"],
    ]);
  });

  test("handles chains, independent todos and nothing at all", () => {
    expect(keys(graph({ c: ["b"], b: ["a"], a: [] }))).toEqual([["a"], ["b"], ["c"]]);
    expect(keys(graph({ a: [], b: [] }))).toEqual([["a", "b"]]);
    expect(topoLevels([])).toEqual([]);
  });

  test("never places a todo before something it needs", () => {
    const nodes = Array.from({ length: 40 }, (_, index) => ({
      key: `t${index}`,
      dependsOn: [index - 1, index - 3, index - 7].filter((before) => before >= 0 && (before * 7 + index) % 3 !== 0).map((before) => `t${before}`),
    })).reverse();
    const level = new Map(topoLevels(nodes).flatMap((group, depth) => group.map((node) => [node.key, depth] as const)));
    expect(level.size).toBe(40);
    for (const { key, dependsOn } of nodes) for (const name of dependsOn) expect(level.get(name)!).toBeLessThan(level.get(key)!);
  });

  test("rejects duplicates, unknown names and circles", () => {
    expect(() => topoLevels([...graph({ a: [] }), ...graph({ a: [] })])).toThrow('"a" appears twice');
    expect(() => topoLevels(graph({ a: ["ghost"] }))).toThrow('"a" depends on unknown "ghost"');
    expect(() => topoLevels(graph({ a: ["c"], b: ["a"], c: ["b"] }))).toThrow(DagError);
  });
});

test("findCycle names the circle and ignores shared dependencies", () => {
  expect(findCycle(graph({ start: ["a"], a: ["b"], b: ["a"] }))).toEqual(["a", "b", "a"]);
  expect(findCycle(graph({ self: ["self"] }))).toEqual(["self", "self"]);
  expect(findCycle(graph({ top: ["left", "right"], left: ["base"], right: ["base"], base: [] }))).toBeUndefined();
});

test("a plan with a circle is not a valid plan", () => {
  const todo = (key: string, dependsOn: string[]) => ({ key, title: key, detail: "x", role: "coder", dependsOn });
  const result = planSchema.safeParse({ todos: [todo("one", ["two"]), todo("two", ["one"])] });
  expect(result.error?.issues.map((issue) => issue.message)).toEqual(["todos depend on each other in a circle: one -> two -> one"]);
});
