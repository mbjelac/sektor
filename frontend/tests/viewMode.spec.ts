import { Page } from "@playwright/test";
import { test, expect, expectScreenshot, expectMapScreenshot, makeSektorsByHand } from "./test-utils";

const OTHER_PLAYER = "Ana";
const CURRENT_PLAYER = "Tester";

test.beforeEach(async ({ page }) => {
  // Leaving a finished sektor lands on the sektor list, which is kept from filling by itself.
  await makeSektorsByHand(page);
  // The login page is the one page open to a player who is not logged in yet, so it is where the
  // player of the test is logged in, before going on to the sektor being tested.
  await page.goto("/login.html");
  await page.evaluate(currentPlayer => localStorage.setItem("username", currentPlayer), CURRENT_PLAYER);
});

test("shows a sektor in view mode with the building toolbar", async ({ page }) => {
  await page.goto("/sektor.html?test=true&mode=view");

  await expectScreenshot(page, "view-mode", "body");
});

test("shows what a building of a viewed sektor does when it is selected in the toolbar", async ({ page }) => {
  await page.goto("/sektor.html?test=true&mode=view");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.locator('.building-item[data-building-name="TestHouse"]').click();

  await expect(page.locator("#toolbar-function-panel")).toBeVisible();
});

test("does not select the destruction tool in a viewed sektor", async ({ page }) => {
  await page.goto("/sektor.html?test=true&mode=view");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const destructionTool = page.locator('.building-item[data-building-name="Destroy"]');

  await destructionTool.click();

  await expect(destructionTool).not.toHaveClass(/selected/);
});

test("tells the player a viewed sektor is not theirs to build on", async ({ page }) => {
  await page.goto("/sektor.html?test=true&mode=view");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();

  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  await canvas.click({ position: { x: canvasBox!.width / 2, y: canvasBox!.height / 2 } });

  await expect(page.locator(".notification")).toHaveText("noOwnership");
});

test("builds nothing when the player clicks the map of a viewed sektor", async ({ page }) => {
  await page.goto("/sektor.html?test=true&mode=view");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();

  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  await canvas.click({ position: { x: canvasBox!.width / 2, y: canvasBox!.height / 2 } });
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "view-mode-nothing-built");
});

test("names the sektor it is showing", async ({ page }) => {
  await storeSektor(page, "Beta", OTHER_PLAYER);
  await nameStoredSektor(page, "Beta", "Sunset Flats");

  await page.goto("/sektor.html?id=Beta");

  await expect(page.locator("#sektor-name")).toHaveText("Sunset Flats");
});

// A sektor is made with a name nobody chose, so the player building on it may put one of their own
// in its place.
test("offers the player a pencil for renaming their own sektor", async ({ page }) => {
  await openOwnSektor(page, "Sunset Flats");

  await expect(page.locator("#sektor-header")).toHaveScreenshot("map-rename-pencil.png", { maxDiffPixelRatio: 0 });
});

// Somebody else's sektor is only being looked at, and what it is called is not the looker's to say.
test("offers no pencil on a sektor the player does not build on", async ({ page }) => {
  await storeSektor(page, "Beta", OTHER_PLAYER);
  await nameStoredSektor(page, "Beta", "Sunset Flats");

  await page.goto("/sektor.html?id=Beta");

  await expect(page.locator("#rename-button")).toHaveCount(0);
});

test("asks for the new name under the one the sektor carries", async ({ page }) => {
  await openOwnSektor(page, "Sunset Flats");

  await page.locator("#rename-button").click();

  await expect(page.locator("#rename-dialog")).toHaveScreenshot("rename-dialog.png", { maxDiffPixelRatio: 0 });
});

test("renames the sektor, and shows it under its new name", async ({ page }) => {
  await openOwnSektor(page, "Sunset Flats");

  await page.locator("#rename-button").click();
  await page.locator("#sektor-name-input").fill("Marko's Place");
  await page.locator("#rename-ok-button").click();

  const storedName = await page.evaluate(() => JSON.parse(localStorage.getItem("sektors")!)[0].name);
  expect({ storedName, shownName: await page.locator("#sektor-name").textContent() })
    .toEqual({ storedName: "Marko's Place", shownName: "Marko's Place" });
});

test("leaves the sektor under its old name when renaming is cancelled", async ({ page }) => {
  await openOwnSektor(page, "Sunset Flats");

  await page.locator("#rename-button").click();
  await page.locator("#sektor-name-input").fill("Marko's Place");
  await page.locator("#rename-cancel-button").click();

  const storedName = await page.evaluate(() => JSON.parse(localStorage.getItem("sektors")!)[0].name);
  expect({ storedName, shownName: await page.locator("#sektor-name").textContent() })
    .toEqual({ storedName: "Sunset Flats", shownName: "Sunset Flats" });
});

// Two sektors cannot go by the same name, though the one being renamed may keep its own.
test("refuses a name another sektor already carries", async ({ page }) => {
  await openOwnSektor(page, "Sunset Flats");
  await addSektorToStoredList(page, "Beta", "Rocky Bottom");
  await page.reload();

  await page.locator("#rename-button").click();
  await page.locator("#sektor-name-input").fill("Rocky Bottom");

  await expect(page.locator("#rename-ok-button")).toBeDisabled();
});

// Another sektor of the list, which is there to have a name of its own and nothing else.
async function addSektorToStoredList(page: Page, sektorId: string, sektorName: string) {
  await page.evaluate(([sektorId, sektorName]) => {
    const sektors = JSON.parse(localStorage.getItem("sektors")!);
    localStorage.setItem("sektors", JSON.stringify([...sektors, { id: sektorId, name: sektorName, owner: null }]));
  }, [sektorId, sektorName]);
}

// The sektor of the player, opened for building on, which is where a sektor may be renamed.
async function openOwnSektor(page: Page, sektorName: string) {
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await nameStoredSektor(page, "Alpha", sektorName);
  await page.goto("/sektor.html?id=Alpha");
  await page.locator("#sektor-name").waitFor();
}

// A sektor goes by whatever name the player gave it, which the panels under that name have nothing
// to do with: they are as wide as the building thumbnails they hold, short name or long.
test("keeps the panels under the sektor name as wide as what they hold, however long the name is", async ({ page }) => {
  await openOwnSektor(page, "The Sektor With The Longest Name Of Them All");

  const panelWidths = await page.evaluate(() => ({
    construction: document.getElementById("construction-panel")!.getBoundingClientRect().width,
    geography: document.getElementById("property-toggler")!.getBoundingClientRect().width,
  }));

  expect(panelWidths).toEqual({ construction: 166, geography: 166 });
});

test("names a sektor without a name of its own No name", async ({ page }) => {
  await storeSektor(page, "Beta", OTHER_PLAYER);
  await nameStoredSektor(page, "Beta", "");

  await page.goto("/sektor.html?id=Beta");

  await expect(page.locator("#sektor-name")).toHaveText("No name");
});

test("goes back to the sektor list from the map", async ({ page }) => {
  await storeSektor(page, "Beta", OTHER_PLAYER);
  await page.goto("/sektor.html?id=Beta");

  await page.locator("#leave-button").click();

  await expect(page).toHaveURL(/\/$/);
});

test("tells what the button in front of the sektor name does", async ({ page }) => {
  await storeSektor(page, "Beta", OTHER_PLAYER);

  await page.goto("/sektor.html?id=Beta");

  await expect(page.locator("#leave-button")).toHaveAttribute("data-title", "Back to list");
});

test("names the player a sektor is owned by", async ({ page }) => {
  await storeSektor(page, "Beta", OTHER_PLAYER);

  await page.goto("/sektor.html?id=Beta");

  await expect(page.locator("#sektor-header")).toHaveScreenshot("map-owned-by-other-player.png", { maxDiffPixelRatio: 0 });
});

test("opens a sektor claimed by the current player for building", async ({ page }) => {
  await storeSektor(page, "Alpha", CURRENT_PLAYER);

  await page.goto("/sektor.html?id=Alpha");

  await expect(page.locator("#construction-panel")).toBeVisible();
});

test("shows no building toolbar on a sektor claimed by another player", async ({ page }) => {
  await storeSektor(page, "Beta", OTHER_PLAYER);

  await page.goto("/sektor.html?id=Beta");

  await expect(page.locator("#construction-panel")).toBeHidden();
});

test("names no owner on a sektor of the current player", async ({ page }) => {
  await storeSektor(page, "Alpha", CURRENT_PLAYER);

  await page.goto("/sektor.html?id=Alpha");

  await expect(page.locator("#sektor-owner")).toHaveCount(0);
});

test("shows no building toolbar on a sektor claimed by nobody", async ({ page }) => {
  await storeSektor(page, "Gamma", null);

  await page.goto("/sektor.html?id=Gamma");

  await expect(page.locator("#construction-panel")).toBeHidden();
});

// A mandate of the current player not completed yet, which is told of on any sektor's map whose
// messages are shown at all.
async function storeMandateOfCurrentPlayer(page: import("@playwright/test").Page) {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: currentPlayer, completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 50 }] },
  ])), CURRENT_PLAYER);
}

// Whether the messages are shown on the map of a sektor owned by whoever is given, with a message
// there to be shown.
async function areMessagesShownOnSektorOf(page: import("@playwright/test").Page, owner: string | null) {
  await storeMandateOfCurrentPlayer(page);
  await storeSektor(page, "Alpha", owner);
  await page.goto("/sektor.html?id=Alpha");
  await page.locator("#mandate-message-1").waitFor({ state: "attached" });
  return page.locator("#messages").isVisible();
}

// What the messages advise is for whoever builds on the sektor, so nobody else is shown them.
test("shows the messages on a sektor of the current player", async ({ page }) => {
  expect(await areMessagesShownOnSektorOf(page, CURRENT_PLAYER)).toEqual(true);
});

test("shows no messages on a sektor claimed by another player", async ({ page }) => {
  expect(await areMessagesShownOnSektorOf(page, OTHER_PLAYER)).toEqual(false);
});

test("shows no messages on a sektor claimed by nobody", async ({ page }) => {
  expect(await areMessagesShownOnSektorOf(page, null)).toEqual(false);
});

// A sektor claimed from the map is the player's to build on from then on, so its messages appear.
test("shows the messages once the sektor is claimed from the map", async ({ page }) => {
  await storeMandateOfCurrentPlayer(page);

  await claimFromMap(page, "Gamma");

  await expect(page.locator("#messages")).toBeVisible();
});

test("offers an unclaimed sektor for claiming", async ({ page }) => {
  await storeSektor(page, "Gamma", null);

  await page.goto("/sektor.html?id=Gamma");

  await expect(page.locator("#sektor-header")).toHaveScreenshot("map-unclaimed.png", { maxDiffPixelRatio: 0 });
});

// A sektor already has a name when it is offered, so claiming it asks for nothing but a yes.
test("asks the player to confirm claiming a sektor from the map", async ({ page }) => {
  await storeSektor(page, "Gamma", null);
  await nameStoredSektor(page, "Gamma", "Sunset Flats");
  await page.goto("/sektor.html?id=Gamma");

  await page.locator("#map-claim-button").click();

  await expect(page.locator("#claim-dialog")).toHaveScreenshot("claim-dialog-from-map.png", { maxDiffPixelRatio: 0 });
});

test("makes the player the owner of a sektor claimed from the map", async ({ page }) => {
  await claimFromMap(page, "Gamma");

  const sektors = await page.evaluate(() => JSON.parse(localStorage.getItem("sektors")!));
  expect(sektors).toEqual([{ id: "Gamma", name: "Sunset Flats", owner: CURRENT_PLAYER }]);
});

test("leaves the sektor unclaimed when claiming from the map is cancelled", async ({ page }) => {
  await storeSektor(page, "Gamma", null);
  await nameStoredSektor(page, "Gamma", "Sunset Flats");
  await page.goto("/sektor.html?id=Gamma");
  await page.locator("#map-claim-button").click();

  await page.locator("#claim-no-button").click();

  const sektors = await page.evaluate(() => JSON.parse(localStorage.getItem("sektors")!));
  expect(sektors).toEqual([{ id: "Gamma", name: "Sunset Flats", owner: null }]);
});

// The player owns Alpha & Delta already and is on level 1, which allows them no sektor more.
test("offers no Claim button on a sektor nobody holds while the player owns as many sektors as they are allowed", async ({ page }) => {
  await storeSektorsOwnedByPlayerAndNobody(page, 1, ["Alpha", "Delta"]);

  await page.goto("/sektor.html?id=Gamma");

  await expect(page.locator("#map-claim-button")).toHaveCount(0);
});

// The player owns Alpha already and is on level 2, which allows them more.
test("offers the Claim button on a sektor nobody holds once the player's level allows one more", async ({ page }) => {
  await storeSektorsOwnedByPlayerAndNobody(page, 2);

  await page.goto("/sektor.html?id=Gamma");

  await expect(page.locator("#map-claim-button")).toHaveCount(1);
});

// Ring 21, place 64 is forest, which biomes.json opens on level 5; the player is on level 2, owning
// nothing, so only the biome type keeps them from claiming it.
test("offers no Claim button on a sektor nobody holds of a biome type the player's level does not open", async ({ page }) => {
  await storeSektor(page, "Gamma", null);
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Gamma", name: null, owner: null, location: { ring: 21, index: 64 } }]));
    localStorage.setItem("reachedLevels", JSON.stringify({ [currentPlayer]: 2 }));
  }, CURRENT_PLAYER);

  await page.goto("/sektor.html?id=Gamma");

  await expect(page.locator("#map-claim-button")).toHaveCount(0);
});

async function storeSektorsOwnedByPlayerAndNobody(page: Page, level: number, ownedSektorIds: string[] = ["Alpha"]) {
  await storeSektor(page, "Gamma", null);
  await page.evaluate(([currentPlayer, level, ownedSektorIds]) => {
    const sektors = JSON.parse(localStorage.getItem("sektors")!);
    const ownedSektors = ownedSektorIds.map(sektorId => ({ id: sektorId, name: sektorId, owner: currentPlayer }));
    localStorage.setItem("sektors", JSON.stringify([...ownedSektors, ...sektors]));
    localStorage.setItem("reachedLevels", JSON.stringify({ [currentPlayer]: level }));
  }, [CURRENT_PLAYER, level, ownedSektorIds] as [string, number, string[]]);
}

test("offers the whole toolbar for building once the sektor is claimed", async ({ page }) => {
  await claimFromMap(page, "Gamma");

  const toolbar = await page.evaluate(() => ({
    destructionTools: document.querySelectorAll('.building-item[data-building-name="Destroy"]').length,
    toolsWhichCannotBeSelected: document.querySelectorAll(".building-item.not-selectable").length,
  }));

  expect(toolbar).toEqual({ destructionTools: 1, toolsWhichCannotBeSelected: 0 });
});

test("shows the building toolbar once the sektor is claimed", async ({ page }) => {
  await claimFromMap(page, "Gamma");

  await expect(page.locator("#construction-panel")).toBeVisible();
});

test("shows the claimed sektor under the name it carries, with nothing left to claim", async ({ page }) => {
  await claimFromMap(page, "Gamma");

  await expect(page.locator("#sektor-header")).toHaveScreenshot("map-claimed.png", { maxDiffPixelRatio: 0 });
});

test("offers the player's own sektor for abandoning beside its name", async ({ page }) => {
  await storeSektor(page, "Alpha", CURRENT_PLAYER);

  await page.goto("/sektor.html?id=Alpha");

  await expect(page.locator("#sektor-header")).toHaveScreenshot("map-abandon.png", { maxDiffPixelRatio: 0 });
});

test("offers no abandoning on a sektor of another player", async ({ page }) => {
  await storeSektor(page, "Beta", OTHER_PLAYER);

  await page.goto("/sektor.html?id=Beta");

  await expect(page.locator("#map-abandon-button")).toHaveCount(0);
});

// Abandoning a sektor gives up everything built on it, so the player is asked to confirm it.
test("asks the player to confirm abandoning a sektor from the map", async ({ page }) => {
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");

  await page.locator("#map-abandon-button").click();

  await expect(page.locator("#abandon-dialog")).toHaveScreenshot("abandon-dialog-from-map.png", { maxDiffPixelRatio: 0 });
});

test("keeps the sektor when abandoning it from the map is not confirmed", async ({ page }) => {
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");
  await page.locator("#map-abandon-button").click();

  await page.locator("#abandon-no-button").click();

  const sektors = await page.evaluate(() => JSON.parse(localStorage.getItem("sektors")!));
  expect({ sektors, path: new URL(page.url()).pathname }).toEqual({
    sektors: [{ id: "Alpha", name: "Alpha", owner: CURRENT_PLAYER }],
    path: "/sektor.html",
  });
});

// A sektor given up keeps its name, and the player is taken back to the list.
test("leaves a sektor abandoned from the map without an owner and goes back to the list", async ({ page }) => {
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");
  await page.locator("#map-abandon-button").click();

  await page.locator("#abandon-yes-button").click();
  await page.waitForURL(/\/$/);

  const sektors = await page.evaluate(() => JSON.parse(localStorage.getItem("sektors")!));
  expect(sektors).toEqual([{ id: "Alpha", name: "Alpha", owner: null }]);
});

async function claimFromMap(page: import("@playwright/test").Page, sektorId: string) {
  await storeSektor(page, sektorId, null);
  await nameStoredSektor(page, sektorId, "Sunset Flats");
  await page.goto(`/sektor.html?id=${sektorId}`);
  await page.locator("#map-claim-button").click();
  await page.locator("#claim-yes-button").click();
  await page.locator("#claim-dialog").waitFor({ state: "detached" });
}

test("draws the buildings of a sektor shown in view mode", async ({ page }) => {
  await storeSektor(page, "Beta", OTHER_PLAYER, [
    { type: "TestHabitat", location: { x: 4, y: 4 } },
    { type: "TestOrchard", location: { x: 5, y: 5 } },
  ]);

  await page.goto("/sektor.html?id=Beta");

  await expectMapScreenshot(page, "view-mode-buildings");
});

test("shows a building of a sektor in view mode without the controls which would change it", async ({ page }) => {
  // TestKiln's functions draw on its pool, so its panel is the one which would carry the controls
  // setting how many times over each is done.
  await storeSektor(page, "Beta", OTHER_PLAYER, [{ type: "TestKiln", location: { x: 5, y: 5 } }]);
  await page.goto("/sektor.html?id=Beta");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);

  await expectScreenshot(page, "view-mode-building-panel", "#building-panel");
});

async function storeSektor(page: import("@playwright/test").Page, sektorId: string, owner: string | null, buildings: object[] = []) {
  await page.evaluate(([sektorId, owner, buildings]) => {
    const emptyGrid = Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => 0));
    localStorage.setItem(`sektor_${sektorId}`, JSON.stringify({
      locationProperties: { soil: emptyGrid, groundwater: emptyGrid, ore: emptyGrid, insolation: emptyGrid, wind: emptyGrid },
      buildings,
    }));
    localStorage.setItem("sektors", JSON.stringify([{ id: sektorId, name: owner ? sektorId : null, owner }]));
  }, [sektorId, owner, buildings] as [string, string | null, object[]]);
}

// The name a player gave the sektor before the test begins, which it carries beside its id.
async function nameStoredSektor(page: import("@playwright/test").Page, sektorId: string, givenName: string) {
  await page.evaluate(([sektorId, givenName]) => {
    const sektors = JSON.parse(localStorage.getItem("sektors")!);
    localStorage.setItem("sektors", JSON.stringify(sektors.map((sektor: { id: string }) =>
      sektor.id === sektorId ? { ...sektor, name: givenName } : sektor
    )));
  }, [sektorId, givenName]);
}

// The mandates of the player, and one free to claim, for the list of mandates to show over the map.
async function storeMandatesForMap(page: import("@playwright/test").Page) {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: currentPlayer, completed: false, criteria: [{ type: "minimumExport", resourceName: "Water", amount: 50 }] },
    { number: 2, owner: null, completed: false, criteria: [{ type: "minimumExport", resourceName: "Energy", amount: 12 }] },
  ])), CURRENT_PLAYER);
}

// The list of mandates opens right under its icon, the icon standing over the panel's top right corner.
test("opens the list of mandates under its icon when the icon is clicked", async ({ page }) => {
  await storeMandatesForMap(page);
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");

  await page.locator("#mandate-button").click();

  const placing = await page.evaluate(() => {
    const iconBox = document.querySelector("#mandate-button .icon")!.getBoundingClientRect();
    const panelBox = document.getElementById("mandate-panel")!.getBoundingClientRect();
    return { panelIsUnderIcon: panelBox.top > iconBox.bottom, rightEdgesMeet: panelBox.right === iconBox.right };
  });
  expect(placing).toEqual({ panelIsUnderIcon: true, rightEdgesMeet: true });
});

// The list over the map puts every mandate on the colour of its category, as the list beside the
// sektors does, made see-through as a mandate message is.
test("puts every mandate of the list over the map on the colour of its category", async ({ page }) => {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: currentPlayer, completed: false, criteria: [{ type: "minimumExport", resourceName: "Water", amount: 50 }] },
    { number: 2, owner: currentPlayer, completed: false, criteria: [{ type: "maximumPollution", amount: 60 }] },
    { number: 3, owner: currentPlayer, completed: false, criteria: [{ type: "minimumHapiness", amount: 4 }] },
  ])), CURRENT_PLAYER);
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");

  await page.locator("#mandate-button").click();

  expect(await page.locator("#mandate-panel .mandate-item").evaluateAll(items =>
    items.map(item => getComputedStyle(item).backgroundColor)))
    .toEqual(["rgba(242, 242, 242, 0.7)", "rgba(206, 247, 205, 0.7)", "rgba(255, 219, 244, 0.7)"]);
});

test("shows the list of mandates over the map", async ({ page }) => {
  await storeMandatesForMap(page);
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");

  await page.locator("#mandate-button").click();

  await expectScreenshot(page, "map-mandate-panel", "body");
});

test("hides the list of mandates when its icon is clicked again", async ({ page }) => {
  await storeMandatesForMap(page);
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");
  await page.locator("#mandate-button").click();

  await page.locator("#mandate-button").click();

  expect(await page.locator("#mandate-panel").count()).toEqual(0);
});

// The list over the map does what the list beside the sektors does: a mandate claimed there becomes
// the player's to complete, and so is told of on the map, and a new one is made in its place.
test("tells of a mandate claimed from the list of mandates over the map", async ({ page }) => {
  await storeMandatesForMap(page);
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");
  await page.locator("#mandate-button").click();
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="unclaimed"]').click();

  await page.locator("#mandate-panel .mandate-item").click();
  await page.locator("#mandate-claim-button").click();

  expect(await page.evaluate(() => ({
    owners: JSON.parse(localStorage.getItem("mandates")!).map((mandate: { owner: string | null }) => mandate.owner),
    messages: [...document.querySelectorAll('[id^="mandate-message-"]')].map(message => message.id).sort(),
  }))).toEqual({ owners: [CURRENT_PLAYER, CURRENT_PLAYER, null], messages: ["mandate-message-1", "mandate-message-2"] });
});

// A mandate given up from the list over the map is the player's no longer, so it leaves both their
// list and the map.
test("stops telling of a mandate given up from the list of mandates over the map", async ({ page }) => {
  await storeMandatesForMap(page);
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");
  await page.locator("#mandate-button").click();
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="own"]').click();

  await page.locator("#mandate-panel .mandate-item").click();
  await page.locator("#mandate-abandon-button").click();

  expect(await page.evaluate(() => ({
    owners: JSON.parse(localStorage.getItem("mandates")!).map((mandate: { owner: string | null }) => mandate.owner),
    messages: document.querySelectorAll('[id^="mandate-message-"]').length,
    listed: [...document.querySelectorAll("#mandate-panel .mandate-number")].map(mandateNumber => mandateNumber.textContent),
  }))).toEqual({ owners: [null, null], messages: 0, listed: ["1", "2"] });
});

// Two mandates of the player not completed yet and one completed, out of three claimed; another
// player's mandate counts for nothing.
test("counts the player's mandates beside the icon of the list of mandates", async ({ page }) => {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: currentPlayer, completed: false, criteria: [] },
    { number: 2, owner: currentPlayer, completed: true, criteria: [] },
    { number: 3, owner: currentPlayer, completed: false, criteria: [] },
    { number: 4, owner: "Ana", completed: false, criteria: [] },
  ])), CURRENT_PLAYER);
  await storeSektor(page, "Alpha", CURRENT_PLAYER);

  await page.goto("/sektor.html?id=Alpha");

  await expect(page.locator("#mandate-button")).toHaveScreenshot("mandate-counts.png", { maxDiffPixelRatio: 0 });
});

// Three mandates of the player not completed yet, as many as they may work on: no more can be claimed.
test("borders the count of incomplete mandates while the player can claim no more", async ({ page }) => {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: currentPlayer, completed: false, criteria: [] },
    { number: 2, owner: currentPlayer, completed: false, criteria: [] },
    { number: 3, owner: currentPlayer, completed: false, criteria: [] },
    { number: 4, owner: currentPlayer, completed: true, criteria: [] },
  ])), CURRENT_PLAYER);
  await storeSektor(page, "Alpha", CURRENT_PLAYER);

  await page.goto("/sektor.html?id=Alpha");

  await expect(page.locator("#mandate-button")).toHaveScreenshot("mandate-counts-at-cap.png", { maxDiffPixelRatio: 0 });
});

test("counts zero incomplete and zero complete mandates beside the icon while the player has claimed no mandate", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, completed: false, criteria: [] },
  ])));
  await storeSektor(page, "Alpha", CURRENT_PLAYER);

  await page.goto("/sektor.html?id=Alpha");

  expect(await page.locator("#mandate-counts .mandate-count").allTextContents()).toEqual(["0", "0"]);
});

// Claiming a mandate from the list over the map counts it at once.
test("counts a mandate claimed from the list of mandates over the map", async ({ page }) => {
  await storeMandatesForMap(page);
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");
  await page.locator("#mandate-button").click();
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="unclaimed"]').click();

  await page.locator("#mandate-panel .mandate-item").click();
  await page.locator("#mandate-claim-button").click();

  expect(await page.locator("#mandate-counts .mandate-count").allTextContents()).toEqual(["2", "0"]);
});

// Over the map the player is building towards their own mandates, so the list opens on those.
test("opens the list of mandates over the map on the player's own mandates", async ({ page }) => {
  await storeMandatesForMap(page);
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");

  await page.locator("#mandate-button").click();

  expect(await page.locator("#mandate-panel .mandate-number").allTextContents()).toEqual(["1"]);
});

// A player with no mandates of their own has only those free to claim to look at.
test("opens the list of mandates over the map on those free to claim while the player has none", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 2, owner: null, completed: false, criteria: [{ type: "minimumExport", resourceName: "Energy", amount: 12 }] },
  ])));
  await storeSektor(page, "Alpha", CURRENT_PLAYER);
  await page.goto("/sektor.html?id=Alpha");

  await page.locator("#mandate-button").click();

  expect(await page.locator("#mandate-panel .mandate-number").allTextContents()).toEqual(["2"]);
});
