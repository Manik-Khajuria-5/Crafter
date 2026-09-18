import type { PlannedTodo } from "@crafter/shared";
import type { LevelStrategy, TaskOutcome, TaskRunner } from "./orchestrate";
import type { Worktree, WorktreeManager } from "./worktrees";

export const PARALLEL_TODOS = 3;

export type LandResult = TaskOutcome;

export type ParallelOptions = {
  worktrees: WorktreeManager;
  land: (todo: PlannedTodo, worktree: Worktree, outcome: TaskOutcome) => Promise<LandResult>;
  before?: () => Promise<void>;
  after?: () => Promise<void>;
  concurrency?: number;
};

export async function inPool<Item>(items: Item[], size: number, work: (item: Item) => Promise<void>): Promise<void> {
  const queue = [...items];
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function inParallel(options: ParallelOptions): LevelStrategy {
  const { worktrees, land } = options;
  return async (todos, run: TaskRunner) => {
    await options.before?.();
    const trees = new Map<string, Worktree>();
    const outcomes = new Map<string, TaskOutcome>();
    for (const { key } of todos) trees.set(key, await worktrees.open(key));
    try {
      await inPool(todos, options.concurrency ?? PARALLEL_TODOS, async (todo) => {
        outcomes.set(todo.key, await run(todo, trees.get(todo.key)!.sandbox));
      });
      for (const todo of todos) {
        const tree = trees.get(todo.key)!;
        const outcome = outcomes.get(todo.key)!;
        if (!outcome.ok) continue;
        try {
          const { changed } = await worktrees.commit(tree, `${todo.key}: ${todo.title}`);
          if (changed) outcomes.set(todo.key, await land(todo, tree, outcome));
        } catch (error) {
          outcomes.set(todo.key, { ok: false, summary: `could not merge: ${messageOf(error)}` });
        }
      }
      await options.after?.();
    } finally {
      for (const tree of trees.values()) await worktrees.close(tree).catch(() => undefined);
    }
    return outcomes;
  };
}
