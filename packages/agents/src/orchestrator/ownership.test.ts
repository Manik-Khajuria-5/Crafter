import { expect, test } from "bun:test";
import type { PlannedTodo } from "@crafter/shared";
import { assignErrors, describeOwners, ownerOf } from "./ownership";

const todo = (key: string, files: string[] = []): PlannedTodo => ({ key, title: `The ${key}`, detail: `Make ${key}.`, role: "coder", dependsOn: [], files });
const todos = [todo("store", ["src/store.ts"]), todo("list", ["src/List.tsx"]), todo("app")];
const touched = new Map([["store", ["src/store.ts", "src/App.tsx"]], ["app", ["src/App.tsx"]]]);

test("the last todo that changed a file owns it, then the one that planned it", () => {
  expect(ownerOf("src/App.tsx", { todos, touched })).toBe("app");
  expect(ownerOf("src/List.tsx", { todos, touched })).toBe("list");
  expect(ownerOf("src/other.ts", { todos, touched })).toBeUndefined();
  expect(ownerOf(undefined, { todos, touched })).toBeUndefined();
});

test("describes each owner once with its files and report", () => {
  const error = (file: string, message: string) => ({ source: "typescript" as const, file, message });
  const owned = assignErrors([error("src/store.ts", "a"), error("src/store.ts", "b"), error("src/x.ts", "c")], { todos, touched });
  expect(owned.map((item) => item.task)).toEqual(["store", "store", undefined]);
  const text = describeOwners(owned, todos, new Map([["store", { status: "DONE", summary: "Exports useStore." }]]));
  expect(text).toBe('src/store.ts came from the todo "The store".\nIt asked for: Make store.\nIts engineer reported: Exports useStore.');
});
