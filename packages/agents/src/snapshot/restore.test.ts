import { afterEach, expect, test } from "bun:test";
import { LocalSandbox } from "../sandbox/local";
import { createBundle } from "./bundle";
import { ProjectRepo } from "./repo";
import { INSTALL_COMMAND, RestoreError, restoreBundle } from "./restore";

const opened: LocalSandbox[] = [];

async function open(files: Record<string, string>, installExit = 0) {
  const sandbox = await LocalSandbox.create(files, {
    stubs: [{ match: /^npm install/, result: { exitCode: installExit, stdout: "", stderr: installExit ? "registry down" : "" } }],
  });
  opened.push(sandbox);
  return sandbox;
}

afterEach(async () => {
  for (const sandbox of opened.splice(0)) await sandbox.kill();
});

async function builtProject(manifest: string) {
  const source = await open({ "package.json": "{}", "src/App.tsx": "template" });
  const repo = new ProjectRepo(source);
  await repo.ensure();
  await source.writeFile("src/App.tsx", "counter");
  await source.writeFile("src/Counter.tsx", "new");
  await source.writeFile("package.json", manifest);
  const { sha } = await repo.commit("round 1");
  return { sha, bytes: (await createBundle(source, sha)).bytes };
}

const blank = (installExit = 0) =>
  open({ "package.json": "{}", "src/App.tsx": "template", "src/stray.ts": "x", "node_modules/react/index.js": "dep" }, installExit);

test("rebuilds files and history in a fresh sandbox, keeping installed packages", async () => {
  const { sha, bytes } = await builtProject("{}");
  const target = await blank();
  expect(await restoreBundle(target, bytes, sha)).toEqual({ installed: false });
  expect(await target.readFile("src/App.tsx")).toBe("counter");
  expect(await target.readFile("src/Counter.tsx")).toBe("new");
  expect(await target.exists("src/stray.ts")).toBe(false);
  expect(await target.exists("node_modules/react/index.js")).toBe(true);
  expect(await new ProjectRepo(target).head()).toBe(sha);
  expect(target.commands).not.toContain(INSTALL_COMMAND);
});

test("reinstalls packages when the manifest changed", async () => {
  const { sha, bytes } = await builtProject('{"dependencies":{"zustand":"5"}}');
  const target = await blank();
  expect(await restoreBundle(target, bytes, sha)).toEqual({ installed: true });
  await expect(restoreBundle(await blank(1), bytes, sha)).rejects.toThrow("registry down");
});

test("rejects damaged bundles and bad shas", async () => {
  const { sha } = await builtProject("{}");
  await expect(restoreBundle(await blank(), new Uint8Array([1, 2, 3]), sha)).rejects.toThrow("git restore failed");
  await expect(restoreBundle(await blank(), new Uint8Array(), "HEAD")).rejects.toBeInstanceOf(RestoreError);
});
