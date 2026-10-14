import { expect, test } from "bun:test";
import { headTags, robotsText, sitemapXml } from "../site-meta";

const origin = "https://crafter.example";

test("links images and the sitemap by full address when the site address is known", () => {
  const images = (site: string) => headTags(site).filter(({ attrs }) => "property" in attrs && attrs.property === "og:image");
  expect(images(origin)).toHaveLength(1);
  expect(images("")).toEqual([]);
  expect(robotsText(origin)).toContain(`Sitemap: ${origin}/sitemap.xml`);
  expect(robotsText("")).not.toContain("Sitemap");
});

test("keeps private pages out of search", () => {
  expect(robotsText(origin)).toContain("Disallow: /projects");
  expect(sitemapXml(origin)).toContain(`<loc>${origin}/docs</loc>`);
  expect(sitemapXml(origin)).not.toContain("/admin");
});
