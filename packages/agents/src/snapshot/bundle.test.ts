import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { LocalSandbox } from "../sandbox/local";
import { BundleTooLargeError, createBundle } from "./bundle";
import { GitError, ProjectRepo } from "./repo";

let sandbox: LocalSandbox;
let repo: ProjectRepo;

beforeEach(async () => {
  sandbox = await LocalSandbox.create({ "src/App.tsx": "one" });
  repo = new ProjectRepo(sandbox);
  await repo.ensure();
});

afterEach(() => sandbox.kill());

const leftovers = async () => (await readdir(join(sandbox.root, ".git"))).filter((name) => name.endsWith(".bundle"));

describe("createBundle", () => {
  test("packs the whole history into one portable file", async () => {
    await sandbox.writeFile("src/App.tsx", "two");
    const { sha } = await repo.commit("round 1");
    const bundle = await createBundle(sandbox, sha);
    expect(bundle.head).toBe(sha);
    const copy = await mkdtemp(join(tmpdir(), "crafter-bundle-"));
    try {
      await Bun.write(join(copy, "p.bundle"), bundle.bytes);
      await $`git clone -q ${join(copy, "p.bundle")} ${join(copy, "out")}`.quiet();
      expect(await Bun.file(join(copy, "out/src/App.tsx")).text()).toBe("two");
      expect((await $`git -C ${join(copy, "out")} rev-list --count HEAD`.text()).trim()).toBe("2");
    } finally {
      await rm(copy, { recursive: true, force: true });
    }
    expect(await leftovers()).toEqual([]);
  });

  test("covers an older round once newer ones exist", async () => {
    const first = (await repo.head())!;
    await sandbox.writeFile("src/App.tsx", "two");
    const { sha } = await repo.commit("round 1");
    expect((await createBundle(sandbox, first)).head).toBe(sha);
  });

  test("refuses unknown commits, bad shas and oversized projects", async () => {
    await expect(createBundle(sandbox, "a".repeat(40))).rejects.toBeInstanceOf(GitError);
    await expect(createBundle(sandbox, "HEAD; rm -rf /")).rejects.toBeInstanceOf(GitError);
    await expect(createBundle(sandbox, (await repo.head())!, 10)).rejects.toBeInstanceOf(BundleTooLargeError);
    expect(await leftovers()).toEqual([]);
  });
});
