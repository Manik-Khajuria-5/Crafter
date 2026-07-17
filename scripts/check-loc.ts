import { $ } from "bun";
import { LOC_LIMIT, countChangedLines, findCommentLines, parseNumstat, validateMessage } from "./rules";

async function checkRevision(label: string, diffArgs: string[], read: (path: string) => Promise<string>) {
  const numstat = await $`git diff ${diffArgs} --numstat`.text();
  const problems: string[] = [];
  const total = countChangedLines(parseNumstat(numstat));
  if (total > LOC_LIMIT) problems.push(`${label}: ${total} changed lines exceeds ${LOC_LIMIT}`);
  const names = await $`git diff ${diffArgs} --name-only --diff-filter=ACMR`.text();
  for (const path of names.split("\n").filter(Boolean)) {
    const lines = findCommentLines(path, await read(path));
    if (lines.length > 0) problems.push(`${label}: comments in ${path} at lines ${lines.join(", ")}`);
  }
  return problems;
}

async function staged() {
  return checkRevision("staged", ["--cached"], (path) => $`git show :${path}`.text());
}

async function range(spec: string) {
  const shas = (await $`git rev-list --reverse ${spec}`.text()).split("\n").filter(Boolean);
  const problems: string[] = [];
  for (const sha of shas) {
    const message = await $`git log -1 --format=%B ${sha}`.text();
    for (const error of validateMessage(message)) problems.push(`${sha.slice(0, 7)}: ${error}`);
    problems.push(
      ...(await checkRevision(sha.slice(0, 7), [`${sha}^`, sha], (path) => $`git show ${sha}:${path}`.text())),
    );
  }
  return problems;
}

const rangeIndex = Bun.argv.indexOf("--range");
const spec = rangeIndex === -1 ? undefined : Bun.argv[rangeIndex + 1];
const problems = spec ? await range(spec) : await staged();
for (const problem of problems) console.error(problem);
process.exit(problems.length > 0 ? 1 : 0);
