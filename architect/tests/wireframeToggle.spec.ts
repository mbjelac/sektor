import { test, setup, expectScreenshot } from "./test-utils";

setup();

test("wireframe off hides wireframe on red sphere", async ({ page }) => {
  await page.locator("#editor textarea").fill("sph c(#e03030)");
  await page.locator("#wireframe-toggle").click();
  await expectScreenshot(page, "wireframe-off-red-sphere");
});

test("sea toggle draws sea instead of land under red sphere", async ({ page }) => {
  await page.locator("#editor textarea").fill("sph c(#e03030)");
  await page.locator("#sea-toggle").click();
  await expectScreenshot(page, "sea-red-sphere");
});

test("sea selection is remembered after reload", async ({ page }) => {
  await page.locator("#editor textarea").fill("sph c(#e03030)");
  await page.locator("#sea-toggle").click();
  await page.reload();
  await page.waitForSelector("canvas");
  await expectScreenshot(page, "sea-red-sphere-after-reload");
});
