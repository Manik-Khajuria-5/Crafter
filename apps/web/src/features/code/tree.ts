import type { WorkspaceFile } from "@/lib/api/types";

export type TreeNode = { name: string; path: string; kind: "dir"; children: TreeNode[] } | { name: string; path: string; kind: "file" };

type DirNode = Extract<TreeNode, { kind: "dir" }>;

const order = (a: TreeNode, b: TreeNode) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "dir" ? -1 : 1);

function sortTree(nodes: TreeNode[]): TreeNode[] {
  return nodes.sort(order).map((node) => (node.kind === "dir" ? { ...node, children: sortTree(node.children) } : node));
}

export function buildTree(files: WorkspaceFile[]): TreeNode[] {
  const root: DirNode = { name: "", path: "", kind: "dir", children: [] };
  const dirs = new Map<string, DirNode>([["", root]]);
  for (const { path } of files) {
    const parts = path.split("/");
    let parent = root;
    parts.slice(0, -1).forEach((name, index) => {
      const dirPath = parts.slice(0, index + 1).join("/");
      let dir = dirs.get(dirPath);
      if (!dir) {
        dir = { name, path: dirPath, kind: "dir", children: [] };
        dirs.set(dirPath, dir);
        parent.children.push(dir);
      }
      parent = dir;
    });
    parent.children.push({ name: parts.at(-1)!, path, kind: "file" });
  }
  return sortTree(root.children);
}

export const ancestorsOf = (path: string): string[] =>
  path
    .split("/")
    .slice(0, -1)
    .map((_, index, parts) => parts.slice(0, index + 1).join("/"));
