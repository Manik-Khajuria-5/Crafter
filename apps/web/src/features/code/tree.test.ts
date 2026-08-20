import { expect, test } from "bun:test";
import { ancestorsOf, buildTree } from "./tree";

test("nests files under folders with folders first", () => {
  const tree = buildTree([{ path: "src/main.tsx" }, { path: "index.html" }, { path: "src/components/Button.tsx" }, { path: "src/App.tsx" }]);
  expect(tree.map((node) => node.path)).toEqual(["src", "index.html"]);
  const src = tree[0]!;
  expect(src.kind === "dir" && src.children.map((node) => node.name)).toEqual(["components", "App.tsx", "main.tsx"]);
});

test("lists the folders above a file", () => {
  expect(ancestorsOf("src/components/ui/button.tsx")).toEqual(["src", "src/components", "src/components/ui"]);
  expect(ancestorsOf("index.html")).toEqual([]);
});
