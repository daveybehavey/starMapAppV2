/**
 * Growth Loop 3 share card contract (Note #43 / Handoff #159):
 * - buildLoveShareUrl appends Loop 3 UTM tags while preserving personal ?ref= links.
 * - Both /success (SuccessClient) and /download (DownloadClient) render LoveShareCard.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { register } from "node:module";
import { fileURLToPath } from "node:url";

register("./tsAliasLoader.mjs", import.meta.url);

const { buildLoveShareUrl, LOVE_SHARE_CTA_LABEL } = await import("../../src/lib/loveShare.ts");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, "../..");

test("buildLoveShareUrl preserves personal referral links and adds Loop 3 UTM params", () => {
  const withRef = buildLoveShareUrl({
    origin: "https://starmapco.com",
    referralUrl: "https://starmapco.com/?ref=STAR-ABC123",
    surface: "success",
  });
  const parsed = new URL(withRef);
  assert.equal(parsed.searchParams.get("ref"), "STAR-ABC123");
  assert.equal(parsed.searchParams.get("utm_source"), "delivery_share_card");
  assert.equal(parsed.searchParams.get("utm_medium"), "referral");
  assert.equal(parsed.searchParams.get("utm_campaign"), "make_one_for_someone_you_love");
  assert.equal(parsed.searchParams.get("utm_content"), "success");

  const withoutRef = buildLoveShareUrl({
    origin: "https://starmapco.com",
    referralUrl: null,
    surface: "download",
  });
  const fallback = new URL(withoutRef);
  assert.equal(fallback.pathname, "/editor");
  assert.equal(fallback.searchParams.get("utm_campaign"), "make_one_for_someone_you_love");
  assert.equal(fallback.searchParams.get("utm_content"), "download");
  assert.equal(LOVE_SHARE_CTA_LABEL, "Make one for someone you love");
});

test("SuccessClient and DownloadClient mount LoveShareCard", () => {
  const successSrc = fs.readFileSync(
    path.join(appRoot, "src/app/success/SuccessClient.tsx"),
    "utf8",
  );
  const downloadSrc = fs.readFileSync(
    path.join(appRoot, "src/app/download/DownloadClient.tsx"),
    "utf8",
  );
  assert.match(successSrc, /<LoveShareCard/);
  assert.match(downloadSrc, /<LoveShareCard/);
});
