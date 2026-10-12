const HIDDEN = /[\p{Cc}\p{Cf}]/gu;
const USEFUL = new Set(["\n", "\t", "\u{200C}", "\u{200D}"]);

export const cleanPrompt = (text: string): string =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(HIDDEN, (character) => (USEFUL.has(character) ? character : ""))
    .trim();
