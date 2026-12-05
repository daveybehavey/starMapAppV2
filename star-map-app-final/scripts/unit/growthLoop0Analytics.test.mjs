/**
 * Growth Loop 0 analytics contract (Note #43 / Handoff #158):
 * - FUNNEL_STEPS & isFunnelStep accept share_click, referral_visit, checkout_start, purchase.
 * - Privacy-friendly first-party funnel counters & GA4/PostHog hooks are wired across
 *   analytics.ts, ReferralAttributionClient, DownloadClient, and SuccessClient without
 *   modifying payment logic.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { register } from "node:module";
import { fileURLToPath } from "node:url";

register("./tsAliasLoader.mjs", import.meta.url);

const { FUNNEL_STEPS, isFunnelStep } = await import("../../src/lib/funnelSteps.ts");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, "../..");

test("FUNNEL_STEPS includes all Loop 0 growth events", () => {
  const required = ["share_click", "referral_visit", "checkout_start", "purchase"];
  for (const step of required) {
    assert.ok(FUNNEL_STEPS.includes(step), `FUNNEL_STEPS must include ${step}`);
    assert.equal(isFunnelStep(step), true, `isFunnelStep must accept ${step}`);
  }
});

test("Loop 0 events are wired across analytics, referral attribution, download, and success surfaces", () => {
  const analyticsSrc = fs.readFileSync(path.join(appRoot, "src/lib/analytics.ts"), "utf8");
  assert.match(analyticsSrc, /export const GROWTH_LOOP_EVENTS\s*=/);
  assert.match(analyticsSrc, /export function trackGrowthLoopEvent/);
  assert.match(analyticsSrc, /trackGrowthLoopEvent\("checkout_start"/);
  assert.match(analyticsSrc, /trackFunnelStep\("purchase"/);

  const referralSrc = fs.readFileSync(
    path.join(appRoot, "src/components/ReferralAttributionClient.tsx"),
    "utf8",
  );
  assert.match(referralSrc, /trackGrowthLoopEvent\("referral_visit"/);

  const downloadSrc = fs.readFileSync(
    path.join(appRoot, "src/app/download/DownloadClient.tsx"),
    "utf8",
  );
  assert.match(downloadSrc, /trackGrowthLoopEvent\("share_click"/);

  const successSrc = fs.readFileSync(
    path.join(appRoot, "src/app/success/SuccessClient.tsx"),
    "utf8",
  );
  assert.match(successSrc, /trackGrowthLoopEvent\("share_click"/);
});
