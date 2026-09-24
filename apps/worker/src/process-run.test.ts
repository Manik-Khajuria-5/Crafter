import { expect, test } from "bun:test";
import { FakeSandbox, SandboxGoneError, type Sandbox } from "@crafter/agents";
import { gateProvider } from "@crafter/agents/testing";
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
    projects: { sandboxState: async () => ({ sandboxId: "dead" }), history: async () => ({ messages: [] }), complexity: () => ({ read: async () => null, write: async () => undefined }), progress: async () => ({ status: "IN_PROGRESS", messages: [], rounds: 0 }), remember: async () => undefined, todos: async () => [], hasBuilt: async () => false, decisions: async () => ({ answers: [], preferences: [] }), saveDesigns: async () => [], design: async () => undefined, saveSandbox: async (...args) => void saved.push(args) },
    sandboxes: {
      connect: async () => Promise.reject(new SandboxGoneError("dead")),
      create: async () => created[created.push(ready()) - 1]!,
    },
    registry: {
      forRole: (role) => {
        if (role !== "triage") throw new Error("no model configured");
        return { provider: "fake", model: "fake", maxTokens: 100, llm: gateProvider() };
      },
    },
    onEvent: (event) => void events.push(event),
    logger: createLogger("worker-test", { level: "silent" }),
  };
  await processRun(job, deps);
  expect(created).toHaveLength(1);
  expect(saved).toEqual([["p1", "fresh", null]]);
  expect(events.at(-1)).toEqual({ type: "run_failed", error: "no model configured" });
});

test("a run stopped before it starts never boots a sandbox", async () => {
  const events: AgentEvent[] = [];
  const controller = new AbortController();
  controller.abort();
  const fail = () => Promise.reject(new Error("should not boot"));
  await processRun(job, {
    projects: { sandboxState: fail, saveSandbox: fail, history: fail, complexity: () => ({ read: async () => null, write: async () => undefined }), progress: fail, remember: fail, todos: fail, hasBuilt: fail, decisions: fail, saveDesigns: fail, design: fail },
    sandboxes: { connect: fail, create: fail },
    registry: { forRole: () => { throw new Error("unused"); } },
    onEvent: (event) => void events.push(event),
    logger: createLogger("worker-test", { level: "silent" }),
    signal: controller.signal,
  });
  expect(events).toEqual([{ type: "run_stopped", reason: "stopped before it started" }]);
});

test("a retried job for a finished run does nothing", async () => {
  const events: AgentEvent[] = [];
  const fail = () => Promise.reject(new Error("should not run"));
  await processRun(job, {
    projects: { sandboxState: fail, saveSandbox: fail, history: fail, remember: fail, todos: fail, hasBuilt: fail, decisions: fail, saveDesigns: fail, design: fail, complexity: () => ({ read: async () => null, write: async () => undefined }), progress: async () => ({ status: "COMPLETED", messages: [], rounds: 1 }) },
    sandboxes: { connect: fail, create: fail },
    registry: { forRole: () => { throw new Error("unused"); } },
    onEvent: (event) => void events.push(event),
    logger: createLogger("worker-test", { level: "silent" }),
  });
  expect(events).toEqual([]);
});
