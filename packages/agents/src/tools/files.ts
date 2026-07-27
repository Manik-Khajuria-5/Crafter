import { z } from "zod";
import { defineTool, failure, truncate } from "./tool";

const IGNORED_DIRECTORIES = new Set(["node_modules", ".git", "dist", ".vite", ".turbo"]);

export const readFileTool = defineTool({
  name: "read_file",
  description:
    "Read a text file from the project. Paths are relative to the project root. Use startLine and endLine (1-based, inclusive) to read part of a large file.",
  schema: z.object({
    path: z.string().min(1),
    startLine: z.number().int().positive().optional(),
    endLine: z.number().int().positive().optional(),
  }),
  async run({ path, startLine, endLine }, { sandbox }) {
    if (!(await sandbox.exists(path))) return failure(`file not found: ${path}`);
    const content = await sandbox.readFile(path);
    if (startLine === undefined && endLine === undefined) return truncate(content);
    const lines = content.split("\n");
    const from = (startLine ?? 1) - 1;
    const to = endLine ?? lines.length;
    if (from >= lines.length) return failure(`${path} has only ${lines.length} lines`);
    return truncate(lines.slice(from, to).join("\n"));
  },
});

export const listFilesTool = defineTool({
  name: "list_files",
  description:
    "List files and directories under a path in the project, skipping node_modules, .git and build output. Directories end with a slash.",
  schema: z.object({
    path: z.string().default("."),
    depth: z.number().int().min(1).max(6).default(3),
  }),
  async run({ path, depth }, { sandbox }) {
    if (!(await sandbox.exists(path))) return failure(`directory not found: ${path}`);
    const entries = await sandbox.list(path, depth);
    const visible = entries.filter((entry) => !entry.path.split("/").some((part) => IGNORED_DIRECTORIES.has(part)));
    if (visible.length === 0) return `${path} is empty`;
    return truncate(visible.map((entry) => (entry.type === "dir" ? `${entry.path}/` : entry.path)).join("\n"));
  },
});

export const writeFileTool = defineTool({
  name: "write_file",
  description:
    "Create a file or overwrite it with the full new content. Parent directories are created automatically. Prefer edit_file for small changes to existing files.",
  schema: z.object({
    path: z.string().min(1),
    content: z.string(),
  }),
  async run({ path, content }, { sandbox }) {
    const existed = await sandbox.exists(path);
    await sandbox.writeFile(path, content);
    const lines = content.split("\n").length;
    return `${existed ? "updated" : "created"} ${path} (${lines} lines)`;
  },
});
