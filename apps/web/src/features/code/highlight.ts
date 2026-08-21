import { languageFor } from "./language";

const THEMES = { light: "github-light", dark: "github-dark" } as const;

export async function highlight(code: string, path: string): Promise<string> {
  const { codeToHtml } = await import("shiki/bundle/web");
  const lang = languageFor(path);
  try {
    return await codeToHtml(code, { lang, themes: THEMES, defaultColor: "light" });
  } catch {
    return codeToHtml(code, { lang: "text", themes: THEMES, defaultColor: "light" });
  }
}
