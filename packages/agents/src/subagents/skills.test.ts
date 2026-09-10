import { expect, test } from "bun:test";
import { FakeSandbox } from "../sandbox/fake";
import { SkillLibrary, parseSkill } from "./skills";

const source = (roles: string) => `---\nname: charts\ndescription: Draw charts: simple ones\nroles: ${roles}\n---\n\n# Charts\nUse svg.\n`;

test("parses frontmatter and body", () => {
  expect(parseSkill(source("coder, uiExpert"))).toEqual({
    name: "charts",
    description: "Draw charts: simple ones",
    roles: ["coder", "uiExpert"],
    body: "# Charts\nUse svg.",
  });
  expect(() => parseSkill("# no frontmatter", "x/SKILL.md")).toThrow("x/SKILL.md has no frontmatter");
  expect(() => parseSkill(source("wizard"))).toThrow();
});

test("every bundled skill is valid and reaches the coder", async () => {
  const library = await SkillLibrary.load();
  expect(library.forRole("coder").map((skill) => skill.name)).toContain("react-structure");
  expect(library.rulesFor("coder")[0]).toContain("forms (");
});

test("a role can only read its own skills", async () => {
  const library = new SkillLibrary([parseSkill(source("coder"))]);
  const [tool] = library.toolsFor("coder");
  const context = { sandbox: new FakeSandbox() };
  expect(await tool!.run({ name: "charts" }, context)).toEqual({ ok: true, output: "# Charts\nUse svg." });
  expect((await tool!.run({ name: "other" }, context)).ok).toBe(false);
  expect(library.toolsFor("tester")).toEqual([]);
  expect(library.rulesFor("tester")).toEqual([]);
});
