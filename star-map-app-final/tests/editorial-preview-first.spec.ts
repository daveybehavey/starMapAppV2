import { expect, test } from "@playwright/test";

const occasions = [
  ["anniversary", "Personalized Anniversary Star Map Gift", "The date you still tell people about"],
  ["birthday", "Birthday Star Map Gift Generator", "A birthday worth keeping"],
  ["new-baby", "New Baby Star Map Gift", "Their very first sky"],
] as const;

for (const width of [390, 1440]) {
  test.describe(`preview-first editorial at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    for (const [occasion, heading, hook] of occasions) {
      test(`${occasion} leads to a neutral preview without removing the framed route`, async ({ page }) => {
        const response = await page.goto(`/${occasion}`);
        expect(response?.status()).toBe(200);
        const hero = page.getByRole("main").locator("header").first();
        await expect(hero.getByRole("heading", { level: 1 })).toHaveText(heading);
        await expect(hero.getByText(hook, { exact: true })).toBeVisible();
        await expect(hero.getByText("No account or payment to see your map.", { exact: true })).toBeVisible();
        const preview = hero.getByRole("link", { name: "Start free preview", exact: true });
        const formatted = hero.getByRole("link", { name: "Preview framed + HD gift", exact: true });
        await expect(preview).toHaveAttribute("href", `/editor?mode=quick&source=${occasion}-hero-preview`);
        const printUrl = new URL((await formatted.getAttribute("href")) ?? "", page.url());
        expect(printUrl.pathname).toBe("/editor");
        expect(printUrl.searchParams.get("print_variant")).toBe("poster_framed");
        expect(printUrl.searchParams.get("include_digital_addon")).toBe("1");
        const [neutralBox, printBox] = await Promise.all([preview.boundingBox(), formatted.boundingBox()]);
        expect(neutralBox?.height ?? 0).toBeGreaterThanOrEqual(44);
        expect(neutralBox?.y ?? Number.MAX_VALUE).toBeLessThan(printBox?.y ?? 0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await preview.click();
        await expect(page).toHaveURL(new URL("/editor?mode=quick&source=" + occasion + "-hero-preview", page.url()).href);
        await expect(page.getByRole("main")).toBeVisible();
      });
    }

    test("homepage story links directly to the existing preview form", async ({ page }) => {
      await page.goto("/");
      const next = page.getByRole("link", { name: "Preview your sky free", exact: true });
      await expect(next).toHaveAttribute("href", "#preview");
      await expect(page.locator("#preview")).toHaveCount(1);
      await next.click();
      await expect(page).toHaveURL(/#preview$/);
      await expect(page.locator("#hero-date")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  });
}
