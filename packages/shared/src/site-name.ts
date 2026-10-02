export const SITE_NAME_MAX = 48;
export const SITE_NAME_MIN = 3;

const PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])$/;

const RESERVED = new Set(["admin", "api", "app", "auth", "blog", "crafter", "docs", "help", "login", "mail", "staging", "static", "status", "support", "www"]);

export type SiteNameProblem = "too_short" | "too_long" | "invalid" | "reserved";

export const SITE_NAME_MESSAGES: Record<SiteNameProblem, string> = {
  too_short: `use at least ${SITE_NAME_MIN} characters`,
  too_long: `use at most ${SITE_NAME_MAX} characters`,
  invalid: "use lowercase letters, numbers and single dashes",
  reserved: "this name is reserved",
};

export function siteNameProblem(name: string): SiteNameProblem | undefined {
  if (name.length < SITE_NAME_MIN) return "too_short";
  if (name.length > SITE_NAME_MAX) return "too_long";
  if (!PATTERN.test(name) || name.includes("--")) return "invalid";
  return RESERVED.has(name) ? "reserved" : undefined;
}

const toSlug = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function suggestSiteName(projectName: string, suffix = ""): string {
  const room = SITE_NAME_MAX - (suffix ? suffix.length + 1 : 0);
  const base = toSlug(projectName).slice(0, room).replace(/-+$/, "");
  const name = [base, suffix].filter(Boolean).join("-");
  return siteNameProblem(name) === undefined ? name : ["site", base, suffix].filter(Boolean).join("-").slice(0, SITE_NAME_MAX).replace(/-+$/, "");
}
