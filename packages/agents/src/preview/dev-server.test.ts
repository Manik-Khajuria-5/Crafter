import { describe, expect, test } from "bun:test";
import { FakeSandbox } from "../sandbox/fake";
import { DEV_LOG, DevServer, DevServerError } from "./dev-server";

const ok = (stdout = "") => ({ exitCode: 0, stdout, stderr: "" });

function fakeServer(options: { upAfterProbes: number; logExists: boolean }) {
  let probes = 0;
  let started = false;
  let logExists = options.logExists;
  const sandbox = new FakeSandbox()
    .onExec("test -f", () => (logExists ? ok() : { exitCode: 1, stdout: "", stderr: "" }))
    .onExec("curl", () => {
      probes += 1;
      return ok(started && probes > options.upAfterProbes ? "200" : "000");
    })
    .onExec("pkill", ok())
    .onExec("nohup", () => {
      started = true;
      logExists = true;
      return ok();
    })
    .onExec("tail", ok("vite exploded"));
  const server = new DevServer(sandbox, { pollMs: 10, startTimeoutMs: 50, sleep: async () => undefined });
  return { sandbox, server, markStarted: () => (started = true) };
}

describe("DevServer", () => {
  test("starts the server in the background and waits for the port", async () => {
    const { sandbox, server } = fakeServer({ upAfterProbes: 2, logExists: false });
    expect(await server.ensureRunning()).toBe("https://5173-fake-sandbox.sandbox.test");
    const started = sandbox.commands.find((entry) => entry.command.startsWith("nohup"));
    expect(started?.command).toContain(`--port 5173 --strictPort > ${DEV_LOG}`);
    expect(sandbox.commands.filter((entry) => entry.command.startsWith("curl"))).toHaveLength(3);
  });

  test("reuses a managed server that is already up", async () => {
    const { sandbox, server, markStarted } = fakeServer({ upAfterProbes: 0, logExists: true });
    markStarted();
    await server.ensureRunning();
    expect(sandbox.commands.some((entry) => entry.command.startsWith("nohup"))).toBe(false);
  });

  test("fails with the log tail when the port never opens", async () => {
    const { server } = fakeServer({ upAfterProbes: 1_000, logExists: false });
    const error = await server.start().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(DevServerError);
    expect((error as DevServerError).log).toBe("vite exploded");
  });
});
