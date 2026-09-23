import { z } from "zod";
import type { Sandbox } from "../sandbox/types";
import { defineTool, type Tool } from "../tools/tool";

export const NOTES_FILE = ".git/crafter-notes.json";
export const MAX_NOTES = 40;

const noteSchema = z.object({ from: z.string(), text: z.string() });

export type TeamNote = z.infer<typeof noteSchema>;

export const NOTES_RULE =
  "Use save_note for a fact that other engineers need and cannot see quickly in the code, such as a naming choice, a trap or a decision. Do not log progress.";

export class TeamNotes {
  private saving: Promise<void> = Promise.resolve();

  private constructor(
    private readonly sandbox: Sandbox,
    private notes: TeamNote[],
  ) {}

  static async load(sandbox: Sandbox): Promise<TeamNotes> {
    try {
      const stored = (await sandbox.exists(NOTES_FILE)) ? z.array(noteSchema).parse(JSON.parse(await sandbox.readFile(NOTES_FILE))) : [];
      return new TeamNotes(sandbox, stored.slice(-MAX_NOTES));
    } catch {
      return new TeamNotes(sandbox, []);
    }
  }

  add(from: string, text: string): Promise<void> {
    if (!this.notes.some((note) => note.text === text)) this.notes = [...this.notes, { from, text }].slice(-MAX_NOTES);
    const content = JSON.stringify(this.notes);
    this.saving = this.saving.then(() => this.sandbox.writeFile(NOTES_FILE, content)).catch(() => undefined);
    return this.saving;
  }

  describe(): string {
    if (this.notes.length === 0) return "";
    return `Notes from the team:\n${this.notes.map(({ from, text }) => `- ${text} (${from})`).join("\n")}`;
  }

  toolFor(from: string): Tool {
    return defineTool({
      name: "save_note",
      description: "Save one short fact for the engineers who work on later tasks.",
      schema: z.object({ text: z.string().trim().min(1).max(300) }),
      run: async ({ text }) => {
        await this.add(from, text);
        return "saved";
      },
    });
  }
}
