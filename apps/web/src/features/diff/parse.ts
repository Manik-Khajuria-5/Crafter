export type DiffLine = { kind: "hunk" | "add" | "remove" | "context"; text: string };

export type FileDiff = {
  path: string;
  change: "added" | "deleted" | "modified";
  additions: number;
  deletions: number;
  lines: DiffLine[];
};

const HEADER = /^diff --git a\/(.+?) b\/(.+)$/;
const META = /^(index |--- |\+\+\+ |similarity |rename |old mode|new mode|\\ No newline)/;

function lineOf(raw: string): DiffLine | undefined {
  if (raw.startsWith("@@")) return { kind: "hunk", text: raw };
  if (META.test(raw)) return undefined;
  if (raw.startsWith("+")) return { kind: "add", text: raw.slice(1) };
  if (raw.startsWith("-")) return { kind: "remove", text: raw.slice(1) };
  if (raw.startsWith(" ")) return { kind: "context", text: raw.slice(1) };
  return undefined;
}

export function parseDiff(text: string): FileDiff[] {
  const files: FileDiff[] = [];
  let current: FileDiff | undefined;
  for (const raw of text.split("\n")) {
    const header = HEADER.exec(raw);
    if (header) {
      current = { path: header[2]!, change: "modified", additions: 0, deletions: 0, lines: [] };
      files.push(current);
      continue;
    }
    if (!current) continue;
    if (raw.startsWith("new file mode")) current.change = "added";
    if (raw.startsWith("deleted file mode")) current.change = "deleted";
    const line = lineOf(raw);
    if (!line) continue;
    if (line.kind === "add") current.additions += 1;
    if (line.kind === "remove") current.deletions += 1;
    current.lines.push(line);
  }
  return files;
}
