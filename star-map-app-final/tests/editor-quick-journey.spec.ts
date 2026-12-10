import { expect, test } from "@playwright/test";
import { mockGeocode, waitForEditor, waitForMapCanvasReady } from "./test-helpers";

const quickEntry = "/editor?mode=quick&source=home-hero-create";

test.describe("quick editor entry", () => {
  test.use({ reducedMotion: "reduce" });
  test.setTimeout(120_000);

  test.beforeEach(async ({ page }) => {
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return url.hostname === "127.0.0.1" || url.hostname === "localhost" ? route.fallback() : route.abort();
    });
    await page.route("**/api/analytics/**", (route) => route.fulfill({ status: 204 }));
    await mockGeocode(page);
  });

  test("390 px: put required fields first and land the free preview in focus", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(quickEntry, { waitUntil: "domcontentloaded" });
    await waitForEditor(page, false);

    const editor = page.locator("#editor");
    const date = editor.locator("#star-date");
    const place = editor.getByRole("combobox");
    const presets = editor.getByRole("heading", { name: "Occasion presets", exact: true });
    const [dateBox, placeBox, presetBox] = await Promise.all([
      date.boundingBox(),
      place.boundingBox(),
      presets.boundingBox(),
    ]);
    expect(dateBox!.y).toBeLessThan(placeBox!.y);
    expect(placeBox!.y).toBeLessThan(844);
    expect(presetBox!.y).toBeGreaterThan(placeBox!.y);
    expect((await editor.getByRole("button", { name: "Try a sample moment" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await date.fill("2024-06-15");
    await place.fill("Paris");
    await page.getByRole("option", { name: /Paris, France/i }).click();
    await editor.getByRole("button", { name: "Generate preview", exact: true }).first().click();

    const preview = page.locator("#mobile-preview");
    await expect(preview.getByRole("heading", { name: "Your star map preview" })).toBeFocused();
    await waitForMapCanvasReady(page);
    const customize = editor.getByRole("button", { name: "Customize more", exact: true });
    expect((await customize.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await customize.click();
    await expect(editor.getByRole("button", { name: "Less options", exact: true }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test("390 px: sample opens a real preview without touching the paid flow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(quickEntry, { waitUntil: "domcontentloaded" });
    await waitForEditor(page, false);
    const editor = page.locator("#editor");
    await editor.getByRole("button", { name: "Browse occasion presets" }).click();
    await expect(editor.getByRole("button", { name: "Hide presets" })).toBeVisible();
    await editor.getByRole("button", { name: "Try a sample moment" }).click();
    await expect(page.locator("#mobile-preview").getByRole("heading", { name: "Your star map preview" })).toBeFocused();
    await waitForMapCanvasReady(page);
    await expect(editor.getByLabel("Free export", { exact: true }).first()).toBeVisible();
  });

  test("1440 px: desktop sample and navigation into customization still work", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(quickEntry, { waitUntil: "domcontentloaded" });
    await waitForEditor(page, true);
    const editor = page.locator("#editor");
    await expect(editor.getByRole("heading", { name: "Start with a date and place" })).toHaveCount(0);
    await editor.getByRole("button", { name: /Try a sample moment/i }).first().click();
    await waitForMapCanvasReady(page);
    await editor.getByRole("button", { name: "Customize more", exact: true }).first().click();
    await expect(editor.getByRole("button", { name: "Less options", exact: true }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  });
});
