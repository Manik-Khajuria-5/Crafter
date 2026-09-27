import { envelope, type AgentEvent } from "@crafter/shared/client";
import { expect, test } from "bun:test";
import { feedReducer, initialFeed } from "@/features/run/events-reducer";
import { depthsOf, placeItems, planOf } from "./plan";

const todo = (key: string, dependsOn: string[] = []) => ({ key, title: key, detail: "", role: "coder" as const, dependsOn, files: [] });
const play = (events: AgentEvent[]) =>
  events.reduce((feed, event, index) => feedReducer(feed, { type: "message", message: envelope(index + 1, "r1", event) }), initialFeed("r1"));
const planned: AgentEvent = { type: "todo_planned", todos: [todo("app", ["list", "store"]), todo("store"), todo("list", ["store"]), todo("docs")] };

test("the plan follows every update", () => {
  const items = planOf(play([planned, { type: "todo_updated", key: "store", status: "RUNNING" }, { type: "todo_updated", key: "store", status: "DONE", summary: "ok" }]));
  expect(items.map(({ key, status, summary }) => [key, status, summary])).toEqual([["app", "PENDING", ""], ["store", "DONE", "ok"], ["list", "PENDING", ""], ["docs", "PENDING", ""]]);
  expect(planOf(initialFeed("r1"))).toEqual([]);
});

test("columns follow the dependencies and are centred", () => {
  const placed = placeItems(planOf(play([planned])));
  const at = Object.fromEntries(placed.map(({ item, x, y }) => [item.key, [x, y]]));
  expect(at).toEqual({ app: [580, 0], store: [0, -52], list: [290, 0], docs: [0, 52] });
});

test("a broken plan still gets a place for every todo", () => {
  expect([...depthsOf([todo("a", ["b"]), todo("b", ["a"]), todo("c", ["ghost"])]).values()].every((depth) => depth >= 0 && depth < 3)).toBe(true);
});
