import { describe, expect, test } from "bun:test";
import { FakeSandbox } from "../sandbox/fake";
import { blockedReason, runCommandTool } from "./command";

describe("run_command", () => {
  test("blocks dev servers, interactive programs and git remotes", () => {
    expect(blockedReason("npm run dev")).toBeDefined();
    expect(blockedReason("npx vite --port 3000")).toBeDefined();
    expect(blockedReason("git push origin main")).toBeDefined();
    expect(blockedReason("npm run build")).toBeUndefined();
    expect(blockedReason("npx vite build")).toBeUndefined();
  });

  test("reports exit code and both streams", async () => {
    const sandbox = new FakeSandbox().onExec("npm run build", { exitCode: 2, stdout: "building", stderr: "TS2304: cannot find name" });
    const result = await runCommandTool.run({ command: "npm run build", timeoutSeconds: 60 }, { sandbox });
    expect(result.ok).toBe(false);
    expect(result.output).toBe("exit code 2\n\nstdout:\nbuilding\n\nstderr:\nTS2304: cannot find name");
    expect(sandbox.commands[0]?.options.timeoutMs).toBe(60_000);
  });

  test("turns sandbox errors into a failed result", async () => {
    const sandbox = new FakeSandbox().onExec("sleep", () => {
      throw new Error("deadline exceeded");
    });
    const result = await runCommandTool.run({ command: "sleep 999", timeoutSeconds: 1 }, { sandbox });
    expect(result).toEqual({ ok: false, output: expect.stringContaining("deadline exceeded") });
  });
});
