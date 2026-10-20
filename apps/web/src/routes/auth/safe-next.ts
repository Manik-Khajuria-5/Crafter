export function safeNext(next: string | null, fallback = "/projects"): string {
  if (!next?.startsWith("/")) return fallback;
  const here = "https://crafter.invalid";
  const url = URL.parse(next, here);
  return url?.origin === here && !url.pathname.startsWith("//") ? `${url.pathname}${url.search}${url.hash}` : fallback;
}
