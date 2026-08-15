const MAX_NAME = 60;
const MAX_DESCRIPTION = 2_000;

export function projectNameFrom(prompt: string): string {
  const words = prompt.trim().replace(/\s+/g, " ").split(" ").slice(0, 6).join(" ");
  const clipped = words.length > MAX_NAME ? `${words.slice(0, MAX_NAME - 1).trimEnd()}…` : words;
  const name = clipped.replace(/[.,;:!?]+$/, "");
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : "Untitled project";
}

export const projectDescriptionFrom = (prompt: string) => prompt.trim().slice(0, MAX_DESCRIPTION);
