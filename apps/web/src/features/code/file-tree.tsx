import { FileCode2, Folder, FolderOpen } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { ancestorsOf, type TreeNode } from "./tree";

type FileTreeProps = { nodes: TreeNode[]; selected: string | null; onSelect: (path: string) => void };

const ROW = "flex w-full items-center gap-1.5 py-1 pr-2 text-left outline-none hover:bg-muted focus-visible:bg-muted";

export function FileTree({ nodes, selected, onSelect }: FileTreeProps) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(["src", ...ancestorsOf(selected ?? "")]));
  const toggle = (path: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  const render = (node: TreeNode, depth: number) => {
    const indent = { paddingLeft: `${depth * 12 + 8}px` };
    if (node.kind === "file") {
      return (
        <li key={node.path}>
          <button
            type="button"
            style={indent}
            onClick={() => onSelect(node.path)}
            aria-current={node.path === selected ? "true" : undefined}
            className={cn(ROW, node.path === selected && "bg-muted font-medium")}
          >
            <FileCode2 aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{node.name}</span>
          </button>
        </li>
      );
    }
    const expanded = open.has(node.path);
    const FolderIcon = expanded ? FolderOpen : Folder;
    return (
      <li key={node.path}>
        <button type="button" style={indent} onClick={() => toggle(node.path)} aria-expanded={expanded} className={ROW}>
          <FolderIcon aria-hidden className="size-3.5 shrink-0 text-brand" />
          <span className="truncate">{node.name}</span>
        </button>
        {expanded ? <ul>{node.children.map((child) => render(child, depth + 1))}</ul> : null}
      </li>
    );
  };

  return (
    <ul role="tree" aria-label="Project files" className="py-2 font-mono text-xs">
      {nodes.map((node) => render(node, 0))}
    </ul>
  );
}
