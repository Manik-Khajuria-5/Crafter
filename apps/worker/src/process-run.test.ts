import { expect, test } from "bun:test";
import { FakeSandbox, type Sandbox } from "@crafter/agents";
import { createLogger, type AgentEvent } from "@crafter/shared";
import { processRun, type ProcessDeps } from "./process-run";

const ok = { exitCode: 0, stdout: "200", stderr: "" };
const ready = () => new FakeSandbox({}, "fresh").onExec("test -f", ok).onExec("curl", ok).onExec("tail", ok);
const job = { runId: "r1", projectId: "p1", prompt: "go", kind: "start" as const };

test("replaces a dead sandbox and reports crashes as failed runs", async () => {
  const saved: (string | null)[][] = [];
  const events: AgentEvent[] = [];
  const created: Sandbox[] = [];
  const deps: ProcessDeps = {
    projects: { sandboxState: async () => ({ sandboxId: "dead" }), saveSandbox: async (...args) => void saved.push(args) },
    sandboxes: {
      connect: async () => Promise.reject(new Error("not found")),
      create: async () => created[created.push(ready()) - 1]!,
    },
    registry: { forRole: () => { throw new Error("no model configured"); } },
    onEvent: (event) => void events.push(event),
    logger: createLogger("worker-test", { level: "silent" }),
  };
  expect(await processRun(job, deps)).toBeUndefined();
  expect(created).toHaveLength(1);
  expect(saved).toEqual([["p1", "fresh", null]]);
  expect(events.at(-1)).toEqual({ type: "run_failed", error: "no model configured" });
});
