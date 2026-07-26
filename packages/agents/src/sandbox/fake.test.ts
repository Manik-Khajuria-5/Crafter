import { describe, expect, test } from "bun:test";
import { FakeSandbox } from "./fake";
import { PathEscapeError } from "./paths";

describe("FakeSandbox", () => {
  test("reads, writes and removes files relative to the root", async () => {
    const sandbox = new FakeSandbox({ "src/App.tsx": "app" });
    await sandbox.writeFile("src/lib/util.ts", "util");
    expect(await sandbox.readFile("./src/App.tsx")).toBe("app");
    expect(await sandbox.exists("src/lib")).toBe(true);
    await sandbox.remove("src/lib");
    expect(await sandbox.exists("src/lib/util.ts")).toBe(false);
  });

  test("lists entries up to a depth", async () => {
    const sandbox = new FakeSandbox({ "package.json": "{}", "src/App.tsx": "", "src/ui/Button.tsx": "" });
    expect((await sandbox.list(".")).map((entry) => `${entry.type}:${entry.path}`)).toEqual(["file:package.json", "dir:src"]);
    expect((await sandbox.list("src", 2)).map((entry) => entry.path)).toEqual(["src/App.tsx", "src/ui", "src/ui/Button.tsx"]);
  });

  test("refuses paths that escape the root", async () => {
    const sandbox = new FakeSandbox();
    await expect(sandbox.readFile("../etc/passwd")).rejects.toBeInstanceOf(PathEscapeError);
    await expect(sandbox.writeFile("/etc/passwd", "x")).rejects.toBeInstanceOf(PathEscapeError);
  });

  test("routes commands to handlers and records them", async () => {
    const sandbox = new FakeSandbox().onExec("npm run build", { exitCode: 0, stdout: "ok", stderr: "" });
    expect(await sandbox.exec("npm run build", { timeoutMs: 5 })).toEqual({ exitCode: 0, stdout: "ok", stderr: "" });
    expect((await sandbox.exec("rm -rf /")).exitCode).toBe(127);
    expect(sandbox.commands.map((entry) => entry.command)).toEqual(["npm run build", "rm -rf /"]);
  });
});
