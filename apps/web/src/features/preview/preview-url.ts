export function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === "/") return "/";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function previewSrc(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const target = new URL(normalizePath(path), base);
  return target.origin === base.origin ? target.toString() : base.toString();
}

export function displayHost(baseUrl: string): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return baseUrl;
  }
}
