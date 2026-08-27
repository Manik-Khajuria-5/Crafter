import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { AgentEvent } from "@crafter/shared";
import { FakeSandbox } from "../sandbox/fake";
import { LocalSandbox } from "../sandbox/local";
import { ProjectRepo } from "./repo";
import { RoundRecorder, type RoundRecord } from "./rounds";

let sandbox: LocalSandbox;

beforeEach(async () => {
  sandbox = await LocalSandbox.create({ "src/App.tsx": "one", "node_modules/react/index.js": "dep" });
});

afterEach(() => sandbox.kill());

describe("ProjectRepo", () => {
  test("starts a repository without dependencies and commits only real changes", async () => {
    const repo = new ProjectRepo(sandbox);
    await repo.ensure();
    expect((await sandbox.exec("git ls-files")).stdout.trim()).toBe("src/App.tsx");
    const first = await repo.head();
    expect(await repo.commit("nothing")).toEqual({ sha: first!, changed: false, filesChanged: 0 });
    await sandbox.writeFile("src/App.tsx", "two");
    await sandbox.writeFile("src/New.tsx", "new");
    const commit = await repo.commit("it's $(whoami)");
    expect(commit).toMatchObject({ changed: true, filesChanged: 2 });
    expect((await sandbox.exec("git log -1 --format=%s")).stdout.trim()).toBe("it's $(whoami)");
  });

  test("untracks dependencies committed by an older template", async () => {
    await sandbox.exec("git init -q && git add -A && git -c user.name=a -c user.email=a@b commit -q -m init");
    const repo = new ProjectRepo(sandbox);
    await repo.ensure();
    await repo.commit("round 1");
    expect((await sandbox.exec("git ls-files")).stdout.trim()).toBe("src/App.tsx");
    expect(await sandbox.exists("node_modules/react/index.js")).toBe(true);
  });
});

describe("RoundRecorder", () => {
  test("numbers rounds and reports their commits", async () => {
    const events: AgentEvent[] = [];
    const recorder = new RoundRecorder({ sandbox, onEvent: (event) => void events.push(event), firstRound: 2 });
    await recorder.prepare();
    await sandbox.writeFile("src/App.tsx", "two");
    const record = await recorder.record({ text: "Built\na counter." });
    expect(record).toEqual({ round: 2, summary: "Built a counter.", filesChanged: 1, commitSha: expect.stringMatching(/^[0-9a-f]{40}$/) });
    await recorder.record({ text: "" });
    expect(events).toEqual([{ type: "round_completed", round: 2, commitSha: record.commitSha! }, { type: "round_completed", round: 3 }]);
  });

  test("keeps the build going when git is broken", async () => {
    const records: RoundRecord[] = [];
    const recorder = new RoundRecorder({ sandbox: new FakeSandbox(), onEvent: () => undefined, onRound: (record) => void records.push(record) });
    await recorder.prepare();
    await recorder.record({ text: "done" });
    expect(records[0]).toMatchObject({ round: 0, filesChanged: 0, error: expect.any(Error) });
  });
});
