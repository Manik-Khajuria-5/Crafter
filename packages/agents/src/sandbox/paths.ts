import { posix } from "node:path";

export class PathEscapeError extends Error {
  constructor(path: string) {
    super(`path "${path}" is outside the project root`);
    this.name = "PathEscapeError";
  }
}

export function resolveInRoot(root: string, path: string): string {
  const resolved = posix.resolve(root, path);
  if (resolved !== root && !resolved.startsWith(`${root}/`)) throw new PathEscapeError(path);
  return resolved;
}

export function relativeToRoot(root: string, path: string): string {
  return posix.relative(root, path) || ".";
}
