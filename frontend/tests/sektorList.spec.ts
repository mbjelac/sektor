import { test, expect, Page } from "@playwright/test";
import { readFileSync } from "fs";
import { makeSektorsByHand, placeHub, prepareSektorNames } from "./test-utils";

const CURRENT_PLAYER = "Tester";
const OTHER_PLAYER = "Ana";
// The name every sektor made by a test is given. It is laid out for the page to take, so that no
// test is surprised by a name drawn from the words.
const PREPARED_SEKTOR_NAME = "quiet-harvest";

test.beforeEach(async ({ page }) => {
  await prepareSektorNames(page, [PREPARED_SEKTOR_NAME]);
  await makeSektorsByHand(page);
  // Stored from the login page, so that the storage is not put back to these sektors again on
  // every later navigation.
  await page.goto("/login.html");
  await page.evaluate(([currentPlayer, otherPlayer]) => {
    localStorage.setItem("username", currentPlayer!);
    localStorage.setItem("sektors", JSON.stringify([
      { id: "Alpha", name: "Alpha", owner: currentPlayer },
      { id: "Beta", name: "Beta", owner: otherPlayer },
      { id: "Gamma", name: null, owner: null },
    ]));
  }, [CURRENT_PLAYER, OTHER_PLAYER]);
  await page.goto("/");
});

test("shows the owner of every sektor", async ({ page }) => {
  await expect(page.locator("#sektor-list")).toHaveScreenshot("sektor-list-owners.png", { maxDiffPixelRatio: 0 });
});

// The player owns Alpha and is on level 1, which allows them no sektor more, and scores nothing, 100
// points short of level 2, which would allow them one.
test("tells the player below the name of the list that they can claim no more, and how many points would allow one more", async ({ page }) => {
  await expect(page.locator("#sektor-allowance-notice")).toHaveScreenshot("sektor-allowance-notice.png", { maxDiffPixelRatio: 0 });
});

test("tells nothing of the allowance once the player's level allows one sektor more", async ({ page }) => {
  await page.evaluate(currentPlayer => localStorage.setItem("reachedLevels", JSON.stringify({ [currentPlayer]: 2 })), CURRENT_PLAYER);

  await page.reload();

  await expect(page.locator("#sektor-allowance-notice")).toHaveCount(0);
});

// The player has 2 mandates not yet completed and 1 completed, of 3 claimed; Ana's mandate is not theirs.
test("shows the player's counts of mandates in front of their name", async ({ page }) => {
  await storeMandatesOfPlayerAndAna(page);

  await page.reload();

  await expect(page.locator("#mandate-stats")).toHaveScreenshot("list-mandate-stats.png", { maxDiffPixelRatio: 0 });
});

// The list of mandates stands on the list page already, so the counts open nothing.
test("opens nothing from the player's counts of mandates", async ({ page }) => {
  await storeMandatesOfPlayerAndAna(page);
  await page.reload();
  const mandatePanelChildrenBeforeClicking = await page.locator("#mandate-panel > *").count();

  await page.locator("#mandate-stats").click();

  expect({
    tagName: await page.locator("#mandate-stats").evaluate(mandateStats => mandateStats.tagName),
    mandatePanelChildren: await page.locator("#mandate-panel > *").count(),
  }).toEqual({ tagName: "SPAN", mandatePanelChildren: mandatePanelChildrenBeforeClicking });
});

test("names the player's counts of mandates on hovering them", async ({ page }) => {
  await storeMandatesOfPlayerAndAna(page);

  await page.reload();

  expect(await page.locator("#mandate-stats .mandate-count").evaluateAll(counts => counts.map(count => count.getAttribute("data-title"))))
    .toEqual(["Incomplete mandates", "Complete mandates"]);
});

async function storeMandatesOfPlayerAndAna(page: Page) {
  await page.evaluate(([currentPlayer, otherPlayer]) => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: currentPlayer, completed: false, criteria: [] },
    { number: 2, owner: currentPlayer, completed: true, criteria: [] },
    { number: 3, owner: currentPlayer, completed: false, criteria: [] },
    { number: 4, owner: otherPlayer, completed: false, criteria: [] },
  ])), [CURRENT_PLAYER, OTHER_PLAYER]);
}

// Every sektor tells what covers its triangle of the planet, as the planet tells it with the mouse
// over the triangle but without the biome type. A sektor lying nowhere on the planet says nothing.
// Ana owns them, so that those of biome types closed to the player are not left off the list.
test("shows the biome type of every sektor", async ({ page }) => {
  await page.evaluate(otherPlayer => {
    localStorage.setItem("sektors", JSON.stringify([
      { id: "Alpha", name: "Alpha", owner: otherPlayer, location: { ring: 21, index: 64 } },
      { id: "Beta", name: "Beta", owner: otherPlayer, location: { ring: 1, index: 1 } },
      { id: "Gamma", name: "Gamma", owner: otherPlayer, location: { ring: 41, index: 11 } },
      { id: "Delta", name: "Delta", owner: otherPlayer },
    ]));
  }, OTHER_PLAYER);
  await page.reload();

  const biomeCells = page.locator(".sektor-list-item .sektor-list-biome");
  expect({
    icons: await biomeCells.allTextContents(),
    tooltips: await biomeCells.evaluateAll(cells => cells.map(cell => (cell as HTMLElement).dataset.title ?? "")),
  }).toEqual({
    icons: ["🌳", "❄️", "🌊", ""],
    tooltips: ["Forest", "Polar", "Marine", ""],
  });
});

// The player is on level 2, enough for the marine biome type but 3 short of the forest one, as
// biomes.md has them. A forest sektor somebody owns stays on the list, and so does a sektor lying
// nowhere on the planet.
test("leaves off the list every sektor nobody owns of a biome type closed to the player", async ({ page }) => {
  await page.evaluate(([currentPlayer, otherPlayer]) => {
    localStorage.setItem("reachedLevels", JSON.stringify({ [currentPlayer]: 2 }));
    localStorage.setItem("sektors", JSON.stringify([
      { id: "Alpha", name: "Alpha", owner: null, location: { ring: 21, index: 64 } },
      { id: "Beta", name: "Beta", owner: null, location: { ring: 41, index: 11 } },
      { id: "Gamma", name: "Gamma", owner: null },
      { id: "Delta", name: "Delta", owner: otherPlayer, location: { ring: 21, index: 64 } },
    ]));
  }, [CURRENT_PLAYER, OTHER_PLAYER]);
  await page.reload();

  expect(await page.locator(".sektor-list-item .sektor-list-name").allTextContents()).toEqual(["Beta", "Gamma", "Delta"]);
});

// The locations are areas rich in metals, minerals and uranium, and one rich in none, as planet.md
// has them. Ana owns them, so that those of biome types closed to the player are not left off the list.
test("marks the ore the area of every sektor is rich in, naming it on hovering the mark", async ({ page }) => {
  await page.evaluate(otherPlayer => {
    localStorage.setItem("sektors", JSON.stringify([
      { id: "Alpha", name: "Alpha", owner: otherPlayer, location: { ring: 41, index: 11 } },
      { id: "Beta", name: "Beta", owner: otherPlayer, location: { ring: 21, index: 82 } },
      { id: "Gamma", name: "Gamma", owner: otherPlayer, location: { ring: 21, index: 143 } },
      { id: "Delta", name: "Delta", owner: otherPlayer, location: { ring: 21, index: 64 } },
      { id: "Epsilon", name: "Epsilon", owner: otherPlayer },
    ]));
  }, OTHER_PLAYER);
  await page.reload();

  expect(await page.locator(".sektor-list-item .sektor-list-ore").evaluateAll(cells => cells.map(cell => {
    const mark = cell.querySelector<HTMLElement>(".sektor-list-ore-mark");
    return mark ? { color: mark.style.backgroundColor, tooltip: mark.dataset.title } : null;
  }))).toEqual([
    { color: "rgb(133, 14, 5)", tooltip: "Metals" },
    { color: "rgb(151, 130, 255)", tooltip: "Minerals" },
    { color: "rgb(255, 205, 79)", tooltip: "Uranium" },
    null,
    null,
  ]);
});

// Everything known about a sektor apart from what stands in it: its id, the name it was given, and
// the player who owns it.
function getStoredSektors(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("sektors")!));
}

// More sektors than the window holds are scrolled through on their own: the standings beside them
// stay put, and no bar is drawn down the side of them.
// Skipped while the leaderboard is hidden from the list page.
test.skip("scrolls the sektors on their own, without a bar and without moving the standings", async ({ page }) => {
  await storeManySektors(page, 40);

  await page.goto("/");

  const standingsBeforeScrolling = await page.locator("#leaderboard").boundingBox();
  const scrolling = await page.locator("#sektor-list").evaluate(sektorList => {
    sektorList.scrollTop = sektorList.scrollHeight;
    return {
      scrolledPast: sektorList.scrollTop > 0,
      taller: sektorList.scrollHeight > sektorList.clientHeight,
      // A bar takes room from the sektors beside it, so a list which is not narrower than it is
      // wide has none drawn.
      barWidth: sektorList.offsetWidth - sektorList.clientWidth,
    };
  });
  const standingsAfterScrolling = await page.locator("#leaderboard").boundingBox();

  expect({ ...scrolling, standingsMoved: standingsBeforeScrolling!.y !== standingsAfterScrolling!.y })
    .toEqual({ scrolledPast: true, taller: true, barWidth: 0, standingsMoved: false });
});

// The header says what each column of a sektor holds, so it stays at the top of the list while the
// sektors are scrolled past it rather than going out of sight with the first of them.
test("keeps the header in sight while the sektors are scrolled past it", async ({ page }) => {
  await storeManySektors(page, 40);

  await page.goto("/");

  const listTop = (await page.locator("#sektor-list").boundingBox())!.y;
  const headerTopBeforeScrolling = (await page.locator(".sektor-list-header").boundingBox())!.y;
  await page.locator("#sektor-list").evaluate(sektorList => {
    sektorList.scrollTop = sektorList.scrollHeight;
  });
  const headerTopAfterScrolling = (await page.locator(".sektor-list-header").boundingBox())!.y;

  expect({ headerTopBeforeScrolling, headerTopAfterScrolling })
    .toEqual({ headerTopBeforeScrolling: listTop, headerTopAfterScrolling: listTop });
});

// More sektors than any window shows at once, every one of them the player's own.
async function storeManySektors(page: Page, sektorCount: number) {
  await page.evaluate(([currentPlayer, sektorCount]) => {
    localStorage.setItem("sektors", JSON.stringify(
      Array.from({ length: sektorCount as number }, (_, sektorIndex) => ({
        id: `sektor${sektorIndex}`, name: `sektor-${sektorIndex}`, owner: currentPlayer,
      }))
    ));
  }, [CURRENT_PLAYER, sektorCount] as [string, number]);
}

// Skipped while the leaderboard is hidden from the list page.
test.skip("shows every player on the leaderboard", async ({ page }) => {
  await storeMiningSektor(page, "Alpha", [20, 30, 40]);
  await storeMiningSektor(page, "Beta", [10]);

  await page.goto("/?test=true");

  await expect(page.locator("#leaderboard")).toHaveScreenshot("leaderboard.png", { maxDiffPixelRatio: 0 });
});

test("shows the whole list page with the leaderboard beside the sektors", async ({ page }) => {
  await expect(page.locator("#list-page")).toHaveScreenshot("list-page.png", { maxDiffPixelRatio: 0 });
});

// The middle of the window is the middle of the planet, which the lists leave showing.
test("tells what lies under the mouse on the planet", async ({ page }) => {
  await page.mouse.move(640, 360);

  await expect(page.locator("#planet-region-info")).toHaveScreenshot("planet-region-info.png", { maxDiffPixelRatio: 0 });
});

// The point lies on a savanna area rich in metals, as planet.md has it.
test("tells the ore an area is rich in, after its biome", async ({ page }) => {
  await page.mouse.move(735, 280);

  await expect(page.locator("#planet-region-info")).toHaveScreenshot("planet-region-info-ore.png", { maxDiffPixelRatio: 0 });
});

// Tilting the planet towards the viewer leaves the same longitude facing them, so standing it back
// upright brings back the page as it opened.
test("stands a tilted planet back upright on a double click", async ({ page }) => {
  await page.mouse.move(640, 500);
  await page.mouse.down();
  await page.mouse.move(640, 400, { steps: 5 });
  await page.mouse.up();
  await page.mouse.dblclick(640, 400);
  await page.mouse.move(1100, 600);

  await expect(page.locator("#list-page")).toHaveScreenshot("list-page.png", { maxDiffPixelRatio: 0 });
});

// Unturned, the middle of the planet is triangle 47 : 223. A sektor's page is gone to and come back
// from in between.
test("shows the planet turned as it was left when the page is come back to", async ({ page }) => {
  await page.mouse.move(640, 500);
  await page.mouse.down();
  await page.mouse.move(540, 400, { steps: 5 });
  await page.mouse.up();
  await page.mouse.move(640, 360);
  const triangleWhenLeaving = await page.locator("#planet-region-info span").first().textContent();

  await page.goto("/sektor.html?id=Alpha");
  await page.goBack();
  await page.mouse.move(641, 360);
  await page.mouse.move(640, 360);

  expect({
    whenLeaving: triangleWhenLeaving,
    whenComingBack: await page.locator("#planet-region-info span").first().textContent(),
  }).toEqual({
    whenLeaving: "72 : 203",
    whenComingBack: "72 : 203",
  });
});

test("tells nothing once the mouse leaves the planet", async ({ page }) => {
  await page.mouse.move(640, 360);
  await page.mouse.move(1100, 600);

  expect(await page.locator("#planet-region-info").isVisible()).toEqual(false);
});

// A sektor of mines, one on every piece of ore given, which the mines turn into an export. A hub
// stands beside them to ship the ore out.
async function storeMiningSektor(page: Page, sektorName: string, oreAmounts: number[]) {
  await page.evaluate(([sektorName, oreAmounts]) => {
    localStorage.setItem(`sektor_${sektorName}`, JSON.stringify({
      locationProperties: { ore: (oreAmounts as number[]).map(oreAmount => [oreAmount]) },
      buildings: [
        ...(oreAmounts as number[]).map((oreAmount, oreIndex) => ({
          type: "TestMine",
          location: { x: oreIndex, y: 0 },
        })),
        { type: "TestHub", location: { x: 0, y: 1 } },
      ],
    }));
  }, [sektorName, oreAmounts] as [string, number[]]);
}

// What every sektor brings in and sends out, added up into what the whole planet moves, stands in
// the corner of the list of sektors.
test("shows what the whole planet brings in and sends out", async ({ page }) => {
  await storeSektorWithBuildings(page, "Alpha", ["TestMine"], 6);
  await storeSektorWithBuildings(page, "Beta", ["TestProcessor"]);
  await storeSektorWithBuildings(page, "Gamma", ["TestHouse"]);

  await page.goto("/?test=true");

  await expect(page.locator("#global-state-panel"))
    .toHaveScreenshot("global-imports-and-exports.png", { maxDiffPixelRatio: 0 });
});

// A sektor counts towards what the planet moves whoever owns it: Alpha is the player's own, Beta is
// somebody else's, and Gamma is nobody's, and the Food the house on Gamma eats is short on the
// planet all the same.
test("counts every sektor into what the planet moves, whoever owns it", async ({ page }) => {
  await storeSektorWithBuildings(page, "Alpha", ["TestMine"], 6);
  await storeSektorWithBuildings(page, "Beta", ["TestProcessor"]);
  await storeSektorWithBuildings(page, "Gamma", ["TestHouse"]);

  await page.goto("/?test=true");

  expect(await getGlobalThroughputRows(page)).toEqual([
    { resource: "Energy ⚡", imported: "4", exported: "" },
    { resource: "Food 🥕", imported: "4", exported: "" },
    { resource: "Water 💧", imported: "1", exported: "" },
    { resource: "Wood 🪵", imported: "", exported: "3" },
    { resource: "Work 🛠️", imported: "", exported: "3" },
    { resource: "Ore 🪨", imported: "", exported: "6" },
  ]);
});

// What one sektor sends out covers what another brings in, leaving the planet the difference. A
// resource covered exactly is left out of both columns: the reactor on Beta sends out the four
// Energy the mine on Alpha brings in, so the planet is neither short of Energy nor has any over.
test("sets what one sektor sends out against what another brings in", async ({ page }) => {
  await storeSektorWithBuildings(page, "Alpha", ["TestMine"], 6);
  await storeSektorWithBuildings(page, "Beta", ["TestReactor"]);

  await page.goto("/?test=true");

  expect(await getGlobalThroughputRows(page)).toEqual([
    { resource: "Water 💧", imported: "1", exported: "" },
    { resource: "Ore 🪨", imported: "", exported: "6" },
  ]);
});

test("lists nothing while the sektors move nothing", async ({ page }) => {
  await page.goto("/?test=true");

  expect(await getGlobalThroughputRows(page)).toEqual([]);
});

// The panel stands in the corner at the size it has whatever it holds, so that the corner it stands
// in never moves.
// What the planet moves takes up the upper half of the window, leaving the lower half to the
// mandates.
test("ends what the whole planet moves halfway down the window", async ({ page }) => {
  await page.goto("/?test=true");

  const panelBottom = await page.locator("#global-state-panel").evaluate(panel => ({
    bottom: panel.getBoundingClientRect().bottom,
    halfwayDown: window.innerHeight / 2,
  }));
  expect(panelBottom.bottom).toEqual(panelBottom.halfwayDown);
});

test("stands at the same size whatever it holds", async ({ page }) => {
  await page.goto("/?test=true");
  const sizeWhileMovingNothing = await getGlobalPanelSize(page);
  await storeSektorWithBuildings(page, "Alpha", ["TestRefinery", "TestHouse", "TestProcessor"], 6);

  await page.goto("/?test=true");

  expect(await getGlobalPanelSize(page)).toEqual(sizeWhileMovingNothing);
});

// More resources than the page holds are scrolled through in the list itself, so that the page and
// the two lists beside it stay where the player last saw them. The bar for doing it is left
// undrawn: the amounts are what the player is looking at, and a bar down the side of them is not.
// Skipped while the leaderboard is hidden from the list page.
test.skip("scrolls the resources on its own, without a bar and without moving the standings", async ({ page }) => {
  await storeSektorWithBuildings(page, "Alpha", ["TestRefinery", "TestHouse", "TestProcessor"], 6);
  await page.setViewportSize({ width: 1280, height: 400 });

  await page.goto("/?test=true");

  const standingsBeforeScrolling = await page.locator("#leaderboard").boundingBox();
  const scrolling = await page.locator("#global-state-panel").evaluate(globalStatePanel => {
    globalStatePanel.scrollTop = globalStatePanel.scrollHeight;
    return {
      taller: globalStatePanel.scrollHeight > globalStatePanel.clientHeight,
      scrolledPast: globalStatePanel.scrollTop > 0,
      barWidth: globalStatePanel.offsetWidth - globalStatePanel.clientWidth,
    };
  });
  const standingsAfterScrolling = await page.locator("#leaderboard").boundingBox();

  expect({ ...scrolling, standingsMoved: standingsBeforeScrolling!.y !== standingsAfterScrolling!.y })
    .toEqual({ taller: true, scrolledPast: true, barWidth: 0, standingsMoved: false });
});

// The header names the list and its columns, so it stays at the top of the resources while they are
// scrolled past it rather than going out of sight with the first of them.
test("keeps the header of the planet's resources in sight while they are scrolled past it", async ({ page }) => {
  await storeSektorWithBuildings(page, "Alpha", ["TestRefinery", "TestHouse", "TestProcessor"], 6);
  await page.setViewportSize({ width: 1280, height: 400 });

  await page.goto("/?test=true");

  const listTop = (await page.locator("#global-state-panel").boundingBox())!.y;
  const headerTopBeforeScrolling = (await page.locator(".global-state-header").boundingBox())!.y;
  await page.locator("#global-state-panel").evaluate(globalStatePanel => {
    globalStatePanel.scrollTop = globalStatePanel.scrollHeight;
  });
  const headerTopAfterScrolling = (await page.locator(".global-state-header").boundingBox())!.y;

  expect({ headerTopBeforeScrolling, headerTopAfterScrolling })
    .toEqual({ headerTopBeforeScrolling: listTop, headerTopAfterScrolling: listTop });
});

// What a sektor moves is what the planet moves, so a building put up on the map is felt on the list
// the player goes back to: the processor eats Food the planet has none of and makes Wood nobody was
// making.
test("shows what a building put up in a sektor does to what the planet moves", async ({ page }) => {
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await page.locator('.building-item[data-building-name="TestProcessor"]').click();
  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  await canvas.click({ position: { x: canvasBox!.width / 2, y: canvasBox!.height / 2 } });

  await page.goto("/?test=true");

  expect(await getGlobalThroughputRows(page)).toEqual([
    { resource: "Food 🥕", imported: "2", exported: "" },
    { resource: "Wood 🪵", imported: "", exported: "3" },
  ]);
});

// A mandate free to claim asking for at least 3 Wood sent out is listed while no sektor of the player
// makes any, and no longer once the processor put up in Alpha sends out 3 Wood.
test("stops listing a mandate free to claim once a building put up makes what it asks for", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 3 }] },
  ])));
  await page.goto("/?test=true");
  const listedBefore = await page.locator("#mandate-panel .mandate-item").count();

  await page.goto("/sektor.html?id=Alpha&test=true");
  await placeHub(page);
  await page.locator('.building-item[data-building-name="TestProcessor"]').click();
  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  await canvas.click({ position: { x: canvasBox!.width / 2, y: canvasBox!.height / 2 } });
  await page.goto("/?test=true");

  expect({ listedBefore, listedAfter: await page.locator("#mandate-panel .mandate-item").count() })
    .toEqual({ listedBefore: 1, listedAfter: 0 });
});

// Whose imports and exports are listed is chosen by the buttons at the end of the list's name: the
// list opens on the whole planet's, and the user button lists the player's own.
test("lists the whole planet's imports and exports first and the player's own once asked for", async ({ page }) => {
  await page.goto("/?test=true");
  const shownBeforeFiltering = await getGlobalStateTitleAndFilter(page);

  await page.locator('#global-state-panel .global-state-filter-button[data-imports-and-exports-filter="own"]').click();

  expect({ shownBeforeFiltering, shownAfterFiltering: await getGlobalStateTitleAndFilter(page) }).toEqual({
    shownBeforeFiltering: { title: "Global Imports/Exports", selectedFilters: ["global"] },
    shownAfterFiltering: { title: "My Imports/Exports", selectedFilters: ["own"] },
  });
});

function getGlobalStateTitleAndFilter(page: Page) {
  return page.locator("#global-state-panel").evaluate(globalStatePanel => ({
    title: globalStatePanel.querySelector(".list-title")!.textContent,
    selectedFilters: [...globalStatePanel.querySelectorAll<HTMLElement>(".global-state-filter-button.selected")]
      .map(filterButton => filterButton.dataset.importsAndExportsFilter),
  }));
}

test("shows the buttons choosing whose imports and exports are listed beside the list's name", async ({ page }) => {
  await page.goto("/?test=true");

  await expect(page.locator("#global-state-panel .global-state-header"))
    .toHaveScreenshot("global-imports-and-exports-filter.png", { maxDiffPixelRatio: 0 });
});

// Only Alpha is the player's, so once the player's own are asked for, the Ore its mine sends out is
// listed along with the Energy it brings in, though the processor on Beta takes all that Ore in and
// the planet as a whole only brings in Energy.
test("lists only what the player's own sektors move once their button is clicked", async ({ page }) => {
  await storeSektorWithBuildings(page, "Alpha", ["TestMine"], 6);
  await storeSektorWithBuildings(page, "Beta", ["TestProcessor"]);
  await storeSektorWithBuildings(page, "Gamma", ["TestHouse"]);
  await page.goto("/?test=true");

  await page.locator('#global-state-panel .global-state-filter-button[data-imports-and-exports-filter="own"]').click();

  expect(await getGlobalThroughputRows(page)).toEqual([
    { resource: "Energy ⚡", imported: "4", exported: "" },
    { resource: "Ore 🪨", imported: "", exported: "6" },
  ]);
});

// A player looking for what the planet is shortest of, or has most of over, asks for it by clicking
// the column it stands in. The resources stand with the most brought in first until they do.
test("puts the planet's most brought in resources first to begin with", async ({ page }) => {
  await storeSektorWithBuildings(page, "Alpha", ["TestRefinery", "TestHouse", "TestProcessor"], 6);

  await page.goto("/?test=true");

  expect(await getGlobalResourceNames(page))
    .toEqual(["Ore 🪨", "Water 💧", "Food 🥕", "Energy ⚡", "Stone 🧱", "Wood 🪵", "Fuel 🛢️", "Work 🛠️", "Metal ⚙️"]);
});

// The column the resources stand in the order of is named in white, so the player sees what order
// they are looking at.
test("names the column the planet's resources are in the order of in white", async ({ page }) => {
  await storeSektorWithBuildings(page, "Alpha", ["TestRefinery", "TestHouse", "TestProcessor"], 6);
  await page.goto("/?test=true");

  await page.locator('#global-state-panel .global-state-sort[data-sort-order="exported"]').click();

  expect(await getGlobalSortColors(page)).toEqual({
    resource: "rgb(153, 153, 153)",
    imported: "rgb(153, 153, 153)",
    exported: "rgb(255, 255, 255)",
  });
});

test("puts the most sent out first when the exported column is clicked", async ({ page }) => {
  await storeSektorWithBuildings(page, "Alpha", ["TestRefinery", "TestHouse", "TestProcessor"], 6);
  await page.goto("/?test=true");

  await page.locator('#global-state-panel .global-state-sort[data-sort-order="exported"]').click();

  expect(await getGlobalResourceNames(page))
    .toEqual(["Metal ⚙️", "Fuel 🛢️", "Work 🛠️", "Wood 🪵", "Stone 🧱", "Energy ⚡", "Food 🥕", "Ore 🪨", "Water 💧"]);
});

test("puts the planet's resources in the order of their names when the resource column is clicked", async ({ page }) => {
  await storeSektorWithBuildings(page, "Alpha", ["TestRefinery", "TestHouse", "TestProcessor"], 6);
  await page.goto("/?test=true");

  await page.locator('#global-state-panel .global-state-sort[data-sort-order="resource"]').click();

  expect(await getGlobalResourceNames(page))
    .toEqual(["Energy ⚡", "Food 🥕", "Fuel 🛢️", "Metal ⚙️", "Ore 🪨", "Stone 🧱", "Water 💧", "Wood 🪵", "Work 🛠️"]);
});

// The resources of the planet's list, in the order they stand in.
function getGlobalResourceNames(page: Page) {
  return page.locator("#global-state-panel .global-state-item .global-state-resource")
    .evaluateAll(cells => cells.map(cell => cell.textContent));
}

// The colour each column of the planet's list is named in, with the mouse away from all of them.
async function getGlobalSortColors(page: Page) {
  await page.mouse.move(0, 0);
  return page.locator("#global-state-panel .global-state-sort").evaluateAll(sortButtons =>
    Object.fromEntries(sortButtons.map(sortButton =>
      [(sortButton as HTMLElement).dataset.sortOrder, getComputedStyle(sortButton).color]))
  );
}

// A sektor of buildings standing in a row, one to a location, with the same ore under every one of
// them for whatever mines stand there to dig up, and a hub beside them to ship in and out what
// they move.
async function storeSektorWithBuildings(page: Page, sektorId: string, buildingTypes: string[], orePerLocation = 0) {
  await page.evaluate(([sektorId, buildingTypes, orePerLocation]) => {
    localStorage.setItem(`sektor_${sektorId}`, JSON.stringify({
      locationProperties: { ore: (buildingTypes as string[]).map(() => [orePerLocation]) },
      buildings: [
        ...(buildingTypes as string[]).map((buildingType, buildingIndex) => ({
          type: buildingType,
          location: { x: buildingIndex, y: 0 },
        })),
        { type: "TestHub", location: { x: 0, y: 1 } },
      ],
    }));
  }, [sektorId, buildingTypes, orePerLocation] as [string, string[], number]);
}

// What every resource row of the global panel says: the resource, what the planet brings in of it,
// and what it sends out. A column a resource says nothing in stands empty.
function getGlobalThroughputRows(page: Page) {
  return page.locator(".global-state-item").evaluateAll(items => items.map(item => {
    const cells = item.querySelectorAll("span");
    return {
      resource: cells[0].textContent,
      imported: cells[1].textContent,
      exported: cells[2].textContent,
    };
  }));
}

function getGlobalPanelSize(page: Page) {
  return page.locator("#global-state-panel").evaluate(panel => ({
    width: panel.offsetWidth,
    height: panel.offsetHeight,
  }));
}

// Sektors are made in the background as they are claimed. A test calls
// the making of them itself, rather than sitting out the ten seconds between one round and the next.
function createSektorNow(page: Page) {
  return page.evaluate(() => (window as unknown as { createSektorIfNeeded: () => boolean }).createSektorIfNeeded());
}

// A sektor is made on a triangle of the planet where it can be lived on, which is never in the
// polar zones: the ten rings around either pole.
test("makes a new sektor on a triangle outside the polar zones", async ({ page }) => {
  await page.goto("/?test=true");

  await createSektorNow(page);

  const { location } = (await getStoredSektors(page)).at(-1);
  expect({ isOutsidePolarZones: location.ring >= 10 && location.ring <= 85 }).toEqual({ isOutsidePolarZones: true });
});

// Ring 47, place 223 is the triangle in the middle of the planet as the page opens. It is marine,
// closed to the player, so Ana owns the sektor there, or it would not be marked.
async function storeSektorInMiddleOfPlanet(page: Page) {
  await page.evaluate(otherPlayer => {
    const sektors = JSON.parse(localStorage.getItem("sektors")!);
    localStorage.setItem("sektors", JSON.stringify([...sektors, { id: "Delta", name: "Delta", owner: otherPlayer, location: { ring: 47, index: 223 } }]));
  }, OTHER_PLAYER);
  await page.reload();
}

// The player is on level 3. Ring 21, place 64 is forest, opened on level 5, and ring 47, place 230
// is savanna, opened on level 3, as biomes.md has them.
test("leaves unmarked on the planet every sektor nobody owns of a biome type closed to the player", async ({ page }) => {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("reachedLevels", JSON.stringify({ [currentPlayer]: 3 }));
    localStorage.setItem("sektors", JSON.stringify([
      { id: "Delta", name: "Delta", owner: null, location: { ring: 21, index: 64 } },
      { id: "Echo", name: "Echo", owner: null, location: { ring: 47, index: 230 } },
    ]));
  }, CURRENT_PLAYER);
  await page.reload();

  expect(await page.locator(".sektor-marker-name").allTextContents()).toEqual(["Echo"]);
});

// The square of a sektor's mark stands on the triangle the sektor lies on, as the mouse over it
// tells.
test("marks a sektor where it lies on the planet, with its name", async ({ page }) => {
  await storeSektorInMiddleOfPlanet(page);

  const square = await page.locator(".sektor-marker-square").boundingBox();
  await page.mouse.move(square!.x + square!.width / 2, square!.y + square!.height / 2);

  expect({
    names: await page.locator(".sektor-marker-name").allTextContents(),
    triangleUnderSquare: await page.locator("#planet-region-info span").first().textContent(),
  }).toEqual({
    names: ["Delta"],
    triangleUnderSquare: "47 : 223",
  });
});

test("marks a sektor where it lies on the planet", async ({ page }) => {
  await storeSektorInMiddleOfPlanet(page);

  await expect(page.locator(".sektor-marker")).toHaveScreenshot("sektor-marker.png", { maxDiffPixelRatio: 0 });
});

// Half a turn takes the sektor round to the far side of the planet, where it is out of sight.
test("hides the mark of a sektor on the far side of the planet", async ({ page }) => {
  await storeSektorInMiddleOfPlanet(page);

  await page.mouse.move(480, 600);
  await page.mouse.down();
  await page.mouse.move(480 + Math.round(Math.PI / 0.01), 600, { steps: 10 });
  await page.mouse.up();

  expect(await page.locator(".sektor-marker").count()).toEqual(0);
});

// Ring 30, place 79 starts out on the far side of the planet.
async function storeSektorOnFarSideOfPlanet(page: Page) {
  await page.evaluate(() => {
    const sektors = JSON.parse(localStorage.getItem("sektors")!);
    localStorage.setItem("sektors", JSON.stringify([...sektors, { id: "Echo", name: "Echo", owner: null, location: { ring: 30, index: 79 } }]));
    // A player on the highest level biomes.md names sees sektors of every biome type.
    localStorage.setItem("reachedLevels", JSON.stringify({ Tester: 7 }));
  });
  await page.reload();
}

// The middle of the window is the middle of the planet, which the lists leave showing. The row is
// clicked away from its name, as anywhere on it will do.
test("turns the planet to show a sektor clicked on the list in the middle of it", async ({ page }) => {
  await storeSektorOnFarSideOfPlanet(page);

  await page.locator(".sektor-list-item", { hasText: "Echo" }).locator(".sektor-list-biome").click();

  // The planet takes a second to turn, and the mouse is moved off the middle and back on to it
  // until the middle shows the sektor's triangle.
  await expect.poll(async () => {
    await page.mouse.move(641, 360);
    await page.mouse.move(640, 360);
    return page.locator("#planet-region-info span").first().textContent();
  }, { timeout: 3000 }).toEqual("30 : 79");
});

// The last of more sektors than the window holds lies right of the middle of the planet, clear of the
// list standing over the planet's left side, and out of sight on the list until the list is scrolled to it.
test("brings a sektor clicked on the planet into view on the list, flashing", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("sektors", JSON.stringify(Array.from({ length: 40 }, (_, sektorIndex) => ({
      id: `sektor${sektorIndex}`, name: `sektor-${sektorIndex}`, owner: null,
      ...(sektorIndex === 39 ? { location: { ring: 47, index: 239 } } : {}),
    }))));
    // A player on the highest level biomes.md names sees sektors of every biome type.
    localStorage.setItem("reachedLevels", JSON.stringify({ Tester: 7 }));
  });
  await page.reload();

  await page.locator(".sektor-marker", { hasText: "sektor-39" }).click();

  const item = page.locator(".sektor-list-item", { hasText: "sektor-39" });

  const list = (await page.locator("#sektor-list").boundingBox())!;
  const header = (await page.locator(".sektor-list-header").boundingBox())!;
  const row = (await item.boundingBox())!;
  expect({
    isBelowHeader: row.y >= header.y + header.height,
    isWithinList: row.y + row.height <= list.y + list.height,
    isFlashing: await item.evaluate(listItem => listItem.classList.contains("sektor-list-item-flash")),
  }).toEqual({
    isBelowHeader: true,
    isWithinList: true,
    isFlashing: true,
  });
});

// The row is double clicked away from its name, as anywhere on it will do. A sektor lying nowhere on
// the planet is gone into all the same.
test("opens the map of a sektor double clicked on the list", async ({ page }) => {
  await page.locator(".sektor-list-item", { hasText: "Beta" }).locator(".sektor-list-owner").dblclick();

  await expect(page).toHaveURL(/\/sektor\.html\?id=Beta$/);
});

// Ana owns the sektor, as its marine triangle is closed to the player.
test("opens the map of a sektor double clicked on the planet", async ({ page }) => {
  await page.evaluate(otherPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Echo", name: "Echo", owner: otherPlayer, location: { ring: 47, index: 223 } }]));
  }, OTHER_PLAYER);
  await page.reload();

  await page.locator(".sektor-marker", { hasText: "Echo" }).dblclick();

  await expect(page).toHaveURL(/\/sektor\.html\?id=Echo$/);
});

test("makes a new sektor and puts it on the list", async ({ page }) => {
  await page.goto("/?test=true");

  const created = await createSektorNow(page);

  const sektors = await getStoredSektors(page);
  expect({ created, sektorIds: sektors.map((sektor: { id: string }) => sektor.id) })
    .toEqual({ created: true, sektorIds: ["Alpha", "Beta", "Gamma", "0"] });
});

// A sektor is made with a name of its own, so that a player never has to think one up.
test("names every sektor it makes", async ({ page }) => {
  await page.goto("/?test=true");

  await createSektorNow(page);

  const sektors = await getStoredSektors(page);
  expect(sektors.map((sektor: { id: string; name: string | null }) => ({ id: sektor.id, name: sektor.name })))
    .toEqual([
      { id: "Alpha", name: "Alpha" },
      { id: "Beta", name: "Beta" },
      { id: "Gamma", name: null },
      { id: "0", name: PREPARED_SEKTOR_NAME },
    ]);
});

// The one test which goes the way the game itself goes: no name is laid out for the page, so the
// name is two words drawn from the game's own list of words.
test("names a sektor after two words of the game's list of words", async ({ page }) => {
  await prepareSektorNames(page, []);
  await page.goto("/?test=true");

  await createSektorNow(page);

  const sektors = await getStoredSektors(page);
  const madeSektorName: string = sektors[sektors.length - 1].name;
  const sektorWords = readFileSync("src/assets/sektor-words.txt", "utf8").split("\n");
  expect(madeSektorName.split("-").map(word => sektorWords.includes(word))).toEqual([true, true]);
});

test("numbers every sektor it makes above the last one", async ({ page }) => {
  await page.goto("/?test=true");

  await createSektorNow(page);
  await createSektorNow(page);
  await createSektorNow(page);

  const sektors = await getStoredSektors(page);
  expect(sektors.map((sektor: { id: string }) => sektor.id)).toEqual(["Alpha", "Beta", "Gamma", "0", "1", "2"]);
});

// Forests grow on a sektor before anybody gets to it, but nothing the player builds stands there yet.
test("gives every sektor it makes ground to build on with nothing but forests on it", async ({ page }) => {
  await page.goto("/?test=true");

  await createSektorNow(page);

  const sektorData = await page.evaluate(() => JSON.parse(localStorage.getItem("sektor_0")!));
  expect({
    hasGround: Object.keys(sektorData.locationProperties).length > 0,
    buildingsOtherThanForests: sektorData.buildings.filter((building: { type: string }) => building.type !== "Forest"),
  }).toEqual({ hasGround: true, buildingsOtherThanForests: [] });
});

// Mandates are numbered from 1, one after another, and owned by nobody when made.
test("makes mandates numbered one after another, owned by nobody", async ({ page }) => {
  await page.goto("/?test=true");

  await createMandateNow(page);
  await createMandateNow(page);

  const mandates = await getStoredMandates(page);
  expect(mandates.map((mandate: { number: number; owner: string | null }) => ({ number: mandate.number, owner: mandate.owner })))
    .toEqual([{ number: 1, owner: null }, { number: 2, owner: null }]);
});

// Whichever way a mandate is made, it asks for amounts between 5 and 50 of resources which can be
// imported and exported, for deforestation of at most so many forests' worth of 5 support, for
// pollution of at most so many steps of 20, or for at least or at most so many habitats' worth of 40
// people, at least one habitat's worth where it is at least, or for at least some Hapiness.
test("makes mandates asking for amounts of tradable resources, deforestation, pollution, population or hapiness", async ({ page }) => {
  await page.goto("/?test=true");

  for (let mandateIndex = 0; mandateIndex < 10; mandateIndex++) await createMandateNow(page);

  const mandates: { number: number; criteria: { type: string; resourceName?: string; amount: number }[] }[] =
    await getStoredMandates(page);
  expect({
    mandatesAskingNothing: mandates.filter(mandate => mandate.criteria.length === 0).map(mandate => mandate.number),
    unfitCriteria: mandates.flatMap(mandate => mandate.criteria).filter(criterion => !isFitCriterion(criterion)),
  }).toEqual({ mandatesAskingNothing: [], unfitCriteria: [] });
});

function isFitCriterion(criterion: { type: string; resourceName?: string; amount: number }): boolean {
  if (criterion.type === "maximumDeforestation") {
    return Number.isInteger(criterion.amount) && criterion.amount % 5 === 0 && criterion.amount >= 0 && criterion.amount <= 100;
  }
  if (criterion.type === "maximumPollution") {
    return Number.isInteger(criterion.amount) && criterion.amount % 20 === 0 && criterion.amount >= 0;
  }
  if (criterion.type === "minimumPopulation" || criterion.type === "maximumPopulation") {
    const leastPopulation = criterion.type === "minimumPopulation" ? 40 : 0;
    return Number.isInteger(criterion.amount) && criterion.amount % 40 === 0 && criterion.amount >= leastPopulation;
  }
  if (criterion.type === "minimumHapiness") return Number.isInteger(criterion.amount) && criterion.amount >= 1;
  return ["minimumExport", "maximumExport", "minimumImport", "maximumImport"].includes(criterion.type)
    && !["Care", "Hapiness", "ImportExport"].includes(criterion.resourceName!)
    && Number.isInteger(criterion.amount) && criterion.amount >= 5 && criterion.amount <= 50;
}

// The mandates stand in the lower half of the window, below what the whole planet moves.
test("lists the mandates in the lower half of the window", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12 }] },
    { number: 2, owner: null, criteria: [{ type: "maximumPollution", amount: 60 }] },
  ])));
  await page.goto("/?test=true");

  const mandatePanel = await page.locator("#mandate-panel").evaluate(panel => ({
    isInLowerHalf: panel.getBoundingClientRect().top >= window.innerHeight / 2,
    items: [...panel.querySelectorAll(".mandate-item .mandate-number")].map(mandateNumber => mandateNumber.textContent),
  }));
  expect(mandatePanel).toEqual({ isInLowerHalf: true, items: ["1", "2"] });
});

test("lists only the mandates nobody has claimed", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: "Ana", criteria: [] },
    { number: 2, owner: null, criteria: [] },
  ])));

  await page.goto("/?test=true");

  expect(await page.locator("#mandate-panel .mandate-number").evaluateAll(mandateNumbers => mandateNumbers.map(mandateNumber => mandateNumber.textContent)))
    .toEqual(["2"]);
});

// A mandate is shown in short: its number, then every criterion as whether it is about exports or
// imports, the resource and the amount.
test("shows a mandate as its number followed by what it asks for in short", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    {
      number: 3,
      owner: null,
      criteria: [
        { type: "minimumExport", resourceName: "Wood", amount: 12 },
        { type: "maximumImport", resourceName: "Water", amount: 7 },
      ],
    },
  ])));

  await page.goto("/?test=true");

  await expect(page.locator("#mandate-panel .mandate-item")).toHaveScreenshot("mandate-item.png", { maxDiffPixelRatio: 0 });
});

// The pictures of a criterion say what they stand for on hovering them.
test("names the direction and the resource of a mandate's criteria on hovering them", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    {
      number: 3,
      owner: null,
      criteria: [
        { type: "minimumExport", resourceName: "Wood", amount: 12 },
        { type: "maximumImport", resourceName: "Water", amount: 7 },
      ],
    },
  ])));

  await page.goto("/?test=true");

  expect(await page.locator("#mandate-panel .mandate-criterion").evaluateAll(criteria => criteria.map(criterion => ({
    direction: criterion.querySelector<HTMLElement>(".mandate-criterion-direction")!.dataset.title,
    resource: criterion.querySelector<HTMLElement>(".mandate-criterion-resource")!.dataset.title,
    amount: criterion.querySelector(".mandate-criterion-amount")!.textContent,
  })))).toEqual([
    { direction: "Export", resource: "Wood", amount: "≥ 12" },
    { direction: "Import", resource: "Water", amount: "≤ 7" },
  ]);
});


// While there are no mandates at all, fifty are made at once, owned by nobody.
test("fills the pool with fifty mandates while there are none", async ({ page }) => {
  await page.goto("/?test=true");

  await fillMandatePoolNow(page);

  const mandates = await getStoredMandates(page);
  expect(mandates.map((mandate: { number: number; owner: string | null }) => ({ number: mandate.number, owner: mandate.owner })))
    .toEqual(Array.from({ length: 50 }, (_, index) => ({ number: index + 1, owner: null })));
});

// Mandates the player has claimed are not waiting in the pool, so beside the 2 waiting, 48 more are
// made, numbered on from the 3 there already are.
test("fills the pool up to fifty mandates waiting to be claimed", async ({ page }) => {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: currentPlayer, criteria: [] },
    { number: 2, owner: null, criteria: [] },
    { number: 3, owner: null, criteria: [] },
  ])), CURRENT_PLAYER);
  await page.goto("/?test=true");

  await fillMandatePoolNow(page);

  const mandates: { number: number; owner: string | null }[] = await getStoredMandates(page);
  expect({
    waiting: mandates.filter(mandate => mandate.owner === null).length,
    lastNumber: mandates[mandates.length - 1]!.number,
  }).toEqual({ waiting: 50, lastNumber: 51 });
});

test("makes no mandates while fifty are waiting to be claimed", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify(
    Array.from({ length: 50 }, (_, index) => ({ number: index + 1, owner: null, criteria: [] }))
  )));
  await page.goto("/?test=true");

  expect(await fillMandatePoolNow(page)).toEqual(false);
});

function fillMandatePoolNow(page: Page) {
  return page.evaluate(() => (window as unknown as { fillMandatePool: () => boolean }).fillMandatePool());
}

function createMandateNow(page: Page) {
  return page.evaluate(() => (window as unknown as { createNewMandate: () => void }).createNewMandate());
}

function getStoredMandates(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("mandates")!));
}

test("stops making sektors while fifty unclaimed ones are waiting", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem(
    "sektors", JSON.stringify(Array.from({ length: 50 }, (_, index) => ({ id: `waiting${index}`, name: null, owner: null })))
  ));
  await page.goto("/?test=true");

  expect(await createSektorNow(page)).toEqual(false);
});

test("purges every sektor and mandate there is when PURGE is clicked", async ({ page }) => {
  await page.goto("/?test=true");
  await createSektorNow(page);
  await createMandateNow(page);

  await Promise.all([
    page.waitForEvent("load"),
    page.locator("#purge-button").click(),
  ]);

  const storage = await page.evaluate(() => ({
    sektors: localStorage.getItem("sektors"),
    sektorDataKeys: Object.keys(localStorage).filter(key => key.startsWith("sektor_")),
    mandates: localStorage.getItem("mandates"),
    rows: document.querySelectorAll(".sektor-list-item").length,
    players: document.querySelectorAll(".leaderboard-item").length,
  }));

  expect(storage).toEqual({ sektors: "[]", sektorDataKeys: [], mandates: null, rows: 0, players: 0 });
});

// Jinn🐞's sektors outlive a purge, with what stands in them; everybody else's go.
test("spares the sektors of Jinn🐞 when PURGE is clicked", async ({ page }) => {
  await page.goto("/?test=true");
  await page.evaluate(() => {
    localStorage.setItem("sektors", JSON.stringify([
      { id: "kept", name: "Kept", owner: "Jinn🐞", location: { ring: 40, index: 10 } },
      { id: "gone", name: "Gone", owner: "Ana", location: { ring: 41, index: 11 } },
      { id: "free", name: null, owner: null, location: { ring: 42, index: 12 } },
    ]));
    for (const sektorId of ["kept", "gone", "free"]) localStorage.setItem(`sektor_${sektorId}`, JSON.stringify({ locationProperties: {}, buildings: [] }));
  });

  await Promise.all([
    page.waitForEvent("load"),
    page.locator("#purge-button").click(),
  ]);

  const storage = await page.evaluate(() => ({
    sektorIds: (JSON.parse(localStorage.getItem("sektors")!) as { id: string }[]).map(sektor => sektor.id),
    sektorDataKeys: Object.keys(localStorage).filter(key => key.startsWith("sektor_")),
  }));

  expect(storage).toEqual({ sektorIds: ["kept"], sektorDataKeys: ["sektor_kept"] });
});

test("shows the purge button on the list page", async ({ page }) => {
  await page.goto("/?test=true");

  await expect(page.locator("#purge-button")).toHaveScreenshot("purge-button.png", { maxDiffPixelRatio: 0 });
});
