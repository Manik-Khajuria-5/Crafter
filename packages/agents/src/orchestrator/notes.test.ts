import { expect, test } from "bun:test";
import { FakeSandbox } from "../sandbox/fake";
import { ToolRegistry } from "../tools/registry";
import { MAX_NOTES, NOTES_FILE, TeamNotes } from "./notes";

test("notes written by one agent reach the next, even after a restart", async () => {
  const sandbox = new FakeSandbox();
  const notes = await TeamNotes.load(sandbox);
  expect(notes.describe()).toBe("");
  const tools = new ToolRegistry([notes.toolFor("store")]);
  await tools.dispatch("save_note", { text: " Ids are strings. " }, { sandbox });
  await tools.dispatch("save_note", { text: "Ids are strings." }, { sandbox });
  const reloaded = await TeamNotes.load(sandbox);
  expect(reloaded.describe()).toBe("Notes from the team:\n- Ids are strings. (store)");
});

test("parallel notes are all kept and old ones fall off", async () => {
  const sandbox = new FakeSandbox();
  const notes = await TeamNotes.load(sandbox);
  await Promise.all(Array.from({ length: MAX_NOTES + 5 }, (_, index) => notes.add("a", `fact ${index}`)));
  const stored = JSON.parse(await sandbox.readFile(NOTES_FILE)) as { text: string }[];
  expect(stored).toHaveLength(MAX_NOTES);
  expect([stored[0]!.text, stored.at(-1)!.text]).toEqual(["fact 5", `fact ${MAX_NOTES + 4}`]);
});

test("a damaged notes file is ignored", async () => {
  expect((await TeamNotes.load(new FakeSandbox({ [NOTES_FILE]: "{" }))).describe()).toBe("");
});
