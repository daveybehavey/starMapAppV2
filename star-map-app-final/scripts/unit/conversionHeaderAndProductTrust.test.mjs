import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("/shop orders 16x16 ($39) poster card before 18x18 ($49) and clarifies both in header", () => {
  const shop = read("src/app/shop/page.tsx");
  assert.ok(shop.includes("{unframed16Price}"));
  assert.ok(shop.includes("{unframedPrice}"));
  const idx16 = shop.indexOf('key: "unframed_16x16"');
  const idx18 = shop.indexOf('key: "unframed"');
  assert.ok(idx16 > -1 && idx18 > -1 && idx16 < idx18, "16x16 entry poster card must precede 18x18 card");
});

test("product pages and /star-map-poster render qualitative GoogleRatingsTrust block", () => {
  const variantPage = read("src/app/products/star-map/[variant]/[market]/page.tsx");
  const posterPage = read("src/app/star-map-poster/page.tsx");
  for (const [label, src] of [
    ["variant page", variantPage],
    ["poster page", posterPage],
  ]) {
    assert.match(src, /import GoogleRatingsTrust from "@\/components\/GoogleRatingsTrust";/, label);
    assert.match(src, /<GoogleRatingsTrust/, label);
  }
  assert.match(posterPage, /poster_unframed_16x16/);
  assert.match(posterPage, /\{unframed16Price\}/);
});
