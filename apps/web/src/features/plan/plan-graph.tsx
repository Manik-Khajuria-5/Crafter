import { Background, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo } from "react";
import { useTheme } from "@/app/theme";
import { NODE_HEIGHT, NODE_WIDTH, placeItems, type PlanItem } from "./plan";
import { TodoNode } from "./todo-node";

type Select = (key: string) => void;
type PlanNode = Node<{ item: PlanItem; onSelect: Select }, "todo">;

function GraphNode({ data }: NodeProps<PlanNode>) {
  return (
    <>
      <Handle type="target" position={Position.Left} className={ANCHOR} />
      <TodoNode item={data.item} onOpen={() => data.onSelect(data.item.key)} />
      <Handle type="source" position={Position.Right} className={ANCHOR} />
    </>
  );
}

const ANCHOR = "size-0! min-h-0! min-w-0! border-0! opacity-0";

const NODE_TYPES = { todo: GraphNode };

export function toGraph(items: PlanItem[], onSelect: Select): { nodes: PlanNode[]; edges: Edge[] } {
  const keys = new Set(items.map(({ key }) => key));
  return {
    nodes: placeItems(items).map(({ item, x, y }) => ({
      id: item.key,
      type: "todo",
      position: { x, y },
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      data: { item, onSelect },
    })),
    edges: items.flatMap(({ key, dependsOn, status }) =>
      dependsOn.filter((name) => keys.has(name)).map((name) => ({ id: `${name}-${key}`, source: name, target: key, animated: status === "RUNNING" })),
    ),
  };
}

export default function PlanGraph({ items, onSelect }: { items: PlanItem[]; onSelect: Select }) {
  const { theme } = useTheme();
  const graph = useMemo(() => toGraph(items, onSelect), [items, onSelect]);
  return (
    <ReactFlow
      nodes={graph.nodes}
      edges={graph.edges}
      nodeTypes={NODE_TYPES}
      className={theme}
      nodesDraggable={false}
      nodesFocusable={false}
      edgesFocusable={false}
      nodesConnectable={false}
      deleteKeyCode={null}
      minZoom={0.3}
      fitView
      fitViewOptions={{ maxZoom: 1, padding: 0.15 }}
    >
      <Background color="var(--border)" bgColor="var(--card)" />
    </ReactFlow>
  );
}
