export type DagNode = { key: string; dependsOn: string[] };

export class DagError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DagError";
  }
}

function assertKnown(nodes: DagNode[]): void {
  const keys = new Set<string>();
  for (const { key } of nodes) {
    if (keys.has(key)) throw new DagError(`"${key}" appears twice`);
    keys.add(key);
  }
  for (const { key, dependsOn } of nodes) {
    const missing = dependsOn.find((name) => !keys.has(name));
    if (missing) throw new DagError(`"${key}" depends on unknown "${missing}"`);
  }
}

export function findCycle(nodes: DagNode[]): string[] | undefined {
  const byKey = new Map(nodes.map((node) => [node.key, node]));
  const finished = new Set<string>();

  const visit = (key: string, path: string[]): string[] | undefined => {
    const seenAt = path.indexOf(key);
    if (seenAt !== -1) return [...path.slice(seenAt), key];
    if (finished.has(key)) return undefined;
    for (const next of byKey.get(key)?.dependsOn ?? []) {
      const cycle = visit(next, [...path, key]);
      if (cycle) return cycle;
    }
    finished.add(key);
    return undefined;
  };

  for (const { key } of nodes) {
    const cycle = visit(key, []);
    if (cycle) return cycle;
  }
  return undefined;
}

export function topoLevels<Node extends DagNode>(nodes: Node[]): Node[][] {
  assertKnown(nodes);
  const cycle = findCycle(nodes);
  if (cycle) throw new DagError(`todos depend on each other in a circle: ${cycle.join(" -> ")}`);
  const done = new Set<string>();
  const levels: Node[][] = [];
  let waiting = nodes;
  while (waiting.length > 0) {
    const level = waiting.filter((node) => node.dependsOn.every((name) => done.has(name)));
    waiting = waiting.filter((node) => !level.includes(node));
    for (const { key } of level) done.add(key);
    levels.push(level);
  }
  return levels;
}
