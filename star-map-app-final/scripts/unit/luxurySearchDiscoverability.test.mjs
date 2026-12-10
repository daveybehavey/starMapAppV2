import assert from "node:assert/strict";
import fs from "node:fs";
import { register } from "node:module";
import test from "node:test";

register("./tsResolveHook.mjs", import.meta.url);

const origin = "https://starmapco.com";
const read = (rel) => fs.readFileSync(new URL("../../" + rel, import.meta.url), "utf8");

test("#270 sitemap excludes the retired gift URL and keeps its canonical destination exactly once", async () => {
  const { buildSitemapEntries } = await import("../../src/lib/buildSitemapEntries.ts");
  const paths = buildSitemapEntries({ baseUrl: origin + "/", blogPosts: [] })
    .map(({ url }) => new URL(url).pathname);
  assert.equal(paths.includes("/best-personalized-star-map-gift"), false);
  assert.equal(paths.filter((path) => path === "/personalized-star-map").length, 1);
});

test("occasion gift guides have one sitemap entry and distinct citation links", async () => {
  const { OCCASION_GIFT_GUIDES } = await import("../../src/lib/occasionGiftGuides.ts");
  const { buildSitemapEntries } = await import("../../src/lib/buildSitemapEntries.ts");
  const entries = buildSitemapEntries({ baseUrl: origin, blogPosts: [], shopNavEnabled: true });
  const llms = read("public/llms.txt");
  const links = [...llms.matchAll(/^-\s.+:\s+(https:\/\/\S+)$/gm)].map((m) => m[1]);
  const hub = read("src/app/star-map-for/page.tsx");
  assert.match(hub, /OCCASION_GIFT_GUIDES\.map/);
  assert.match(hub, /href=\{href\}/);
  assert.ok(links.includes(origin + "/shop"));
  assert.ok(!links.includes(origin + "/best-personalized-star-map-gift"));
  assert.ok(!links.includes(origin + "/gifts/birthday-star-map"));
  assert.doesNotMatch(llms, /you see exactly what you will get/i);
  for (const { href, label, summary } of OCCASION_GIFT_GUIDES) {
    const url = origin + href;
    assert.equal(entries.filter((entry) => entry.url === url).length, 1);
    assert.equal(links.filter((link) => link === url).length, 1);
    assert.match(read("src/app" + href + "/page.tsx"), /export const metadata = giftMetadata/);
    assert.ok(label.trim() && summary.trim());
  }
});
