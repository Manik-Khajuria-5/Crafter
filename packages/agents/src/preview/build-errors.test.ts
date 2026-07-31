import { describe, expect, test } from "bun:test";
import { FakeSandbox } from "../sandbox/fake";
import { BuildErrorWatcher, formatBuildErrors, parseTscOutput, parseViteLog } from "./build-errors";

const ROOT = "/home/user/app";

const viteLog = [
  "  VITE v7.0.0  ready in 300 ms",
  `10:01:02 AM [vite] Internal server error: ${ROOT}/src/App.tsx: Unexpected token (5:2)`,
  "  Plugin: vite:react-babel",
  `  File: ${ROOT}/src/App.tsx:5:2`,
  '10:01:03 AM [vite] Pre-transform error: Failed to resolve import "./Missing" from "src/main.tsx". Does the file exist?',
  '10:01:03 AM [vite] Pre-transform error: Failed to resolve import "./Missing" from "src/main.tsx". Does the file exist?',
].join("\n");

describe("parseViteLog", () => {
  test("extracts internal and pre-transform errors with files, deduped", () => {
    expect(parseViteLog(viteLog, ROOT)).toEqual([
      { source: "vite", message: `${ROOT}/src/App.tsx: Unexpected token (5:2)`, file: "src/App.tsx" },
      { source: "vite", message: 'Failed to resolve import "./Missing" from "src/main.tsx". Does the file exist?', file: "src/main.tsx" },
    ]);
  });

  test("drops errors for files that hot reloaded afterwards", () => {
    const errors = parseViteLog(`${viteLog}\n10:02:00 AM [vite] hmr update /src/App.tsx`, ROOT);
    expect(errors.map((error) => error.file)).toEqual(["src/main.tsx"]);
  });
});

test("parseTscOutput reads file-scoped compiler errors", () => {
  const output = "src/App.tsx(3,7): error TS2322: Type 'string' is not assignable to type 'number'.\nFound 1 error.";
  expect(parseTscOutput(output)).toEqual([
    { source: "typescript", file: "src/App.tsx", message: "src/App.tsx(3,7): error TS2322: Type 'string' is not assignable to type 'number'." },
  ]);
});

describe("BuildErrorWatcher", () => {
  test("only reports log lines written since the last poll", async () => {
    let log = viteLog;
    const sandbox = new FakeSandbox().onExec("tail -c", (command) => {
      const start = Number(/\+(\d+)/.exec(command)![1]) - 1;
      return { exitCode: 0, stdout: log.slice(start), stderr: "" };
    });
    const watcher = new BuildErrorWatcher(sandbox);
    expect(await watcher.poll()).toHaveLength(2);
    expect(await watcher.poll()).toEqual([]);
    log += "\n[vite] Internal server error: src/Card.tsx: boom";
    expect(await watcher.poll()).toEqual([{ source: "vite", message: "src/Card.tsx: boom", file: "src/Card.tsx" }]);
  });

  test("combines the log with a type check", async () => {
    const sandbox = new FakeSandbox()
      .onExec("tail -c", { exitCode: 1, stdout: "", stderr: "no log" })
      .onExec("npx tsc", { exitCode: 2, stdout: "src/a.ts(1,1): error TS1005: ';' expected.", stderr: "" });
    const errors = await new BuildErrorWatcher(sandbox).check();
    expect(formatBuildErrors(errors)).toBe("- [typescript] src/a.ts: src/a.ts(1,1): error TS1005: ';' expected.");
  });
});
