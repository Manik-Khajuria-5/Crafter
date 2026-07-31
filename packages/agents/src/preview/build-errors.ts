import type { Sandbox } from "../sandbox/types";
import { DEV_LOG } from "./dev-server";

export type BuildError = { source: "vite" | "typescript"; message: string; file?: string };

const VITE_ERROR = /\[vite\] (?:Internal server error|Pre-transform error): (.+)$/;
const VITE_FILE = /^\s*File: (\S+?)(?::\d+(?::\d+)?)?$/;
const VITE_RECOVERED = /\[vite\] (?:hmr update|page reload) (\S+)/;
const TSC_ERROR = /^(\S+?)\(\d+,\d+\): error TS\d+: .+$/;
const SOURCE_PATH = /((?:src|public)\/[\w./@-]+\.\w+)/;

function relativeFile(raw: string | undefined, root: string): string | undefined {
  if (!raw) return undefined;
  const stripped = raw.startsWith(`${root}/`) ? raw.slice(root.length + 1) : raw.replace(/^\//, "");
  return SOURCE_PATH.exec(stripped)?.[1] ?? stripped;
}

export function dedupeErrors(errors: BuildError[]): BuildError[] {
  const seen = new Set<string>();
  return errors.filter((error) => {
    const key = `${error.source}:${error.file ?? ""}:${error.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function parseViteLog(text: string, root: string): BuildError[] {
  const errors: BuildError[] = [];
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    const recovered = VITE_RECOVERED.exec(line);
    if (recovered) {
      const file = relativeFile(recovered[1], root);
      for (let i = errors.length - 1; i >= 0; i -= 1) if (errors[i]!.file === file) errors.splice(i, 1);
      return;
    }
    const match = VITE_ERROR.exec(line);
    if (!match) return;
    const message = match[1]!.trim();
    const fileLine = lines.slice(index + 1, index + 4).map((next) => VITE_FILE.exec(next)?.[1]).find(Boolean);
    const file = relativeFile(fileLine ?? SOURCE_PATH.exec(message)?.[1], root);
    errors.push({ source: "vite", message, ...(file ? { file } : {}) });
  });
  return dedupeErrors(errors);
}

export function parseTscOutput(text: string): BuildError[] {
  return dedupeErrors(
    text.split("\n").flatMap((line): BuildError[] => {
      const match = TSC_ERROR.exec(line.trim());
      return match ? [{ source: "typescript", message: line.trim(), file: match[1]! }] : [];
    }),
  );
}

export class BuildErrorWatcher {
  private offset = 0;

  constructor(
    private readonly sandbox: Sandbox,
    private readonly logPath = DEV_LOG,
  ) {}

  async poll(): Promise<BuildError[]> {
    const result = await this.sandbox.exec(`tail -c +${this.offset + 1} ${this.logPath}`);
    if (result.exitCode !== 0) return [];
    this.offset += Buffer.byteLength(result.stdout);
    return parseViteLog(result.stdout, this.sandbox.root);
  }

  async typecheck(): Promise<BuildError[]> {
    const result = await this.sandbox.exec("npx tsc --noEmit -p .", { timeoutMs: 180_000 });
    if (result.exitCode === 0) return [];
    const errors = parseTscOutput(`${result.stdout}\n${result.stderr}`);
    return errors.length > 0 ? errors : [{ source: "typescript", message: (result.stdout || result.stderr).trim().slice(0, 2_000) }];
  }

  async check(): Promise<BuildError[]> {
    return dedupeErrors([...(await this.poll()), ...(await this.typecheck())]);
  }
}

export function formatBuildErrors(errors: BuildError[]): string {
  return errors.map((error) => `- [${error.source}]${error.file ? ` ${error.file}:` : ""} ${error.message}`).join("\n");
}
