import { z } from "zod";
import { defineTool, failure } from "./tool";

export type Edit = { oldText: string; newText: string; replaceAll?: boolean };

export type EditResult = { ok: true; content: string; replacements: number } | { ok: false; error: string };

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

export function applyEdits(original: string, edits: Edit[]): EditResult {
  let content = original;
  let replacements = 0;
  for (const [position, edit] of edits.entries()) {
    const label = `edit ${position + 1}`;
    if (edit.oldText.length === 0) return { ok: false, error: `${label}: oldText must not be empty` };
    if (edit.oldText === edit.newText) return { ok: false, error: `${label}: oldText and newText are identical` };
    const occurrences = countOccurrences(content, edit.oldText);
    if (occurrences === 0) {
      return { ok: false, error: `${label}: oldText was not found. Re-read the file and copy the exact text, including whitespace.` };
    }
    if (occurrences > 1 && !edit.replaceAll) {
      return { ok: false, error: `${label}: oldText occurs ${occurrences} times. Include more surrounding lines or set replaceAll.` };
    }
    content = content.split(edit.oldText).join(edit.newText);
    replacements += occurrences;
  }
  return { ok: true, content, replacements };
}

export const editFileTool = defineTool({
  name: "edit_file",
  description:
    "Change an existing file by exact search and replace. Each oldText must match the file exactly once unless replaceAll is true. Edits apply in order and the file is only written if every edit succeeds.",
  schema: z.object({
    path: z.string().min(1),
    edits: z
      .array(z.object({ oldText: z.string(), newText: z.string(), replaceAll: z.boolean().optional() }))
      .min(1),
  }),
  async run({ path, edits }, { sandbox }) {
    if (!(await sandbox.exists(path))) return failure(`file not found: ${path}. Use write_file to create it.`);
    const result = applyEdits(await sandbox.readFile(path), edits);
    if (!result.ok) return failure(`${path} was not changed. ${result.error}`);
    await sandbox.writeFile(path, result.content);
    return `edited ${path} (${result.replacements} replacement${result.replacements === 1 ? "" : "s"})`;
  },
});
