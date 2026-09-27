import { Background, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo } from "react";
import { useTheme } from "@/app/theme";
import { NODE_HEIGHT, NODE_WIDTH, placeItems, type PlanItem } from "./plan";
import { TodoNode } from "./todo-node";

type PlanNode = Node<{ item: PlanItem }, "todo">;

function GraphNode({ data }: NodeProps<PlanNode>) {
  return (
    <>
      <Handle type="target" position={Position.Left} className="opacity-0" />
      <TodoNode item={data.item} />
      <Handle type="source" position={Position.Right} className="opacity-0" />
    </>
  );
}

const NODE_TYPES = { todo: GraphNode };

export function toGraph(items: PlanItem[]): { nodes: PlanNode[]; edges: Edge[] } {
  const keys = new Set(items.map(({ key }) => key));
  return {
    nodes: placeItems(items).map(({ item, x, y }) => ({
      id: item.key,
      type: "todo",
      position: { x, y },
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      ariaLabel: item.title,
      data: { item },
    })),
    edges: items.flatMap(({ key, dependsOn, status }) =>
      dependsOn.filter((name) => keys.has(name)).map((name) => ({ id: `${name}-${key}`, source: name, target: key, animated: status === "RUNNING" })),
    ),
  };
}

export default function PlanGraph({ items }: { items: PlanItem[] }) {
  const { theme } = useTheme();
  const graph = useMemo(() => toGraph(items), [items]);
  return (
    <ReactFlow
      nodes={graph.nodes}
      edges={graph.edges}
      nodeTypes={NODE_TYPES}
      className={theme}
      nodesDraggable={false}
      nodesConnectable={false}
      deleteKeyCode={null}
      minZoom={0.3}
      fitView
      fitViewOptions={{ maxZoom: 1, padding: 0.15 }}
    >
      <Background />
    </ReactFlow>
  );
}
