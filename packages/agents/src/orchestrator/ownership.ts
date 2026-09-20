import type { PlannedTodo } from "@crafter/shared";
import type { BuildError } from "../preview/build-errors";
import type { TaskState } from "./orchestrate";

export type OwnedError = BuildError & { task?: string };

export type Ownership = { todos: PlannedTodo[]; touched: ReadonlyMap<string, string[]> };

export function ownerOf(file: string | undefined, { todos, touched }: Ownership): string | undefined {
  if (!file) return undefined;
  const changed = [...touched].filter(([, files]) => files.includes(file)).at(-1)?.[0];
  return changed ?? todos.find((todo) => todo.files.includes(file))?.key;
}

export function assignErrors(errors: BuildError[], ownership: Ownership): OwnedError[] {
  return errors.map((error) => {
    const task = ownerOf(error.file, ownership);
    return task ? { ...error, task } : error;
  });
}

export function describeOwners(errors: OwnedError[], todos: PlannedTodo[], states: ReadonlyMap<string, TaskState>): string {
  return todos
    .filter((todo) => errors.some((error) => error.task === todo.key))
    .map((todo) => {
      const files = [...new Set(errors.flatMap((error) => (error.task === todo.key && error.file ? [error.file] : [])))];
      return [`${files.join(", ")} came from the todo "${todo.title}".`, `It asked for: ${todo.detail}`, `Its engineer reported: ${states.get(todo.key)?.summary ?? "nothing"}`].join("\n");
    })
    .join("\n\n");
}
