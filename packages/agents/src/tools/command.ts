import { z } from "zod";
import { CommandAbortedError } from "../sandbox/types";
import { defineTool, failure, truncate } from "./tool";

const BLOCKED: { pattern: RegExp; reason: string }[] = [
  { pattern: /\b(npm|pnpm|yarn|bun)\s+(run\s+)?(dev|start|preview)\b/, reason: "the dev server is managed for you and is already running" },
  { pattern: /(^|\s)vite(\s|$)(?!build)/, reason: "the dev server is managed for you and is already running" },
  { pattern: /\b(vim|nano|less|more|top|htop)\b/, reason: "interactive programs are not supported" },
  { pattern: /\bgit\s+(push|remote)\b/, reason: "the project repository is managed for you" },
];

export const COMMAND_OUTPUT_CHARS = 20_000;

export function blockedReason(command: string): string | undefined {
  return BLOCKED.find((entry) => entry.pattern.test(command))?.reason;
}

export function formatCommandResult(exitCode: number, stdout: string, stderr: string): string {
  const sections = [`exit code ${exitCode}`];
  if (stdout.trim()) sections.push(`stdout:\n${truncate(stdout.trimEnd(), COMMAND_OUTPUT_CHARS)}`);
  if (stderr.trim()) sections.push(`stderr:\n${truncate(stderr.trimEnd(), COMMAND_OUTPUT_CHARS)}`);
  return sections.join("\n\n");
}

export const runCommandTool = defineTool({
  name: "run_command",
  description:
    "Run a non-interactive shell command in the project, such as npm install <pkg>, npm run build or npx tsc --noEmit. Do not start the dev server; it is already running.",
  schema: z.object({
    command: z.string().min(1),
    cwd: z.string().optional(),
    timeoutSeconds: z.number().int().min(1).max(600).default(120),
  }),
  async run({ command, cwd, timeoutSeconds }, { sandbox, signal }) {
    const reason = blockedReason(command);
    if (reason) return failure(`refused to run "${command}": ${reason}`);
    try {
      const result = await sandbox.exec(command, { ...(cwd ? { cwd } : {}), timeoutMs: timeoutSeconds * 1000, ...(signal ? { signal } : {}) });
      return {
        ok: result.exitCode === 0,
        output: formatCommandResult(result.exitCode, result.stdout, result.stderr),
      };
    } catch (error) {
      if (error instanceof CommandAbortedError) return failure(`command was cancelled: ${command}`);
      const message = error instanceof Error ? error.message : String(error);
      return failure(`command failed to complete within ${timeoutSeconds}s or could not start: ${message}`);
    }
  },
});
