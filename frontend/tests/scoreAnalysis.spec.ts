import { test, expect, Page } from "@playwright/test";
import { makeSektorsByHand, storeSektorWithBuildings } from "./test-utils";

const CURRENT_PLAYER = "Tester";
const OTHER_PLAYER = "Ana";

test.beforeEach(async ({ page }) => {
  await makeSektorsByHand(page);
  // Stored from the login page, so that the storage is not put back on every later navigation.
  await page.goto("/login.html");
  await page.evaluate(currentPlayer => localStorage.setItem("username", currentPlayer), CURRENT_PLAYER);
});

// Alpha is the player's mine, Beta somebody else's processor and Gamma a house nobody owns.
async function storePlanet(page: Page) {
  await page.evaluate(([currentPlayer, otherPlayer]) => {
    localStorage.setItem("sektors", JSON.stringify([
      { id: "Alpha", name: "Alpha", owner: currentPlayer },
      { id: "Beta", name: "Beta", owner: otherPlayer },
      { id: "Gamma", name: null, owner: null },
    ]));
  }, [CURRENT_PLAYER, OTHER_PLAYER]);
  await storeSektorWithBuildings(page, "Alpha", ["TestMine"], 6);
  await storeSektorWithBuildings(page, "Beta", ["TestProcessor"]);
  await storeSektorWithBuildings(page, "Gamma", ["TestHouse"]);
}

function getDirectionTexts(page: Page) {
  return page.locator(".score-analysis-direction-text").allTextContents();
}

function isPanelShown(page: Page) {
  return page.locator("#score-analysis-panel").isVisible();
}

test("shows the score analysis on clicking the score, icon or value, and hides it on clicking anywhere else", async ({ page }) => {
  await storePlanet(page);
  await page.goto("/?test=true");

  const shownAfterClicking: Record<string, boolean> = {};
  for (const clickTarget of ["#player-score .icon", ".player-score-value"]) {
    await page.locator(clickTarget).click();
    shownAfterClicking[clickTarget] = await isPanelShown(page);
    await page.locator(".score-analysis-standing").click();
    shownAfterClicking[`${clickTarget} clicked inside`] = await isPanelShown(page);
    await page.mouse.click(5, 400);
    shownAfterClicking[`${clickTarget} clicked outside`] = await isPanelShown(page);
  }

  expect(shownAfterClicking).toEqual({
    "#player-score .icon": true,
    "#player-score .icon clicked inside": true,
    "#player-score .icon clicked outside": false,
    ".player-score-value": true,
    ".player-score-value clicked inside": true,
    ".player-score-value clicked outside": false,
  });
});

// The level is clicked on the list of sektors as well, with no toolbar to take the buildings' pictures
// from, so the level panel draws them itself. On level 3, TestTower, TestPress and TestFoundry are
// unlocked.
test("opens the level panel with the pictures of the buildings unlocked when the level is clicked on the list", async ({ page }) => {
  await storePlanet(page);
  await page.evaluate(currentPlayer => localStorage.setItem("reachedLevels", JSON.stringify({ [currentPlayer]: 3 })), CURRENT_PLAYER);
  await page.goto("/?test=true");

  await page.locator("#player-level").click();
  await page.locator('#level-panel .level-panel-list[data-thumbnails-drawn="true"]').waitFor({ timeout: 5000 });

  await expect(page.locator("#level-panel")).toHaveScreenshot("level-panel-on-list.png", { maxDiffPixelRatio: 0 });
});

test("hides the score analysis on clicking the score again", async ({ page }) => {
  await storePlanet(page);
  await page.goto("/?test=true");

  await page.locator("#player-score").click();
  await page.locator("#player-score").click();

  expect(await isPanelShown(page)).toEqual(false);
});

test("shows the score, the level, the points needed for the next level and the directions to take", async ({ page }) => {
  await storePlanet(page);
  await page.goto("/?test=true");

  await page.locator("#player-score").click();

  await expect(page.locator("#score-analysis-panel")).toHaveScreenshot("score-analysis.png", { maxDiffPixelRatio: 0 });
});

// The page around the panel stays in sight as it is, neither blurred nor laid over.
test("shows the score analysis in the top right corner, over the page left as it is", async ({ page }) => {
  await storePlanet(page);
  await page.goto("/?test=true");

  await page.locator("#player-score").click();

  await expect(page).toHaveScreenshot("score-analysis-on-page.png", { maxDiffPixelRatio: 0 });
});

test("highlights the resource of a direction pointed at", async ({ page }) => {
  await storePlanet(page);
  await page.goto("/?test=true");

  await page.locator("#player-score").click();
  await page.locator(".score-analysis-resource", { hasText: "Water" }).hover();

  await expect(page.locator("#score-analysis-panel")).toHaveScreenshot("score-analysis-resource-hovered.png", { maxDiffPixelRatio: 0 });
});

// The house on the player's Alpha brings in Water, so pointing at Water in a direction marks it on
// Alpha's map.
test("marks the buildings moving the resource of a direction pointed at on the map", async ({ page }) => {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer }]));
  }, CURRENT_PLAYER);
  await storeSektorWithBuildings(page, "Alpha", ["TestHouse"]);
  await page.goto("/sektor.html?id=Alpha");

  await page.locator("#player-score").click();
  await page.locator(".score-analysis-resource", { hasText: "Water" }).hover();
  await page.waitForTimeout(200);

  await expect(page).toHaveScreenshot("score-analysis-resource-hovered-on-map.png", { maxDiffPixelRatio: 0 });
});

// Gamma's house needs Water & Food nobody sends out, so every unit more the player sends out covers
// it: a point each. The player's mine brings in Energy from off the planet, and one unit less of it
// saves less than that.
test("ranks the directions by the points they bring, most first", async ({ page }) => {
  await storePlanet(page);
  await page.goto("/?test=true");

  await page.locator("#player-score").click();

  expect(await getDirectionTexts(page)).toEqual([
    "Increase export of 💧Water",
    "Increase export of 🥕Food",
    "Decrease import of ⚡Energy",
  ]);
});

// The habitat on the player's Alpha houses people, but makes no Hapiness without the Care it needs.
async function storeUnhappyHabitat(page: Page) {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer }]));
  }, CURRENT_PLAYER);
  await storeSektorWithBuildings(page, "Alpha", ["TestHabitat"]);
}

test("directs a player whose people are unhappy to increase Hapiness", async ({ page }) => {
  await storeUnhappyHabitat(page);
  await page.goto("/?test=true");

  await page.locator("#player-score").click();

  expect(await getDirectionTexts(page)).toEqual(["Increase 😊Hapiness"]);
});

test("highlights Hapiness of a direction pointed at", async ({ page }) => {
  await storeUnhappyHabitat(page);
  await page.goto("/?test=true");

  await page.locator("#player-score").click();
  await page.locator(".score-analysis-resource", { hasText: "Hapiness" }).hover();

  await expect(page.locator("#score-analysis-panel")).toHaveScreenshot("score-analysis-hapiness-hovered.png", { maxDiffPixelRatio: 0 });
});

test("directs a player without sektors to claim one", async ({ page }) => {
  await page.goto("/?test=true");

  await page.locator("#player-score").click();

  expect(await getDirectionTexts(page)).toEqual(["Claim a sektor."]);
});

test("tells a player with sektors whom no change would bring points that there are no directions to take", async ({ page }) => {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer }]));
  }, CURRENT_PLAYER);
  await page.goto("/?test=true");

  await page.locator("#player-score").click();

  await expect(page.locator(".score-analysis-no-directions")).toHaveText("No directions to take!");
});

// The player's Alpha brings in Energy, Food & Water and sends out Ore & Work, and its people are
// unhappy, which is more directions to take than the map tells of.
async function storeSektorWithManyDirections(page: Page) {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer }]));
  }, CURRENT_PLAYER);
  await storeSektorWithBuildings(page, "Alpha", ["TestMine", "TestHouse", "TestHabitat"], 6);
}

// Only the 3 best of all the directions in the score analysis are told on the map, the best on top.
test("tells the 3 directions bringing the most points as messages on the map", async ({ page }) => {
  await storeSektorWithManyDirections(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator("#player-score").click();

  expect({
    directions: await getDirectionTexts(page),
    messages: await page.locator('[id^="direction-message-"]').allTextContents(),
  }).toEqual({
    directions: [
      "Increase 😊Hapiness",
      "Decrease import of ⚡Energy",
      "Decrease export of 🛠️Work",
      "Decrease import of 🥕Food",
      "Decrease import of 💧Water",
    ],
    messages: [
      "ℹ️ Increase Hapiness 😊",
      "ℹ️ Decrease import of Energy ⚡",
      "ℹ️ Decrease export of Work 🛠️",
    ],
  });
});

// The house on the player's Alpha brings in Water, so pointing at Water in a direction message marks
// it on Alpha's map.
test("marks the buildings moving the resource of a direction message pointed at on the map", async ({ page }) => {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer }]));
  }, CURRENT_PLAYER);
  await storeSektorWithBuildings(page, "Alpha", ["TestHouse"]);
  await page.goto("/sektor.html?id=Alpha");

  await page.locator('[id^="direction-message-"] .message-resource', { hasText: "Water" }).hover();
  await page.waitForTimeout(200);

  await expect(page).toHaveScreenshot("direction-message-resource-hovered-on-map.png", { maxDiffPixelRatio: 0 });
});
