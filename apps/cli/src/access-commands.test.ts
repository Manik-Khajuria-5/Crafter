import { expect, test } from "bun:test";
import { createAccessService, createGuestLinks } from "@crafter/access";
import { createTestDb } from "@crafter/db/testing";
import { runAccessCommand } from "./access-commands";

test("manages invites and guest links from the command line", async () => {
  const { db, close } = await createTestDb();
  const access = createAccessService(db, { mode: "invite", trialSteps: 1, memberSteps: 900 });
  const links = createGuestLinks(db);
  const run = (...argv: string[]) => runAccessCommand(argv, { db, access, links, webOrigin: "http://web.test" });

  expect(await run("invite", "Ada@example.com")).toEqual(["invited ada@example.com: 900 steps, ends never"]);
  expect(await run("invites")).toEqual(["ada@example.com\tmember\t900\tnever"]);
  const [url] = await run("guest-link", "demo", "day", "--uses", "3");
  const token = new URL(url!).searchParams.get("token")!;
  expect((await links.redeem(token, "guest@example.com")).ok).toBe(true);
  expect((await run("guest-links"))[0]).toContain("demo day\t1/3 used");
  expect(await run("uninvite", "ada@example.com")).toEqual(["ended access for ada@example.com"]);
  expect((await run("prune", "--dry-run"))[0]).toBe("would remove 0 sessions");
  await expect(run("invite", "nope")).rejects.toThrow("email address");
  await expect(run("invite", "a@b.co", "--steps", "-5")).rejects.toThrow();
  await expect(run("dance")).rejects.toThrow('unknown command "dance"');
  await close();
});
