import { test, expect, setup } from "./test-utils";

setup();

test("sliders panel starts collapsed and the textarea takes the whole editor height", async ({ page }) => {
  await page.locator("#editor textarea").fill("sph t(30,0,0) c(#e03030)\npri5 t(-30,0,0) c(#3030e0)");
  await page.locator("#editor textarea").blur();
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 2000 });
  await page.waitForTimeout(50);
  await expect(page).toHaveScreenshot("editor-collapsed.png", {
    maxDiffPixelRatio: 0.01,
  });
});
