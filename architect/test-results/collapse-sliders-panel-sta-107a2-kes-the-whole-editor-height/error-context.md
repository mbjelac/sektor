# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: collapse.spec.ts >> sliders panel starts collapsed and the textarea takes the whole editor height
- Location: tests/collapse.spec.ts:5:5

# Error details

```
Error: A snapshot doesn't exist at /Users/mbjelac/Documents/projects/sektor/architect/tests/snapshots/editor-collapsed.png, writing actual.
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - generic [ref=e4]:
      - button "+" [ref=e5] [cursor=pointer]
      - button "Paste" [ref=e6] [cursor=pointer]
      - button "▾" [ref=e7] [cursor=pointer]
    - textbox [ref=e8]: sph t(30,0,0) c(#e03030) pri5 t(-30,0,0) c(#3030e0)
  - generic [ref=e9]:
    - generic "Toggle floor" [ref=e10] [cursor=pointer]:
      - img [ref=e11]
    - generic "Toggle wireframe" [ref=e17] [cursor=pointer]:
      - img [ref=e18]
    - generic "Toggle land/sea" [ref=e24] [cursor=pointer]:
      - img [ref=e25]
  - main
```

# Test source

```ts
  1  | import { test, expect, setup } from "./test-utils";
  2  | 
  3  | setup();
  4  | 
  5  | test("sliders panel starts collapsed and the textarea takes the whole editor height", async ({ page }) => {
  6  |   await page.locator("#editor textarea").fill("sph t(30,0,0) c(#e03030)\npri5 t(-30,0,0) c(#3030e0)");
  7  |   await page.locator("#editor textarea").blur();
  8  |   await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 2000 });
  9  |   await page.waitForTimeout(50);
> 10 |   await expect(page).toHaveScreenshot("editor-collapsed.png", {
     |   ^ Error: A snapshot doesn't exist at /Users/mbjelac/Documents/projects/sektor/architect/tests/snapshots/editor-collapsed.png, writing actual.
  11 |     maxDiffPixelRatio: 0.01,
  12 |   });
  13 | });
  14 | 
```