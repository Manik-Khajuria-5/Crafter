import type { Plugin } from "vite";

export const SITE_TITLE = "Crafter: describe a web app, watch it get built";
export const SITE_DESCRIPTION = "Describe a web app and a team of AI agents plans it, writes it and checks it while you watch a live preview.";
export const PUBLIC_PAGES = ["/", "/docs", "/privacy", "/terms"];
const PRIVATE_PAGES = ["/projects", "/settings", "/admin", "/join"];

const named = (name: string, content: string) => ({ tag: "meta", attrs: { name, content }, injectTo: "head" as const });
const property = (key: string, content: string) => ({ tag: "meta", attrs: { property: key, content }, injectTo: "head" as const });

export function headTags(origin: string) {
  return [
    named("description", SITE_DESCRIPTION),
    property("og:type", "website"),
    property("og:site_name", "Crafter"),
    property("og:title", SITE_TITLE),
    property("og:description", SITE_DESCRIPTION),
    ...(origin
      ? [property("og:url", `${origin}/`), property("og:image", `${origin}/og.png`), property("og:image:width", "1200"), property("og:image:height", "630"), named("twitter:card", "summary_large_image")]
      : [named("twitter:card", "summary")]),
  ];
}

export const robotsText = (origin: string) =>
  ["User-agent: *", ...PRIVATE_PAGES.map((path) => `Disallow: ${path}`), ...(origin ? ["", `Sitemap: ${origin}/sitemap.xml`] : []), ""].join("\n");

export const sitemapXml = (origin: string) =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...PUBLIC_PAGES.map((path) => `  <url><loc>${origin}${path}</loc></url>`),
    "</urlset>",
    "",
  ].join("\n");

export function siteMeta(siteUrl = ""): Plugin {
  const origin = siteUrl ? new URL(siteUrl).origin : "";
  return {
    name: "crafter-site-meta",
    transformIndexHtml: (html) => ({ html: html.replace(/<title>.*<\/title>/, `<title>${SITE_TITLE}</title>`), tags: headTags(origin) }),
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "robots.txt", source: robotsText(origin) });
      if (origin) this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemapXml(origin) });
    },
  };
}
