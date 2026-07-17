export const LOC_LIMIT = 300;

const IGNORED = [
  /(^|\/)bun\.lock$/,
  /^packages\/db\/drizzle\//,
  /\.(png|jpe?g|gif|webp|avif|ico|svg|woff2?|ttf)$/,
];

const COMMENT_STYLES: { files: RegExp; comment: RegExp }[] = [
  {
    files: /\.(ya?ml|sh|toml)$|(^|\/)(Dockerfile[^/]*|\.gitignore|\.dockerignore|\.env\.example)$/,
    comment: /^\s*#(?!!)/,
  },
  { files: /\.sql$/, comment: /^\s*--/ },
  { files: /\.(css|scss)$/, comment: /\/\*/ },
  { files: /\.html$/, comment: /<!--/ },
];

export type FileStat = { path: string; added: number; deleted: number };

export function isIgnored(path: string): boolean {
  return IGNORED.some((pattern) => pattern.test(path));
}

export function parseNumstat(output: string): FileStat[] {
  return output
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const [added = "-", deleted = "-", path = ""] = line.split("\t");
      return {
        path,
        added: added === "-" ? 0 : Number(added),
        deleted: deleted === "-" ? 0 : Number(deleted),
      };
    });
}

export function countChangedLines(stats: FileStat[]): number {
  return stats
    .filter((stat) => !isIgnored(stat.path))
    .reduce((total, stat) => total + stat.added + stat.deleted, 0);
}

export function findCommentLines(path: string, content: string): number[] {
  if (isIgnored(path)) return [];
  const style = COMMENT_STYLES.find((candidate) => candidate.files.test(path));
  if (!style) return [];
  return content
    .split("\n")
    .flatMap((line, index) => (style.comment.test(line) ? [index + 1] : []));
}

const CONVENTIONAL =
  /^(feat|fix|chore|docs|refactor|test|perf|build|ci|style|revert|ops|deploy)(\([a-z0-9-]+\))?!?: \S/;
const TRAILER = /^[A-Za-z][A-Za-z-]*: /;
const BANNED = /co-authored-by|generated with|signed-off-by/i;

export function validateMessage(raw: string): string[] {
  const lines = raw
    .split("\n")
    .filter((line) => !line.startsWith("#"))
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);
  const errors: string[] = [];
  const [subject = "", detail] = lines;
  if (lines.length === 0) errors.push("message is empty");
  if (lines.length > 2) errors.push("message must be 1 or 2 lines");
  if (!CONVENTIONAL.test(subject)) errors.push("subject must be type(scope): subject");
  if (subject.length > 72) errors.push("subject must be at most 72 characters");
  if (detail && TRAILER.test(detail)) errors.push("trailers are not allowed");
  if (BANNED.test(raw)) errors.push("attribution lines are not allowed");
  return errors;
}
