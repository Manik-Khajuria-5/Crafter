import { agentRoleSchema, type AgentRole } from "@crafter/shared";
import { z } from "zod";
import { defineTool, failure, type Tool } from "../tools/tool";

export type Skill = { name: string; description: string; roles: AgentRole[]; body: string };

export const SKILLS_DIRECTORY = new URL("../../skills", import.meta.url).pathname;

const frontmatterSchema = z.object({
  name: z.string().regex(/^[a-z0-9-]+$/),
  description: z.string().min(1).max(300),
  roles: z.string().transform((value) => value.split(",").map((role) => agentRoleSchema.parse(role.trim()))),
});

export function parseSkill(source: string, path = "SKILL.md"): Skill {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source);
  if (!match) throw new Error(`${path} has no frontmatter`);
  const fields = match[1]!.split("\n").map((line) => {
    const colon = line.indexOf(":");
    return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
  });
  const parsed = frontmatterSchema.safeParse(Object.fromEntries(fields));
  if (!parsed.success) throw new Error(`${path} has invalid frontmatter: ${z.prettifyError(parsed.error)}`);
  return { ...parsed.data, body: match[2]!.trim() };
}

export class SkillLibrary {
  constructor(private readonly skills: Skill[]) {}

  static async load(directory = SKILLS_DIRECTORY): Promise<SkillLibrary> {
    const paths = (await Array.fromAsync(new Bun.Glob("*/SKILL.md").scan(directory))).sort();
    return new SkillLibrary(await Promise.all(paths.map(async (path) => parseSkill(await Bun.file(`${directory}/${path}`).text(), path))));
  }

  forRole(role: AgentRole): Skill[] {
    return this.skills.filter((skill) => skill.roles.includes(role));
  }

  rulesFor(role: AgentRole): string[] {
    const skills = this.forRole(role);
    if (skills.length === 0) return [];
    const listing = skills.map((skill) => `${skill.name} (${skill.description})`).join("; ");
    return [`Read a matching guide with read_skill before you start work it covers. Guides: ${listing}`];
  }

  toolsFor(role: AgentRole): Tool[] {
    const skills = this.forRole(role);
    if (skills.length === 0) return [];
    return [
      defineTool({
        name: "read_skill",
        description: "Read one of the guides listed in your rules.",
        schema: z.object({ name: z.string().min(1) }),
        async run({ name }) {
          const skill = skills.find((candidate) => candidate.name === name);
          return skill ? skill.body : failure(`no guide called "${name}". Guides: ${skills.map((candidate) => candidate.name).join(", ")}`);
        },
      }) as unknown as Tool,
    ];
  }
}

let shared: Promise<SkillLibrary> | undefined;

export const defaultSkills = (): Promise<SkillLibrary> => (shared ??= SkillLibrary.load());
