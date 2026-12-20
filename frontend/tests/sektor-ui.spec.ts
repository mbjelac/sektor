import { Page } from "@playwright/test";
import { test, expect, setup, expectScreenshot, expectMapScreenshot, MIDDLE_OF_MAP, placeHub } from "./test-utils";

setup();

// The one picture of the whole page, which shows where the panels stand around the map. Everything
// else is looked at on its own, so that a change to one of them leaves the others' pictures alone.
test("lays out the panels around the map", async ({ page }) => {
  await expectScreenshot(page, "sektor-page", "body");
});

test("renders empty grid of floors", async ({ page }) => {
  await expectMapScreenshot(page, "empty-grid");
});

// A building needing a higher level than the player is on is not shown in their toolbar, while every
// building needing none is. TestTower needs level 3.
test("hides a building needing a higher level than the player is on", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  expect(await getBuildingVisibility(page, ["TestTower", "TestHouse"]))
    .toEqual([{ name: "TestTower", isShown: false }, { name: "TestHouse", isShown: true }]);
});

// Once the player has reached level 3, which TestTower needs, it is shown in their toolbar.
test("shows a building once the player is on the level it needs", async ({ page }) => {
  await storeReachedLevel(page, 3);
  await page.reload();
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  expect(await getBuildingVisibility(page, ["TestTower"])).toEqual([{ name: "TestTower", isShown: true }]);
});

// The player's level is the highest they ever reached, so a level stored for them is the one they are
// on, whatever they score.
async function storeReachedLevel(page: Page, level: number) {
  await page.evaluate(reachedLevel => localStorage.setItem("reachedLevels", JSON.stringify({ Tester: reachedLevel })), level);
}

// Alpha is the player's, who has reached a level already, and Bob's Beta brings in 2 Wood for every
// refinery in it. The processor's 3 Wood, sent out once it is put up beside a hub, cover what Bob
// brings in, less the 2 Food it brings in itself: 1 point with one refinery, which reaches level 2 of
// the test levels, and 2 points with two, which reaches level 3.
async function storeWoodNeededByOtherPlayer(page: Page, reachedLevel: number, refineryCount: number) {
  await page.evaluate(([level, count]) => {
    const emptyGrid = Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => 0));
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: "Tester" }, { id: "Beta", name: "Beta", owner: "Bob" }]));
    localStorage.setItem("sektor_Beta", JSON.stringify({
      locationProperties: { soil: emptyGrid, groundwater: emptyGrid, ore: emptyGrid, insolation: emptyGrid, wind: emptyGrid },
      buildings: [
        { type: "TestHub", location: { x: 0, y: 0 } },
        ...Array.from({ length: count }, (_, index) => ({ type: "TestRefinery", location: { x: 3 + 2 * index, y: 5 } })),
      ],
    }));
    localStorage.setItem("reachedLevels", JSON.stringify({ Tester: level }));
  }, [reachedLevel, refineryCount]);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
}

// On level 2, the processor's points take the player to level 3, which TestTower needs: the toolbar
// shows it as available at once, and the level panel opens to show it, with no notification.
test("opens the level panel when a level is reached on the map", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  expect({
    notificationCount: await page.locator(".notification").count(),
    dialogCount: await page.locator("#level-panel").count(),
    towerShown: await page.locator('.building-item[data-building-name="TestTower"]').isVisible(),
  }).toEqual({
    notificationCount: 0,
    dialogCount: 1,
    towerShown: true,
  });
});

// The level panel is titled by the level reached, and shows what it unlocked.
// TestTower is the first of the buildings level 3 unlocks.
test("shows the level reached and the buildings it unlocked", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  expect({
    title: await page.locator("#level-panel .dialog-title").textContent(),
    firstBuilding: await page.locator("#level-panel .level-panel-item").first().evaluate(item => ({
      type: item.querySelector(".level-panel-type")!.textContent,
      name: item.querySelector(".level-panel-name")!.textContent,
      tags: [...item.querySelectorAll(".level-panel-tag-name")].map(tagName => tagName.textContent),
      outputLabel: item.querySelector(".level-panel-outputs-label")!.textContent,
      outputs: [...item.querySelectorAll(".level-panel-output")].map(output => output.textContent),
    })),
  }).toEqual({
    title: "Level 3",
    firstBuilding: { type: "Building", name: "TestTower", tags: ["Food"], outputLabel: "Produces:", outputs: ["🛠️ Work"] },
  });
});

test("shows the buildings unlocked by a level reached on the map", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  await waitForLevelPanelPictures(page);
  await expectScreenshot(page, "level-panel", "#level-panel");
});

// The resources a building unlocked makes are set 20 px apart and wrap onto the next line, each picture
// staying with its name.
test("spaces the resources a building unlocked makes apart, wrapping each whole", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  expect(await page.locator("#level-panel .level-panel-outputs").first().evaluate(outputs => ({
    gap: getComputedStyle(outputs).columnGap,
    wrap: getComputedStyle(outputs).flexWrap,
    outputWhiteSpace: getComputedStyle(outputs.firstElementChild!).whiteSpace,
  }))).toEqual({ gap: "20px", wrap: "wrap", outputWhiteSpace: "nowrap" });
});

// Level 3 unlocks TestTower, which makes 1 resource, and TestPress and TestFoundry, which make 3 and 5.
// TestFoundry has two tags, each with its icon, set apart. The tundra and taiga biome types come after
// them.
test("shows several buildings unlocked at once, each with all the resources it makes", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  await waitForLevelPanelPictures(page);
  await expectScreenshot(page, "level-panel-several", "#level-panel");
});

// On level 1, the processor's point takes the player to level 2, which unlocks no building, but opens
// the forest and jungle biome types, each told with what it is like.
test("shows the biome types unlocked by a level reached on the map", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 1, 1);
  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  expect({
    title: await page.locator("#level-panel .dialog-title").textContent(),
    items: await page.locator("#level-panel .level-panel-item").evaluateAll(items => items.map(item => ({
      type: item.querySelector(".level-panel-type")!.textContent,
      icon: item.querySelector(".level-panel-image")!.textContent,
      name: item.querySelector(".level-panel-name")!.textContent,
      description: item.querySelector(".level-panel-biome-description")!.textContent,
    }))),
  }).toEqual({
    title: "Level 2",
    items: [
      { type: "Biome", icon: "🌳", name: "Forest", description: "Shady. Lots of trees." },
      { type: "Biome", icon: "🌴", name: "Jungle", description: "Wet. Dense trees." },
    ],
  });
});

test("shows a biome type unlocked by its picture where a building's would be, and its name", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 1, 1);
  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  await waitForLevelPanelPictures(page);
  await expectScreenshot(page, "level-panel-biomes", "#level-panel");
});

// Level 3 unlocks TestTower, TestPress and TestFoundry, and after them the tundra and taiga biome
// types.
test("shows the biome types unlocked after the buildings unlocked", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  expect(await page.locator("#level-panel .level-panel-name").allTextContents())
    .toEqual(["TestTower", "TestPress", "TestFoundry", "Tundra", "Taiga"]);
});

test("closes the level panel when Close is clicked", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  await page.locator("#level-panel-close-button").click();

  expect(await page.locator("#level-panel").count()).toEqual(0);
});

// Level 3 reached, the panel offers the level below it, and none above, which the player is not on yet.
test("offers only the level below the level reached", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  expect(await getLevelPanelHeader(page)).toEqual({ title: "Level 3", hasPreviousArrow: true, hasNextArrow: false });
});

// Level 2 unlocks no building, but opens the forest and jungle biome types, and both levels around it
// are offered.
test("shows the level below and what it unlocked when the left arrow is clicked", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  await page.locator("#level-panel-previous-level-button").click();

  expect({
    header: await getLevelPanelHeader(page),
    names: await page.locator("#level-panel .level-panel-name").allTextContents(),
  }).toEqual({
    header: { title: "Level 2", hasPreviousArrow: true, hasNextArrow: true },
    names: ["Forest", "Jungle"],
  });
});

test("sets the arrows either side of the level title", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  await page.locator("#level-panel-previous-level-button").click();

  await expectScreenshot(page, "level-panel-arrows", ".level-panel-header");
});

test("offers no level below the first", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  await page.locator("#level-panel-previous-level-button").click();
  await page.locator("#level-panel-previous-level-button").click();

  expect(await getLevelPanelHeader(page)).toEqual({ title: "Level 1", hasPreviousArrow: false, hasNextArrow: true });
});

// Going back up to the level the player is on shows what it unlocked again, and offers no level above.
test("shows the level above when the right arrow is clicked, up to the level the player is on", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 2, 2);
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");
  await page.locator("#level-panel-previous-level-button").click();

  await page.locator("#level-panel-next-level-button").click();

  expect({
    header: await getLevelPanelHeader(page),
    names: await page.locator("#level-panel .level-panel-name").allTextContents(),
  }).toEqual({
    header: { title: "Level 3", hasPreviousArrow: true, hasNextArrow: false },
    names: ["TestTower", "TestPress", "TestFoundry", "Tundra", "Taiga"],
  });
});

// Whoever is on a level may look at it again by clicking it, in the top right corner, which opens the
// level panel on the level they are on, rather than the score analysis.
test("opens the level panel on the level the player is on when their level is clicked", async ({ page }) => {
  await storeReachedLevel(page, 3);
  await page.reload();
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.locator("#player-level").click();

  expect({
    header: await getLevelPanelHeader(page),
    scoreAnalysisCount: await page.locator("#score-analysis-panel").count(),
  }).toEqual({
    header: { title: "Level 3", hasPreviousArrow: true, hasNextArrow: false },
    scoreAnalysisCount: 0,
  });
});

// The pictures of the buildings a level unlocked are drawn once the level is shown.
async function waitForLevelPanelPictures(page: Page) {
  await page.locator('#level-panel .level-panel-list[data-thumbnails-drawn="true"]').waitFor({ timeout: 5000 });
}

async function getLevelPanelHeader(page: Page) {
  return {
    title: await page.locator("#level-panel .dialog-title").textContent(),
    hasPreviousArrow: await page.locator("#level-panel-previous-level-button").count() === 1,
    hasNextArrow: await page.locator("#level-panel-next-level-button").count() === 1,
  };
}

// On level 3 already, the processor's points reach no higher level, so nothing is shown.
test("shows nothing when the score changed on the map reaches no higher level", async ({ page }) => {
  await storeWoodNeededByOtherPlayer(page, 3, 2);
  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  expect({
    notificationCount: await page.locator(".notification").count(),
    dialogCount: await page.locator("#level-panel").count(),
  }).toEqual({ notificationCount: 0, dialogCount: 0 });
});

// Whether each building named is shown in the toolbar. All of them have the tag the toolbar opens on.
function getBuildingVisibility(page: Page, buildingNames: string[]) {
  return page.evaluate(names => names.map(name => ({
    name,
    isShown: !document.querySelector<HTMLElement>(`.building-item[data-building-name="${name}"]`)!.hidden,
  })), buildingNames);
}

test("highlights selected building in toolbar", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  await expectScreenshot(page, "building-selected", "#toolbar");
});

test("highlights the selected destruction tool in red", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="Destroy"]').click();
  await page.waitForTimeout(100);
  await expectScreenshot(page, "destruction-tool-selected", "#toolbar");
});

test("removes highlight when selected building is clicked again", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  await expectScreenshot(page, "building-deselected", "#toolbar");
});

test("displays an icon for every building tag in a column beside the buildings in the toolbar", async ({ page }) => {
  await expectScreenshot(page, "building-tags", "#construction-panel");
});

test("tells the capitalized name of a building tag on hovering its icon", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  const tagTooltips = await page.locator(".building-tag").evaluateAll(
    tagButtons => tagButtons.slice(0, 3).map(tagButton => (tagButton as HTMLElement).dataset.title),
  );

  expect(tagTooltips).toEqual(["Food", "Water", "People"]);
});

test("displays a clicked building tag as selected", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-tag[data-building-tag="water"]').click();
  await expectScreenshot(page, "building-tag-selected", "#building-tag-filter");
});

test("deselects the other building tag when a building tag is clicked", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-tag[data-building-tag="industry"]').click();
  await page.locator('.building-tag[data-building-tag="water"]').click();
  await expectScreenshot(page, "building-tag-reselected", "#building-tag-filter");
});

test("displays only buildings having the selected building tag", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-tag[data-building-tag="industry"]').click();
  await page.locator('.building-tag[data-building-tag="water"]').click();

  const shownBuildingNames = await page.locator('.building-item:not([hidden])').evaluateAll(
    buildingItems => buildingItems.map(buildingItem => (buildingItem as HTMLElement).dataset.buildingName),
  );

  expect(shownBuildingNames).toEqual(["Destroy", "TestFactory"]);
});

test("displays the destruction tool above the buildings having a selected building tag", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-tag[data-building-tag="industry"]').click();
  await expectScreenshot(page, "building-tag-filtered", "#construction-panel");
});

// TestTower has the tag too, but needs mandates the player has not completed.
test("selects the first building tag at the start, displaying only buildings having it", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  const selectedBuildingTags = await page.locator('.building-tag.selected').evaluateAll(
    tagButtons => tagButtons.map(tagButton => (tagButton as HTMLElement).dataset.buildingTag),
  );
  const shownBuildingNames = await page.locator('.building-item:not([hidden])').evaluateAll(
    buildingItems => buildingItems.map(buildingItem => (buildingItem as HTMLElement).dataset.buildingName),
  );

  expect({ selectedBuildingTags, shownBuildingNames }).toEqual({
    selectedBuildingTags: ["food"],
    shownBuildingNames: ["Destroy", "TestFactory", "TestMine", "TestHouse", "TestProcessor", "TestRefinery", "TestWorkshop", "TestClinic", "TestCarer", "TestReactor", "TestHabitat", "TestHub", "TestKiln"],
  });
});

test("renders building on floor after placement", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  // Click on center of the canvas (should hit a floor tile near the middle of the grid)
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);
  await expectMapScreenshot(page, "building-placed", MIDDLE_OF_MAP);
});

test("puts the tool down after placement, leaving the new building selected on the map", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);

  expect({
    selectedTools: await getSelectedToolNames(page),
    buildingPanelShown: await page.locator("#building-panel").isVisible(),
  }).toEqual({ selectedTools: [], buildingPanelShown: true });
});

test("keeps the tool in hand while SHIFT is held, so several of the same building can be placed", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  const centerX = box!.width / 2;
  const centerY = box!.height / 2;

  // Place two buildings with a single toolbar selection
  await canvas.click({ position: { x: centerX - 60, y: centerY - 20 }, modifiers: ["Shift"] });
  await page.waitForTimeout(200);
  await canvas.click({ position: { x: centerX + 60, y: centerY - 20 }, modifiers: ["Shift"] });
  await page.waitForTimeout(200);

  expect({
    selectedTools: await getSelectedToolNames(page),
    buildings: await page.locator('#sektor-stats .sektor-stat:has([data-title="Buildings"]) .sektor-stat-value').textContent(),
  }).toEqual({ selectedTools: ["TestFactory"], buildings: "2 %" });
});

// The stats of the sektor stand beside its name, so that a player building on it sees how far along
// it is.
test("shows the stats of the sektor beside its name", async ({ page }) => {
  await placeHub(page);
  await placeOneBuilding(page);

  await expectScreenshot(page, "sektor-stats", "#sektor-stats");
});

test("names every stat beside the sektor name by its tooltip", async ({ page }) => {
  await placeHub(page);
  await placeOneBuilding(page);

  const stats = await page.locator("#sektor-stats .sektor-stat").evaluateAll(stats => stats.map(stat => ({
    tooltip: stat.querySelector(".sektor-stat-icon")!.getAttribute("data-title"),
    value: stat.querySelector(".sektor-stat-value")!.textContent,
  })));

  expect(stats).toEqual([
    { tooltip: "Buildings", value: "2 %" },
    { tooltip: "Hapiness", value: "0 / 0 (0 %)" },
    { tooltip: "Deforestation", value: "0 / 0 (0 %)" },
  ]);
});

async function placeOneBuilding(page: Page) {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);
}

// TestMine is the building which asks for no floor of its own. It goes up on the corner tile
// nearest the viewer, where the sides of its floor are in plain sight rather than hidden behind
// the floors in front of them.
test("draws only the wireframe of the floor under a building which shows no floor", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await page.locator('.building-item[data-building-name="TestMine"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height - 90 } });
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "floor-wireframe-under-building", { x: 540, y: 530, width: 200, height: 150 });
});

test("displays the location property overlay while a building affected by it is selected", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  // TestMine's output is affected by ore
  await page.locator('.building-item[data-building-name="TestMine"]').click();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "property-overlay");
});

test("hides the location property overlay when the building is deselected", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestMine"]').click();
  await page.waitForTimeout(200);

  await page.locator('.building-item[data-building-name="TestMine"]').click();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "property-overlay-hidden");
});

test("displays no location property overlay for a building affected by soil", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  // TestFactory's output is affected by soil, which the floors themselves already show
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "property-overlay-soil");
});

test("displays no location property overlay for a building without a location property", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  // TestHouse's output is not affected by any location property
  await page.locator('.building-item[data-building-name="TestHouse"]').click();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "property-overlay-none");
});

test("displays the location property overlay for the property selected in the geography panel", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.locator('.property-toggle[data-property="insolation"]').click();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "property-overlay-selected-in-panel");
});

test("displays no location property overlay when soil is selected in the geography panel", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.property-toggle[data-property="insolation"]').click();
  await page.waitForTimeout(200);

  await page.locator('.property-toggle[data-property="soil"]').click();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "property-overlay-soil-selected-in-panel");
});

// TestSmokestack fouls the ground two squares around it, the most right beside it.
test("displays the pollution overlay by how much of every location is fouled", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-tag[data-building-tag="industry"]').click();
  await placeHub(page);
  await placeBuilding(page, "TestSmokestack");

  await page.locator('.property-toggle[data-property="pollution"]').click();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "property-overlay-pollution", MIDDLE_OF_MAP);
});

// The mine stands right beside TestSmokestack, on ground fouled 40 %, so its soil and groundwater
// are shown as what is left of them beside what the ground held.
test("displays the pollution of a location in the building panel as a percentage, and what it spoils", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-tag[data-building-tag="industry"]').click();
  await placeHub(page);
  await placeBuilding(page, "TestSmokestack");

  await placeBuildingAtOffset(page, "TestMine", -60);

  await expectScreenshot(page, "building-panel-polluted-location", "#building-panel");
});

// TestFactory makes its food out of soil, which the ground TestSmokestack fouls beside it spoils.
async function placeFactoryBesideSmokestack(page: Page) {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-tag[data-building-tag="industry"]').click();
  await placeBuilding(page, "TestSmokestack");
  await page.locator('.building-tag[data-building-tag="food"]').click();
  await placeBuildingAtOffset(page, "TestFactory", -60);
}

test("shows the warning sign of a building whose output pollution has decreased when the eye button of the pollution message is clicked", async ({ page }) => {
  await placeHub(page);
  await placeFactoryBesideSmokestack(page);

  await page.locator("#show-pollution-button").click();

  await expectMapScreenshot(page, "output-decreased-by-pollution", MIDDLE_OF_MAP);
});

test("warns in the building panel about output decreased by pollution", async ({ page }) => {
  await placeHub(page);
  await placeFactoryBesideSmokestack(page);

  await expectScreenshot(page, "output-decreased-by-pollution-warning", "#building-panel");
});

test("warns that citizens are complaining about pollution once a building's output is decreased by it", async ({ page }) => {
  await placeHub(page);
  await placeFactoryBesideSmokestack(page);

  await expectScreenshot(page, "pollution-message", "#pollution-message");
});

test("switches geography to pollution when the eye next to the pollution message is clicked", async ({ page }) => {
  await placeHub(page);
  await placeFactoryBesideSmokestack(page);

  await page.locator("#show-pollution-button").click();

  expect(await getSelectedGeographyProperties(page)).toEqual(["pollution"]);
});

// Without a hub nothing is carried in, so the factory is disabled for exceeding the import capacity.
test("selects the transport tag in the toolbar when the transport hubs in the import capacity message are clicked", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeBuilding(page, "TestFactory");

  await page.locator("#import-capacity-message .message-link").click();

  const selectedBuildingTags = await page.locator(".building-tag.selected").evaluateAll(
    tagButtons => tagButtons.map(tagButton => (tagButton as HTMLElement).dataset.buildingTag),
  );
  expect(selectedBuildingTags).toEqual(["transport"]);
});

// Without a hub nothing is carried in, so the factory is disabled, which both the message of buildings
// not functioning and that of the import capacity exceeded tell of.
test("shows the warning signs of the disabled buildings for 3 seconds when the eye button of a message telling of them is clicked", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeBuilding(page, "TestFactory");

  const shownWarningSigns: Record<string, number> = { "before clicking": await page.locator(".warning-sign").count() };
  for (const buttonId of ["#show-disabled-buildings-button", "#show-import-capacity-button"]) {
    await page.locator(buttonId).click();
    await page.waitForTimeout(100);
    shownWarningSigns[buttonId] = await page.locator(".warning-sign").count();
    await page.waitForTimeout(3000);
    shownWarningSigns[`${buttonId} 3 seconds later`] = await page.locator(".warning-sign").count();
  }

  expect(shownWarningSigns).toEqual({
    "before clicking": 0,
    "#show-disabled-buildings-button": 1,
    "#show-disabled-buildings-button 3 seconds later": 0,
    "#show-import-capacity-button": 1,
    "#show-import-capacity-button 3 seconds later": 0,
  });
});

test("shows the warning signs of the buildings pollution makes give less for 3 seconds when the eye button of the pollution message is clicked", async ({ page }) => {
  await placeHub(page);
  await placeFactoryBesideSmokestack(page);
  const shownBeforeClicking = await page.locator(".warning-sign").count();

  await page.locator("#show-pollution-button").click();
  await page.waitForTimeout(100);
  const shownAfterClicking = await page.locator(".warning-sign").count();
  await page.waitForTimeout(3000);

  expect({
    shownBeforeClicking,
    shownAfterClicking,
    shown3SecondsLater: await page.locator(".warning-sign").count(),
  }).toEqual({
    shownBeforeClicking: 0,
    shownAfterClicking: 1,
    shown3SecondsLater: 0,
  });
});

// The names of the properties selected in the geography panel.
function getSelectedGeographyProperties(page: Page) {
  return page.locator(".property-toggle.selected").evaluateAll(
    propertyToggles => propertyToggles.map(propertyToggle => (propertyToggle as HTMLElement).dataset.property),
  );
}

// The smokestack fouls the ground around it, but nothing standing there gives any less for it.
test("says nothing of pollution while no building's output is decreased by it", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-tag[data-building-tag="industry"]').click();
  await placeHub(page);
  await placeBuilding(page, "TestSmokestack");

  expect(await page.locator("#pollution-message").count()).toEqual(0);
});

// TestPurifier's water is marked as affected by pollution, so beside TestSmokestack, on ground
// fouled 40 %, it makes 7 * (100 % - 40 %) = 4.2, rounded to 4.
async function placePurifierBesideSmokestack(page: Page) {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-tag[data-building-tag="industry"]').click();
  await placeBuilding(page, "TestSmokestack");
  await placeBuildingAtOffset(page, "TestPurifier", -60);
}

test("shows the warning sign of a building whose output pollution affects when the eye button of the pollution message is clicked", async ({ page }) => {
  await placeHub(page);
  await placePurifierBesideSmokestack(page);

  await page.locator("#show-pollution-button").click();

  await expectMapScreenshot(page, "output-affected-by-pollution", MIDDLE_OF_MAP);
});

test("displays an output pollution affects in the building panel as what is left of it beside its whole amount", async ({ page }) => {
  await placeHub(page);
  await placePurifierBesideSmokestack(page);

  await expectScreenshot(page, "output-affected-by-pollution-panel", "#building-panel");
});

test("deselects the building in the toolbar when clicked outside of the map", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();

  // Click a canvas spot outside the grid of floors
  await canvas.click({ position: { x: box!.width - 20, y: box!.height - 20 } });
  await page.waitForTimeout(200);

  expect(await getSelectedToolNames(page)).toEqual([]);
});

// The names of the tools held in the toolbar, the destruction tool among them.
function getSelectedToolNames(page: Page) {
  return page.locator(".building-item.selected").evaluateAll(
    buildingItems => buildingItems.map(buildingItem => (buildingItem as HTMLElement).dataset.buildingName),
  );
}

test("displays building panel with few inputs", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await page.locator('.building-item[data-building-name="TestMine"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);
  await expectScreenshot(page, "building-panel-small", "#building-panel");
});

test("displays building panel with many inputs", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await page.locator('.building-item[data-building-name="TestRefinery"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);
  await expectScreenshot(page, "building-panel-large", "#building-panel");
});

test("displays building panel with an output named after a location property", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "SolarFarm",
      code: "box s(30,30,30) t(0,0,0) c(#4488cc)",
      buildingFunctions: [{
        buildingFunction: {
          inputs: [{ name: "Work", value: 2 }],
          outputs: [{ name: "Energy", locationProperty: "insolation" }],
        },
        outputAmounts: [{ name: "Energy", value: 4 }],
      }],
      locationProperties: { soil: 2, groundwater: 3, ore: 0, insolation: 4, wind: 1 },
      floorColor: [200, 200, 100],
      location: { x: 0, y: 0 },
    });
  });

  await expectScreenshot(page, "building-panel-location-property-output", "#building-panel");
});

test("displays building panel with an output producing a fraction of a location property", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Orchard",
      code: "box s(30,30,30) t(0,0,0) c(#669944)",
      buildingFunctions: [{
        buildingFunction: {
          inputs: [{ name: "Water", value: 1 }],
          outputs: [{ name: "Food", locationProperty: "soil", locationPropertyDivisor: 4 }],
        },
        outputAmounts: [{ name: "Food", value: 3 }],
      }],
      locationProperties: { soil: 11, groundwater: 3, ore: 0, insolation: 4, wind: 1 },
      floorColor: [200, 200, 100],
      location: { x: 0, y: 0 },
    });
  });

  await expectScreenshot(page, "building-panel-location-property-fraction-output", "#building-panel");
});

test("displays building panel with an output named after a location property the location has none of", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "SolarFarm",
      code: "box s(30,30,30) t(0,0,0) c(#4488cc)",
      buildingFunctions: [{
        buildingFunction: {
          inputs: [{ name: "Work", value: 2 }],
          outputs: [{ name: "Energy", locationProperty: "insolation" }],
        },
        outputAmounts: [{ name: "Energy", value: 0 }],
      }],
      locationProperties: { soil: 2, groundwater: 3, ore: 0, insolation: 0, wind: 1 },
      floorColor: [200, 200, 100],
      location: { x: 0, y: 0 },
    });
  });

  await expectScreenshot(page, "building-panel-empty-location-property-output", "#building-panel");
});

test("displays building panel with an output produced in a written amount", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Warehouse",
      code: "box s(30,30,30) t(0,0,0) c(#888888)",
      buildingFunctions: [{
        buildingFunction: {
          inputs: [{ name: "Wood", value: 3 }],
          outputs: [{ name: "Goods", value: 4 }],
        },
        outputAmounts: [{ name: "Goods", value: 4 }],
      }],
      locationProperties: { soil: 2, groundwater: 3, ore: 0, insolation: 4, wind: 1 },
      floorColor: [200, 200, 100],
      location: { x: 0, y: 0 },
    });
  });

  await expectScreenshot(page, "building-panel-written-amount-output", "#building-panel");
});

// A Workshop making Tools of Ore, and of Wood in a function of its own, which is starved.
async function showWorkshopPanel(page: Page) {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Workshop",
      code: "box s(30,30,30) t(0,0,0) c(#888888)",
      buildingFunctions: [
        {
          buildingFunction: {
            name: "Tool making",
            inputs: [{ name: "Ore", value: 4 }],
            outputs: [{ name: "Tools", value: 2 }],
          },
          outputAmounts: [{ name: "Tools", value: 2 }],
        },
        {
          buildingFunction: {
            name: "Carving",
            inputs: [{ name: "Wood", value: 3 }],
            outputs: [{ name: "Tools", value: 3 }],
          },
          outputAmounts: [{ name: "Tools", value: 3 }],
          starved: true,
        },
      ],
      locationProperties: { soil: 2, groundwater: 3, ore: 0, insolation: 4, wind: 1 },
      floorColor: [200, 200, 100],
      location: { x: 0, y: 0 },
    });
  });
}

// Whether every function of the open building is expanded.
async function functionsExpanded(page: Page): Promise<boolean[]> {
  return page.locator("#building-panel .bf-function-block").evaluateAll(functionBlocks => functionBlocks.map(functionBlock =>
    !functionBlock.classList.contains("bf-function-collapsed")
  ));
}

// The mouse is moved off the header clicked, so the header is not lit up as pointed at afterwards.
async function clickFunctionHeader(page: Page, functionIndex: number) {
  await page.locator(`#building-panel .bf-function-block[data-function-index="${functionIndex}"] .bf-function-name`).click();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(100);
}

test("displays building panel with several building functions collapsed", async ({ page }) => {
  await showWorkshopPanel(page);

  await expectScreenshot(page, "building-panel-several-functions-collapsed", "#building-panel");
});

test("displays building panel with several building functions expanded", async ({ page }) => {
  await showWorkshopPanel(page);
  await clickFunctionHeader(page, 0);
  await clickFunctionHeader(page, 1);

  await expectScreenshot(page, "building-panel-several-functions", "#building-panel");
});

// The starved warnings of the functions of the building panel, as what they tell when pointed at.
function starvationWarningTooltips(page: Page): Promise<string[]> {
  return page.locator("#building-panel .bf-function-warning").evaluateAll(warnings => warnings.map(warning =>
    warning.getAttribute("data-title") ?? ""
  ));
}

test("tells a function starved of a local resource apart from one of a building over its import capacity", async ({ page }) => {
  await showWorkshopPanel(page);
  const ofStarvedFunction = await starvationWarningTooltips(page);
  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Workshop",
      code: "box s(30,30,30) t(0,0,0) c(#888888)",
      buildingFunctions: [
        { buildingFunction: { name: "Tool making", inputs: [{ name: "Ore", value: 4 }], outputs: [{ name: "Tools", value: 2 }] } },
        { buildingFunction: { name: "Carving", inputs: [{ name: "Wood", value: 3 }], outputs: [{ name: "Tools", value: 3 }] } },
      ],
      disabled: true,
      floorColor: [200, 200, 100],
      location: { x: 1, y: 0 },
    });
  });
  const ofDisabledBuilding = await starvationWarningTooltips(page);

  expect({ ofStarvedFunction, ofDisabledBuilding }).toEqual({
    ofStarvedFunction: ["Not enough local resources"],
    ofDisabledBuilding: ["Exceeded import capacity", "Exceeded import capacity"],
  });
});

// Every input of the building panel, with its amount and what the warning after the amount tells
// when pointed at, if it has one.
function inputAmounts(page: Page): Promise<{ amount: string, warning: string | null }[]> {
  return page.locator("#building-panel .bf-inputs-amount").evaluateAll(amountCells => amountCells.map(amountCell => ({
    amount: amountCell.textContent ?? "",
    warning: amountCell.querySelector(".bf-missing-input")?.getAttribute("data-title") ?? null,
  })));
}

// The Kiln is starved of Clay only: its Coal is not missing.
test("warns after the amount of every input a starved function is missing", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Kiln",
      code: "box s(30,30,30) t(0,0,0) c(#888888)",
      buildingFunctions: [{
        buildingFunction: { inputs: [{ name: "Clay", value: 2 }, { name: "Coal", value: 1 }], outputs: [{ name: "Bricks", value: 1 }] },
        starved: true,
        missingInputs: ["Clay"],
      }],
      floorColor: [200, 200, 100],
      location: { x: 0, y: 0 },
    });
  });

  expect(await inputAmounts(page)).toEqual([
    { amount: "2 ⚠️", warning: "Missing" },
    { amount: "1", warning: null },
  ]);
});

// What every function of the building panel is marked as in its header: working, starved or inactive.
function functionStatuses(page: Page): Promise<string[]> {
  return page.locator("#building-panel .bf-function-header").evaluateAll(headers => headers.map(header =>
    header.querySelector(".bf-function-working, .bf-function-warning, .bf-function-paused")?.textContent ?? ""
  ));
}

// Vases is done no times over, and would be starved were it done at all.
test("marks every running function of the building panel as working, and one done no times over as inactive", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Kiln",
      code: "box s(30,30,30) t(0,0,0) c(#888888)",
      buildingFunctions: [
        { buildingFunction: { name: "Firing", inputs: [{ name: "Clay", value: 1 }], outputs: [{ name: "Bricks", value: 1 }] } },
        { buildingFunction: { name: "Glazing", inputs: [{ name: "Clay", value: 1 }], outputs: [{ name: "Tiles", value: 1 }] }, starved: true },
        { buildingFunction: { name: "Pots", inputs: [{ name: "Clay", value: 1 }], outputs: [{ name: "Pots", value: 1 }] }, multiplier: 2 },
        { buildingFunction: { name: "Vases", inputs: [{ name: "Clay", value: 1 }], outputs: [{ name: "Vases", value: 1 }] }, multiplier: 0, starved: true },
      ],
      unusedPool: 1,
      floorColor: [200, 200, 100],
      location: { x: 0, y: 0 },
    });
  });

  expect(await functionStatuses(page)).toEqual(["✅ Working", "⚠️ Starved", "✅ Working", "⏸️ Inactive"]);
});

// A Habitat with Essentials, and Wellbeing with two functions without a name grouped under it, one
// of them starved.
async function showHabitatPanel(page: Page) {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Habitat",
      code: "box s(30,30,30) t(0,0,0) c(#888888)",
      buildingFunctions: [
        { buildingFunction: { name: "Essentials", inputs: [{ name: "Water", value: 2 }], outputs: [{ name: "Sewage", value: 2 }] } },
        { buildingFunction: { name: "Wellbeing", inputs: [{ name: "Culture", value: 1 }], outputs: [{ name: "Hapiness", value: 1 }] } },
        { buildingFunction: { inputs: [{ name: "Recreation", value: 1 }], outputs: [{ name: "Hapiness", value: 1 }] }, starved: true, missingInputs: ["Recreation"] },
        { buildingFunction: { inputs: [{ name: "Spirituality", value: 1 }], outputs: [{ name: "Hapiness", value: 1 }] } },
      ],
      floorColor: [200, 200, 100],
      location: { x: 0, y: 0 },
    });
  });
}

test("groups functions without a name under the named function before them, starved when any of them is", async ({ page }) => {
  await showHabitatPanel(page);

  expect(await functionStatuses(page)).toEqual(["✅ Working", "⚠️ Starved"]);
});

test("displays building panel with functions without a name grouped under a named one", async ({ page }) => {
  await showHabitatPanel(page);
  await clickFunctionHeader(page, 1);

  await expectScreenshot(page, "building-panel-grouped-functions", "#building-panel");
});

// Each working or starved mark of the Workshop is measured from the left of its header row, against
// the width of the longest name of all its functions.
test("lines up the working and starved marks of all functions 30px past the longest function name", async ({ page }) => {
  await showWorkshopPanel(page);
  const marksAndLongestName = await page.locator("#building-panel .bp-functions").evaluate(functionsSection => {
    const headers = [...functionsSection.querySelectorAll(".bf-function-header")];
    const longestName = Math.max(...headers.map(header => header.querySelector(".bf-function-name")!.getBoundingClientRect().width));
    const markOffsets = headers.map(header =>
      header.querySelector(".bf-function-working, .bf-function-warning")!.getBoundingClientRect().left - header.getBoundingClientRect().left
    );
    return { markOffsets, longestNamePlus30: longestName + 30 };
  });

  expect(marksAndLongestName.markOffsets).toEqual([marksAndLongestName.longestNamePlus30, marksAndLongestName.longestNamePlus30]);
});

test("marks the one function of a building, without a name, at the left edge of its header", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Warehouse",
      code: "box s(30,30,30) t(0,0,0) c(#888888)",
      buildingFunctions: [{ buildingFunction: { inputs: [{ name: "Wood", value: 3 }], outputs: [{ name: "Goods", value: 4 }] } }],
      floorColor: [200, 200, 100],
      location: { x: 0, y: 0 },
    });
  });
  const markOffset = await page.locator("#building-panel .bf-function-header").evaluate(header =>
    header.querySelector(".bf-function-working")!.getBoundingClientRect().left - header.getBoundingClientRect().left
  );

  expect(markOffset).toEqual(0);
});

test("marks the one function of a building as working", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Warehouse",
      code: "box s(30,30,30) t(0,0,0) c(#888888)",
      buildingFunctions: [{ buildingFunction: { inputs: [{ name: "Wood", value: 3 }], outputs: [{ name: "Goods", value: 4 }] } }],
      floorColor: [200, 200, 100],
      location: { x: 0, y: 0 },
    });
  });

  expect(await functionStatuses(page)).toEqual(["✅ Working"]);
});

// The second function of the Workshop is starved, the first is not.
test("makes the header of a function of the building panel as high whether or not it is starved", async ({ page }) => {
  await showWorkshopPanel(page);
  const headerHeights = await page.locator("#building-panel .bf-function-header").evaluateAll(headers => headers.map(header =>
    header.getBoundingClientRect().height
  ));

  expect(headerHeights).toEqual([18, 18]);
});

test("lights up the header of a function of the building panel while its name is pointed at", async ({ page }) => {
  await showWorkshopPanel(page);
  await page.locator('#building-panel .bf-function-block[data-function-index="0"] .bf-function-name').hover();
  await page.waitForTimeout(100);

  await expectScreenshot(page, "building-panel-function-header-pointed-at", "#building-panel");
});

test("shows a hand over the name and the starved warning of a function of the building panel", async ({ page }) => {
  await showWorkshopPanel(page);
  const cursorOver = (selector: string) => page.locator(`#building-panel .bf-function-block[data-function-index="1"] ${selector}`)
    .evaluate(element => getComputedStyle(element).cursor);

  expect({ name: await cursorOver(".bf-function-name"), starvedWarning: await cursorOver(".bf-function-warning") }).toEqual({
    name: "pointer",
    starvedWarning: "pointer",
  });
});

test("expands a function of the building panel when its header is clicked and collapses it when clicked again", async ({ page }) => {
  await showWorkshopPanel(page);

  const initially = await functionsExpanded(page);
  await clickFunctionHeader(page, 1);
  const afterFirstClick = await functionsExpanded(page);
  await clickFunctionHeader(page, 1);
  const afterSecondClick = await functionsExpanded(page);

  expect({ initially, afterFirstClick, afterSecondClick }).toEqual({
    initially: [false, false],
    afterFirstClick: [false, true],
    afterSecondClick: [false, false],
  });
});

test("keeps the top of the building panel in sight when scrolled", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Workshop",
      code: "box s(30,30,30) t(0,0,0) c(#888888)",
      buildingFunctions: [
        {
          buildingFunction: {
            name: "Tool making",
            inputs: [{ name: "Ore", value: 4 }],
            outputs: [{ name: "Tools", value: 2 }],
          },
          outputAmounts: [{ name: "Tools", value: 2 }],
        },
        {
          buildingFunction: {
            name: "Carving",
            inputs: [{ name: "Wood", value: 3 }],
            outputs: [{ name: "Tools", value: 3 }],
          },
          outputAmounts: [{ name: "Tools", value: 3 }],
        },
      ],
      locationProperties: { soil: 2, groundwater: 3, ore: 0, insolation: 4, wind: 1 },
      floorColor: [200, 200, 100],
      location: { x: 3, y: 7 },
      onDestroy: () => {},
    });
  });
  await clickFunctionHeader(page, 0);
  await clickFunctionHeader(page, 1);
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.width, height: 300 });
  await page.locator("#building-panel").evaluate(element => element.scrollTop = element.scrollHeight);

  await expectScreenshot(page, "building-panel-scrolled", "#building-panel");
});

// TestCarer makes the Care the TestHabitat beside it needs, and its panel is open once it is placed.
async function placeHabitatAndCarer(page: Page) {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  await placeHub(page);
  await placeBuildingAt(page, "TestHabitat", { x: canvasBox!.width / 2 + 60, y: canvasBox!.height / 2 - 20 });
  await placeBuildingAt(page, "TestCarer", { x: canvasBox!.width / 2 - 60, y: canvasBox!.height / 2 - 20 });
}

test("highlights a resource of the building panel while it is pointed at", async ({ page }) => {
  await placeHabitatAndCarer(page);

  await page.locator("#building-panel .bf-outputs-row").first().hover();
  await page.waitForTimeout(200);

  await expectScreenshot(page, "building-panel-resource-pointed-at", "#building-panel .bf-function");
});

test("marks the producers and consumers of a resource pointed at in the building panel", async ({ page }) => {
  await placeHabitatAndCarer(page);

  await page.locator("#building-panel .bf-outputs-row").first().hover();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "building-panel-resource-producers-and-consumers", MIDDLE_OF_MAP);
});

async function placeWorkshop(page: Page) {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestWorkshop"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);
}

test("displays every function of a placed building as running", async ({ page }) => {
  await placeHub(page);
  await placeWorkshop(page);
  const functionCount = await page.locator("#building-panel .bf-function-block").count();
  for (let functionIndex = 0; functionIndex < functionCount; functionIndex++) {
    await clickFunctionHeader(page, functionIndex);
  }

  await expectScreenshot(page, "building-functions-running", "#building-panel");
});

async function placeKiln(page: Page) {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestKiln"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);
}

// The pool widget of every function of the open building, as a row of characters: x for the cross,
// 0 for a used share of the pool and O for an unused one.
async function poolWidgets(page: Page): Promise<string[]> {
  return page.locator("#building-panel .bf-function-block").evaluateAll(functionBlocks => functionBlocks.map(functionBlock =>
    [...functionBlock.querySelectorAll(".bf-pool-button")].map(button =>
      button.classList.contains("bf-pool-clear") ? "x" : button.classList.contains("bf-pool-used") ? "0" : "O"
    ).join("")
  ));
}

async function clickPoolButton(page: Page, functionIndex: number, buttonIndex: number) {
  await page.locator(`#building-panel .bf-function-block[data-function-index="${functionIndex}"] .bf-pool-button`).nth(buttonIndex).click();
  await page.waitForTimeout(200);
}

// TestKiln has three functions drawing on a pool of 5.
test("shares the pool of a building between its functions as their circles are clicked", async ({ page }) => {
  await placeHub(page);
  await placeKiln(page);

  const initially = await poolWidgets(page);
  await clickPoolButton(page, 0, 3);
  const afterFourthCircleOfFirst = await poolWidgets(page);
  await clickPoolButton(page, 1, 0);
  const afterOnlyCircleOfSecond = await poolWidgets(page);
  await clickPoolButton(page, 0, 0);
  const afterCrossOfFirst = await poolWidgets(page);
  await clickPoolButton(page, 1, 3);
  const afterThirdCircleOfSecond = await poolWidgets(page);

  expect({ initially, afterFourthCircleOfFirst, afterOnlyCircleOfSecond, afterCrossOfFirst, afterThirdCircleOfSecond }).toEqual({
    initially: ["OOOOO", "OOOOO", "OOOOO"],
    afterFourthCircleOfFirst: ["x0000O", "O", "O"],
    afterOnlyCircleOfSecond: ["x0000", "x0", ""],
    afterCrossOfFirst: ["OOOO", "x0OOOO", "OOOO"],
    afterThirdCircleOfSecond: ["OO", "x000OO", "OO"],
  });
});

test("leaves a function collapsed when its pool is clicked", async ({ page }) => {
  await placeHub(page);
  await placeKiln(page);
  await clickPoolButton(page, 0, 0);

  expect(await functionsExpanded(page)).toEqual([false, false, false]);
});

test("keeps the functions expanded while the panel of the building is refreshed", async ({ page }) => {
  await placeHub(page);
  await placeKiln(page);
  await clickFunctionHeader(page, 1);
  await clickPoolButton(page, 0, 0);

  expect(await functionsExpanded(page)).toEqual([false, true, false]);
});

// TestKiln has three functions drawing on a pool of 5, of which none is used when it is built.
test("tells how much of a building's pool its functions use, as their circles are clicked", async ({ page }) => {
  await placeHub(page);
  await placeKiln(page);
  const usedPool = () => page.locator("#building-panel .bp-used-pool").textContent();

  const initially = await usedPool();
  await clickPoolButton(page, 0, 2);
  const afterThirdCircleOfFirst = await usedPool();
  await clickPoolButton(page, 1, 0);
  const afterFirstCircleOfSecond = await usedPool();

  expect({ initially, afterThirdCircleOfFirst, afterFirstCircleOfSecond }).toEqual({
    initially: "Used blocks: 0 / 5",
    afterThirdCircleOfFirst: "Used blocks: 3 / 5",
    afterFirstCircleOfSecond: "Used blocks: 4 / 5",
  });
});

test("displays the used pool of a building under its picture", async ({ page }) => {
  await placeHub(page);
  await placeKiln(page);
  await clickPoolButton(page, 0, 2);
  await expectScreenshot(page, "used-pool", "#building-panel .bp-used-pool");
});

test("displays the pool of a function in the top-right corner of the function", async ({ page }) => {
  await placeHub(page);
  await placeKiln(page);
  await clickFunctionHeader(page, 0);
  await clickPoolButton(page, 0, 2);

  await expectScreenshot(page, "function-pool", '#building-panel .bf-function-block[data-function-index="0"]');
});

// The first function of TestKiln is done three times over and the second twice, using up the pool of
// five, so no function has more than three circles, and the shares the others draw on are marked by
// gray dots in the room of the five circles of the whole pool.
test("lines up the first circles of the pools of all functions of a building", async ({ page }) => {
  await placeHub(page);
  await placeKiln(page);
  await clickPoolButton(page, 0, 2);
  await clickPoolButton(page, 1, 1);

  await expectScreenshot(page, "function-pools-aligned", "#building-panel");
});

test("grays out the values of a function drawing on the pool while it is done no times over", async ({ page }) => {
  await placeHub(page);
  await placeKiln(page);
  await clickFunctionHeader(page, 0);

  await expectScreenshot(page, "function-pool-unused", '#building-panel .bf-function-block[data-function-index="0"]');
});

test("displays the values of a function drawing on the pool done once as they are written", async ({ page }) => {
  await placeHub(page);
  await placeKiln(page);
  await clickFunctionHeader(page, 0);
  await clickPoolButton(page, 0, 0);

  await expectScreenshot(page, "function-pool-once", '#building-panel .bf-function-block[data-function-index="0"]');
});

// The TestClinic, disabled as nothing can carry in the Care it needs, stands right behind a
// TestSkyscraper, which would hide a sign drawn on the map.
test("shows the warning sign of a building behind a taller one", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: "Tester" }]));
    localStorage.setItem("sektor_Alpha", JSON.stringify({
      locationProperties: {},
      buildings: [
        { type: "TestClinic", location: { x: 0, y: 0 } },
        { type: "TestSkyscraper", location: { x: 1, y: 1 } },
      ],
    }));
  });
  await page.goto("/sektor.html?id=Alpha");
  await page.locator("#show-disabled-buildings-button").click();

  await expectMapScreenshot(page, "warning-sign-behind-taller-building", { x: 500, y: 20, width: 300, height: 220 });
});

test("shows the warning sign of a building starved of a local resource while the resource of its warning is pointed at", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  // TestClinic needs Care, a local resource which nothing in the sektor produces
  await page.locator('.building-item[data-building-name="TestClinic"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);

  await page.locator("#building-shortage-message-Care .message-resource").hover();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "starved-building-marked", MIDDLE_OF_MAP);
});

test("warns in the building panel about a function starved of a local resource", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestClinic"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);

  await expectScreenshot(page, "starved-function-warning", "#building-panel");
});

test("clears the starvation warning when the local resource is produced", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  const centerX = box!.width / 2;
  const centerY = box!.height / 2;

  await placeHub(page);
  await page.locator('.building-item[data-building-name="TestClinic"]').click();
  await page.waitForTimeout(100);
  await canvas.click({ position: { x: centerX - 60, y: centerY - 20 } });
  await page.waitForTimeout(200);

  // TestCarer produces the Care the clinic went without
  await page.locator('.building-item[data-building-name="TestCarer"]').click();
  await page.waitForTimeout(100);
  await canvas.click({ position: { x: centerX + 60, y: centerY - 20 } });
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "starvation-warning-cleared", MIDDLE_OF_MAP);
});

test("displays building panel for empty location", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.evaluate(() => {
    (window as any).showBuildingPanel({
      name: "Empty",
      code: "",
      buildingFunctions: [],
      locationProperties: { soil: 2, groundwater: 3, ore: 0, insolation: 4, wind: 1 },
      floorColor: [200, 200, 100],
      location: { x: 3, y: 5 },
    });
  });

  await expectScreenshot(page, "building-panel-empty-location", "#building-panel");
});

test("building panel persists after rotating the view", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  // Place a building — its panel opens on placement
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);
  // Drag to rotate the view
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2 + 80, box!.y + box!.height / 2 - 40, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  // Building panel should still be visible
  await expect(page.locator("#building-panel")).toBeVisible();
});

test("displays function panel when building tool is selected", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestHouse"]').click();
  await page.waitForTimeout(100);
  const panel = page.locator("#toolbar-function-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveScreenshot("toolbar-function-panel.png", {
    maxDiffPixelRatio: 0,
    timeout: 10000,
  });
});

// TestKiln has a size of 4, shown below its functions as the Construction it takes in, and its
// functions share a pool of 5, shown as its pool size under its name.
test("displays function panel with the building's pool size and what goes into building it", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestKiln"]').click();
  await page.waitForTimeout(100);
  const panel = page.locator("#toolbar-function-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveScreenshot("toolbar-function-panel-construction.png", {
    maxDiffPixelRatio: 0,
    timeout: 10000,
  });
});

test("displays function panel with an output named after a location property", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const panel = page.locator("#toolbar-function-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveScreenshot("toolbar-function-panel-with-location-property.png", {
    maxDiffPixelRatio: 0,
    timeout: 10000,
  });
});

test("displays function panel with a location property per function", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  // TestWorkshop has two functions, each of its outputs named after a different property
  await page.locator('.building-item[data-building-name="TestWorkshop"]').click();
  await page.waitForTimeout(100);
  const panel = page.locator("#toolbar-function-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveScreenshot("toolbar-function-panel-per-function-location-properties.png", {
    maxDiffPixelRatio: 0,
    timeout: 10000,
  });
});

test("displays function panel with an output producing a fraction of a location property", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-tag[data-building-tag="industry"]').click();
  await page.locator('.building-item[data-building-name="TestOrchard"]').click();
  await page.waitForTimeout(100);
  const panel = page.locator("#toolbar-function-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveScreenshot("toolbar-function-panel-location-property-fraction.png", {
    maxDiffPixelRatio: 0,
    timeout: 10000,
  });
});

test("scrolls functions under the title and headers of a function panel taller than half the screen", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestWorkshop"]').click();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.width, height: 300 });
  await page.waitForTimeout(100);
  const panel = page.locator("#toolbar-function-panel");
  const content = panel.locator(".fp-content");
  await content.evaluate(element => element.scrollTop = element.scrollHeight);
  const panelBox = (await panel.boundingBox())!;
  const titleBox = (await panel.locator(".fp-title").boundingBox())!;
  const headersBox = (await panel.locator(".bf-column-headers").boundingBox())!;
  expect({
    panelAtMostHalfOfScreen: panelBox.height <= 150,
    contentScrolled: await content.evaluate(element => element.scrollTop > 0),
    titleInPanel: titleBox.y >= panelBox.y,
    headersInPanel: headersBox.y >= panelBox.y,
  }).toEqual({
    panelAtMostHalfOfScreen: true,
    contentScrolled: true,
    titleInPanel: true,
    headersInPanel: true,
  });
});

test("destroys building when trash icon is clicked", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  const centerX = box!.width / 2;
  const centerY = box!.height / 2;

  // Place a building — its panel opens on placement
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  await canvas.click({ position: { x: centerX, y: centerY } });
  await page.waitForTimeout(200);

  // Click destroy button
  await page.locator(".bf-destroy").click();
  await page.waitForTimeout(200);

  // Panel should be closed, building removed from map
  await expectMapScreenshot(page, "building-destroyed", MIDDLE_OF_MAP);
});

test("destroys buildings when clicked with the destruction tool", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  const centerX = box!.width / 2;
  const centerY = box!.height / 2;

  // Place two buildings
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  await canvas.click({ position: { x: centerX - 60, y: centerY - 20 } });
  await page.waitForTimeout(200);
  await canvas.click({ position: { x: centerX + 60, y: centerY - 20 } });
  await page.waitForTimeout(200);

  // Destroy both — the destruction tool stays selected after destroying
  await page.locator('.building-item[data-building-name="Destroy"]').click();
  await page.waitForTimeout(100);
  await canvas.click({ position: { x: centerX - 60, y: centerY - 20 } });
  await page.waitForTimeout(200);
  await canvas.click({ position: { x: centerX + 60, y: centerY - 20 } });
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "buildings-destroyed-with-tool", MIDDLE_OF_MAP);
});

test("shows error when destroying an empty location", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();

  await page.locator('.building-item[data-building-name="Destroy"]').click();
  await page.waitForTimeout(100);
  await canvas.click({ position: { x: box!.width / 2, y: box!.height / 2 } });
  await page.waitForTimeout(200);

  await expect(page.locator(".notification")).toHaveText("locationEmpty");
});

// What the sektor moves, resource by resource, with what it would move beside what it does where
// that was cut short, and the totals against what the hubs and the resonators can carry.
test("displays what the sektor imports and exports", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.evaluate(() => {
    (window as any).updateSektorStatePanel(
      {
        imports: [
          { name: "Water", value: 4 },
          { name: "Energy", value: 5 },
          { name: "EnergyElectric", value: 2 },
        ],
        exports: [
          { name: "Food", value: 5 },
          { name: "Ore", value: 3 },
          { name: "Work", value: 3 },
        ],
        starvedFunctions: [],
        croppedExports: ["Food", "Ore", "Work"],
        uncroppedImports: [
          { name: "Water", value: 4 },
          { name: "Energy", value: 9 },
          { name: "EnergyElectric", value: 2 },
        ],
        uncroppedExports: [
          { name: "Food", value: 6 },
          { name: "Ore", value: 4 },
          { name: "Work", value: 4 },
        ],
        importExportCapacity: 11,
        electricResonanceCapacity: 5,
      },
      {
        globalImportsAndExports: {
          imports: [{ name: "Energy", value: 20 }, { name: "Food", value: 8 }, { name: "Work", value: 6 }],
          exports: [{ name: "Water", value: 12 }, { name: "Ore", value: 9 }],
        },
        playerImportsAndExports: { imports: [], exports: [] },
      },
    );
  });

  await expectScreenshot(page, "sektor-state-panel", "#sektor-state-panel");
});

// An import cut down by disabled buildings, and an export cut short, are told by what is moved and
// what would have been, as are the totals against what the hubs can carry; whichever of them the
// hubs fall short of stands out, and so do the electricity totals against what the resonators can
// carry. An import raised by disabling the building which made it is not
// cut down, and is told like any other.
test("marks the imports and exports which exceed the capacity of the hubs", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.evaluate(() => {
    (window as any).updateSektorStatePanel(
      {
        imports: [{ name: "Water", value: 4 }, { name: "Energy", value: 2 }, { name: "EnergyElectric", value: 2 }],
        exports: [{ name: "Food", value: 3 }],
        starvedFunctions: [],
        croppedExports: [],
        uncroppedImports: [{ name: "Water", value: 6 }, { name: "Energy", value: 0 }, { name: "EnergyElectric", value: 3 }],
        uncroppedExports: [{ name: "Food", value: 3 }],
        importExportCapacity: 4,
        electricResonanceCapacity: 2,
      },
      { globalImportsAndExports: { imports: [], exports: [] }, playerImportsAndExports: { imports: [], exports: [] } },
    );
  });

  expect(await page.locator("#sektor-state-panel .ss-row:not(.ss-header) .ss-cell-value").evaluateAll(cells => cells.map(cell => ({
    text: cell.textContent,
    exceeded: cell.classList.contains("ss-capacity-exceeded"),
  })))).toEqual([
    { text: "2", exceeded: false },
    { text: "", exceeded: false },
    { text: "2 (3)", exceeded: true },
    { text: "", exceeded: false },
    { text: "", exceeded: false },
    { text: "3", exceeded: false },
    { text: "4 (6)", exceeded: true },
    { text: "", exceeded: false },
    { text: "6 / 4", exceeded: true },
    { text: "3 / 4", exceeded: false },
    { text: "⚡ 3 / 2", exceeded: true },
    { text: "⚡ 0 / 2", exceeded: false },
  ]);
});

// The totals of the hubs and of the resonators stand still together beneath the resources, however
// far the list of them is scrolled.
test("keeps the totals of the hubs and of the resonators in place while the resources scroll", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await page.evaluate(() => {
    const imports = Array.from({ length: 40 }, (_, resourceIndex) => ({ name: `Resource${resourceIndex}`, value: 1 }));
    (window as any).updateSektorStatePanel(
      {
        imports,
        exports: [],
        starvedFunctions: [],
        croppedExports: [],
        uncroppedImports: imports,
        uncroppedExports: [],
        importExportCapacity: 40,
        electricResonanceCapacity: 2,
      },
      { globalImportsAndExports: { imports: [], exports: [] }, playerImportsAndExports: { imports: [], exports: [] } },
    );
  });

  const totalRowTops = () => page.locator("#sektor-state-panel .ss-total").evaluateAll(rows =>
    rows.map(row => Math.round(row.getBoundingClientRect().top)));
  const topsBeforeScrolling = await totalRowTops();
  await page.locator("#sektor-state-panel .ss-list").evaluate(list => { list.scrollTop = list.scrollHeight; });

  expect(await totalRowTops()).toEqual(topsBeforeScrolling);
});

test("highlights buildings importing hovered resource", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  const centerX = box!.width / 2;
  const centerY = box!.height / 2;

  // Place TestFactory (imports Energy) and TestMine (imports Energy)
  await placeHub(page);
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  await canvas.click({ position: { x: centerX - 60, y: centerY - 20 } });
  await page.waitForTimeout(200);

  await page.locator('.building-item[data-building-name="TestMine"]').click();
  await page.waitForTimeout(100);
  await canvas.click({ position: { x: centerX + 60, y: centerY - 20 } });
  await page.waitForTimeout(200);

  // Place TestHouse (does NOT import Energy)
  await page.locator('.building-item[data-building-name="TestHouse"]').click();
  await page.waitForTimeout(100);
  await canvas.click({ position: { x: centerX, y: centerY + 30 } });
  await page.waitForTimeout(200);

  // Deselect the building tool, then clear the location panel by clicking an empty area
  await page.locator('.building-item[data-building-name="TestHouse"]').click();
  await page.waitForTimeout(100);
  await canvas.click({ position: { x: centerX + 120, y: centerY + 60 } });
  await page.waitForTimeout(200);

  // Hover over Energy import row in sektor state panel
  const energyRow = page.locator(".ss-row", { hasText: "Energy" }).first();
  await energyRow.hover();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "import-hover-highlight", MIDDLE_OF_MAP);
});

test("shows error when placing building on occupied location", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  const clickPos = { x: box!.width / 2, y: box!.height / 2 };
  // Place first building, holding SHIFT to keep the tool in hand
  await canvas.click({ position: clickPos, modifiers: ["Shift"] });
  await page.waitForTimeout(200);
  // Try to place again on same spot
  await canvas.click({ position: clickPos });
  await page.waitForTimeout(200);
  await expect(page.locator(".notification")).toHaveText("locationOccupied");
});

// The sea is not dry land and nothing is put up on it: a click on the water leaves the map as it
// was and says why.
test("shows error when placing building on the sea", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  // The test sektor has its bay in the corner of the map standing at the top of the screen, well
  // above the middle the other tests build on.
  await canvas.click({ position: { x: box!.width / 2 - 50, y: box!.height / 2 - 240 } });
  await page.waitForTimeout(200);
  await expect(page.locator(".notification")).toHaveText("notDryEnough");
});

// A river is no more dry land than the sea is: a click on it leaves the map as it was and says why.
test("shows error when placing building on a river", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  // The test sektor's river comes in over the rim at the bottom of the screen, left of the middle.
  await canvas.click({ position: { x: box!.width / 2 - 80, y: box!.height / 2 + 190 } });
  await page.waitForTimeout(200);
  await expect(page.locator(".notification")).toHaveText("notDryEnough");
});

// Every error is told the same way, so the look of one of them stands for all of them.
test("shows an error in red over the map", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2 - 50, y: box!.height / 2 - 240 } });
  await page.waitForTimeout(200);
  await expectScreenshot(page, "error-notification", ".notification");
});

// A player who clicks the arc of a notification has it stay: the arc turns into an X.
test("turns the arc of a notification into an X when the player clicks it", async ({ page }) => {
  await showSeaError(page);
  await page.locator(".notification-countdown").click();

  await expectScreenshot(page, "kept-notification", ".notification");
});

test("keeps a notification on the screen after its time is up once the player clicked its arc", async ({ page }) => {
  await showSeaError(page);
  await page.locator(".notification-countdown").click();
  await page.waitForTimeout(5500);

  await expect(page.locator(".notification")).toBeVisible();
});

test("closes a kept notification when the player clicks its X", async ({ page }) => {
  await showSeaError(page);
  await page.locator(".notification-countdown").click();
  await page.locator(".notification-close-button").click();

  await expect(page.locator(".notification")).toBeHidden();
});

// A notification told while another still stands comes below it.
test("shows a notification below the one told before it", async ({ page }) => {
  await showSeaError(page);
  await showElevationError(page);

  expect(await page.locator(".notification-text").allTextContents()).toEqual(["notDryEnough", "notFlatEnough"]);
});

test("stacks notifications one below the other", async ({ page }) => {
  await showSeaError(page);
  await showElevationError(page);

  await expectScreenshot(page, "stacked-notifications", "#notifications");
});

// A notification closed leaves no gap: those below it go up into its place.
test("moves the notifications below a closed one up", async ({ page }) => {
  await showSeaError(page);
  await showElevationError(page);
  await page.locator(".notification-countdown").first().click();
  await page.locator(".notification-close-button").first().click();

  expect(await page.locator(".notification").evaluateAll(notifications => notifications.map(notification => ({
    text: notification.textContent,
    top: (notification as HTMLElement).offsetTop,
  })))).toEqual([{ text: "notFlatEnough", top: 0 }]);
});

// Notifications stand over every panel of the page, the list of mandates opened over the map among
// them, so that nothing hides what the player is being told. Tooltips are not panels and stand over
// everything, and an opened dialog is told apart in a test of its own.
test("shows notifications over every panel of the page", async ({ page }) => {
  await page.locator("#mandate-button").click();
  await showSeaError(page);

  expect(await page.evaluate(() => {
    const notifications = document.getElementById("notifications")!;
    const otherLayers = [...document.querySelectorAll<HTMLElement>("body *")]
      .filter(element => !notifications.contains(element) && !element.matches(".tooltip"))
      .map(element => getComputedStyle(element).zIndex)
      .filter(zIndex => zIndex !== "auto")
      .map(Number);
    return Number(getComputedStyle(notifications).zIndex) > Math.max(...otherLayers);
  })).toEqual(true);
});

// An opened dialog blurs everything behind it, notifications as well.
test("covers notifications with the blurred background of an opened dialog", async ({ page }) => {
  await showSeaError(page);
  await page.locator("#rename-button").click();

  expect(await page.locator(".notification-countdown").evaluate(countdown => {
    const countdownBox = countdown.getBoundingClientRect();
    const elementOnTop = document.elementFromPoint(countdownBox.x + countdownBox.width / 2, countdownBox.y + countdownBox.height / 2);
    return elementOnTop?.closest(".dialog-overlay")?.id;
  })).toEqual("rename-dialog-overlay");
});

// A click on the sea is refused, which tells the player why in a notification.
async function showSeaError(page: Page) {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2 - 50, y: box!.height / 2 - 240 } });
  await page.waitForTimeout(200);
}

// A click on rock is refused, which tells the player why in a notification. It is made with whatever
// tool the player has in hand.
async function showElevationError(page: Page) {
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2 + 423, y: box!.height / 2 - 30 } });
  await page.waitForTimeout(200);
}

// Rock is no ground to build on: a click on an outcrop leaves the map as it was and says why.
test("shows error when placing building on elevation", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="TestFactory"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  // The test sektor has rock standing out along the right-hand edge of the map, well clear of the
  // middle the other tests build on.
  await canvas.click({ position: { x: box!.width / 2 + 423, y: box!.height / 2 - 30 } });
  await page.waitForTimeout(200);
  await expect(page.locator(".notification")).toHaveText("notFlatEnough");
});

// Water is shown the way a building is, under its own name and with what lies under it, so that a
// player clicking on the sea is told what the square is rather than that it is empty.
test("shows the panel of a sea square under the name of the sea", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2 - 50, y: box!.height / 2 - 240 } });
  await page.waitForTimeout(200);
  await expectScreenshot(page, "sea-panel", "#building-panel");
});

// A river is shown the way a building is, under its own name, with its stretch of water lying on the
// floor and with what the ground beneath it holds.
test("shows the panel of a river square under the name of the river", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2 - 80, y: box!.height / 2 + 190 } });
  await page.waitForTimeout(200);
  await expectScreenshot(page, "river-panel", "#building-panel");
});

// Rock is shown the way a building is, under its own name and with what the ground beneath it
// holds — but with no button for taking it down, as it is not the player's to remove.
test("shows the panel of an elevation without the control which would destroy it", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2 + 423, y: box!.height / 2 - 30 } });
  await page.waitForTimeout(200);
  await expectScreenshot(page, "elevation-panel", "#building-panel");
});

// Rock was there before the player and stays after them, so the destruction tool leaves it
// standing and says why.
test("shows error when destroying an elevation", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator('.building-item[data-building-name="Destroy"]').click();
  await page.waitForTimeout(100);
  const canvas = page.locator("#canvas-container > canvas");
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box!.width / 2 + 423, y: box!.height / 2 - 30 } });
  await page.waitForTimeout(200);
  await expect(page.locator(".notification")).toHaveText("canNotDestroyElevations");
});

// A sektor is no longer scored, so the panel tells only what it brings in and sends out.
test("lists what the sektor brings in and sends out without scoring it", async ({ page }) => {
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  expect(await getLocalThroughputRows(page)).toEqual([
    { resource: "Food 🥕", imported: "2", exported: "", cellCount: 3 },
    { resource: "Wood 🪵", imported: "", exported: "3", cellCount: 3 },
  ]);
});

// Building on a sektor changes what the player's sektors do between them, so whether each of the
// player's mandates is completed is worked out again: the Wood the processor sends out is enough for
// the first, and the Food it brings in is too much for the second. Another player's mandate is left
// as it was, however the sektor turns out.
test("works out again whether the player's mandates are completed when the player builds", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: "Tester" }]));
    localStorage.setItem("mandates", JSON.stringify([
      { number: 1, owner: "Tester", completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 3 }] },
      { number: 2, owner: "Tester", completed: true, criteria: [{ type: "maximumImport", resourceName: "Food", amount: 1 }] },
      { number: 3, owner: "Ada", completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 1 }] },
    ]));
  });
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("mandates")!)
    .map((mandate: { number: number; completed: boolean }) => ({ number: mandate.number, completed: mandate.completed }))))
    .toEqual([
      { number: 1, completed: true },
      { number: 2, completed: false },
      { number: 3, completed: false },
    ]);
});

// The player's mandates not completed yet are told of on the map, one message to each. A mandate
// already completed, or another player's, is not.
test("tells of every mandate of the player not completed yet", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: "Tester", completed: false, criteria: [] },
    { number: 2, owner: "Tester", completed: true, criteria: [] },
    { number: 3, owner: "Ada", completed: false, criteria: [] },
    { number: 4, owner: "Tester", completed: false, criteria: [] },
  ])));

  await page.goto("/sektor.html?test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  expect(await page.locator('[id^="mandate-message-"]').evaluateAll(messages => messages.map(message => message.id).sort()))
    .toEqual(["mandate-message-1", "mandate-message-4"]);
});

// A mandate message stands on the colour of the mandate's category, as the mandate does in the list,
// made see-through.
test("puts every mandate message on the colour of its mandate's category", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: "Tester", completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12 }] },
    { number: 2, owner: "Tester", completed: false, criteria: [{ type: "maximumDeforestation", amount: 10 }] },
    { number: 3, owner: "Tester", completed: false, criteria: [{ type: "minimumPopulation", amount: 40 }] },
  ])));

  await page.goto("/sektor.html?test=true");
  await page.locator("#mandate-message-3").waitFor();
  // A message just shown flashes, so its colour is read once it has stopped.
  await page.waitForFunction(() => document.getAnimations().length === 0);

  expect(await page.evaluate(() => [1, 2, 3].map(mandateNumber =>
    getComputedStyle(document.getElementById(`mandate-message-${mandateNumber}`)!).backgroundColor)))
    .toEqual(["rgba(242, 242, 242, 0.7)", "rgba(206, 247, 205, 0.7)", "rgba(255, 219, 244, 0.7)"]);
});

// A mandate is told of on a single line: its number, then every criterion in short, set apart by bars.
test("tells of a mandate by its number followed by what it asks for in short", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    {
      number: 7,
      owner: "Tester",
      completed: false,
      criteria: [
        { type: "minimumExport", resourceName: "Wood", amount: 12 },
        { type: "maximumImport", resourceName: "Water", amount: 4 },
      ],
    },
  ])));

  await page.goto("/sektor.html?test=true");
  await page.locator("#mandate-message-7").waitFor();

  await expectScreenshot(page, "mandate-message", "#mandate-message-7");
});

// Which of the player's sektors make up a criterion is told in the mandate opened in full, so a
// criterion of a mandate message is not pointed at, marks no buildings when hovered, and opens
// nothing when clicked.
test("neither highlights nor opens anything for a criterion of a mandate message", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: "Tester" }]));
    localStorage.setItem("mandates", JSON.stringify([
      { number: 7, owner: "Tester", completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12 }] },
    ]));
  });
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");
  await deselectEverything(page);

  await page.locator("#mandate-message-7 .mandate-criterion").hover();
  await page.locator("#mandate-message-7 .mandate-criterion").click();

  expect({
    pointedAt: await page.locator("#mandate-message-7 .message-resource").count(),
    openDialogs: await page.locator(".dialog-overlay").count(),
  }).toEqual({ pointedAt: 0, openDialogs: 0 });
});

// The eye at the end of a mandate message opens the mandate in full, over the map.
test("opens a mandate in full when the eye of its message is clicked", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    {
      number: 7,
      owner: "Tester",
      completed: false,
      criteria: [
        { type: "minimumExport", resourceName: "Wood", amount: 12, completed: true },
        { type: "maximumImport", resourceName: "Water", amount: 4, completed: false },
      ],
    },
  ])));
  await page.goto("/sektor.html?test=true");

  await page.locator("#mandate-message-7 .show-mandate-button").click();

  expect(await page.locator("#mandate-details-dialog").evaluate(dialog => ({
    title: dialog.querySelector(".dialog-title")!.textContent,
    criteria: [...dialog.querySelectorAll(".mandate-description-text")].map(text => text.textContent),
  }))).toEqual({
    title: "Mandate 7",
    criteria: ["Export at least 12 🪵 Wood", "Import at most 4 💧 Water"],
  });
});

// The Wood the processor sends out completes the first criterion, which is put on pale green, while
// the mandate as a whole is still told of, as no sektor sends out any Stone.
test("puts a criterion of a mandate message on pale green once the player completes it", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: "Tester" }]));
    localStorage.setItem("mandates", JSON.stringify([
      {
        number: 7,
        owner: "Tester",
        completed: false,
        criteria: [
          { type: "minimumExport", resourceName: "Wood", amount: 3, completed: false },
          { type: "minimumExport", resourceName: "Stone", amount: 50, completed: false },
        ],
      },
    ]));
  });
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  await expectScreenshot(page, "mandate-message-criterion-completed", "#mandate-message-7");
});

// A mandate given up from the map is no longer the player's, so it is no longer told of there.
test("stops telling of a mandate given up from its message", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 7, owner: "Tester", completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12, completed: false }] },
  ])));
  await page.goto("/sektor.html?test=true");

  await page.locator("#mandate-message-7 .show-mandate-button").click();
  await page.locator("#mandate-abandon-button").click();

  expect(await page.evaluate(() => ({
    owner: JSON.parse(localStorage.getItem("mandates")!)[0].owner,
    isPopupShown: document.getElementById("mandate-details-dialog") !== null,
    isMessageShown: document.getElementById("mandate-message-7") !== null,
  }))).toEqual({ owner: null, isPopupShown: false, isMessageShown: false });
});

// Every criterion of a mandate message ends with what the player's sektors move of its resource:
// the Wood Alpha sends out counts towards exporting Wood, and against importing it. Stone is moved by
// none of them.
test("tells beside every criterion of a mandate message how far the player's sektors have got with it", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: "Tester" }]));
    localStorage.setItem("mandates", JSON.stringify([
      {
        number: 7,
        owner: "Tester",
        completed: false,
        criteria: [
          { type: "minimumExport", resourceName: "Wood", amount: 50 },
          { type: "minimumImport", resourceName: "Wood", amount: 5 },
          { type: "minimumExport", resourceName: "Stone", amount: 5 },
        ],
      },
    ]));
  });
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  expect(await page.locator("#mandate-message-7 .mandate-criterion").evaluateAll(criteria =>
    criteria.map(criterion => criterion.querySelector(".mandate-criterion-current-amount")?.textContent ?? null)))
    .toEqual(["(3)", "(-3)", "(0)"]);
});

// Building on the sektor changes what the player's sektors do between them, so the open list of
// their mandates follows: the Wood the processor sends out completes the first mandate, whose
// criterion then stands on pale green as the mandate turns green, while the second asks for more Wood
// than that and stays as it was.
test("shows in the open list of mandates what building on the sektor completes", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: "Tester" }]));
    localStorage.setItem("mandates", JSON.stringify([
      { number: 1, owner: "Tester", completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 3 }] },
      { number: 2, owner: "Tester", completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 50 }] },
    ]));
  });
  await page.goto("/sektor.html?id=Alpha&test=true");
  await placeHub(page);
  // Picking a building from the toolbar puts the list away, so the processor is picked before the
  // list is opened, and put up on the map while it is open.
  await page.locator('.building-item[data-building-name="TestProcessor"]').click();
  await page.locator("#mandate-button").click();
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="own"]').click();
  const listedBeforeBuilding = await getListedMandates(page);

  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: canvasBox.width / 2, y: canvasBox.height / 2 } });
  await page.waitForTimeout(200);

  expect({ listedBeforeBuilding, listedAfterBuilding: await getListedMandates(page) }).toEqual({
    listedBeforeBuilding: [
      { number: "1", criteria: [{ resource: "Wood", completed: false }], completed: false },
      { number: "2", criteria: [{ resource: "Wood", completed: false }], completed: false },
    ],
    listedAfterBuilding: [
      { number: "1", criteria: [{ resource: "Wood", completed: true }], completed: true },
      { number: "2", criteria: [{ resource: "Wood", completed: false }], completed: false },
    ],
  });
});

// A mandate of the player told of on the map, and the list of mandates opened over it.
async function openMandateListOverMap(page: Page) {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 7, owner: "Tester", completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12 }] },
  ])));
  await page.goto("/sektor.html?test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator("#mandate-button").click();
}

// The list over the map tells how far the player's sektors have got with every criterion, as the
// messages do: the sektor of the test is stored nowhere, so none of the player's moves any Wood.
test("tells in the list of mandates over the map how far the player's sektors have got with every criterion", async ({ page }) => {
  await openMandateListOverMap(page);

  expect(await page.locator("#mandate-panel .mandate-criterion .mandate-criterion-current-amount").allTextContents())
    .toEqual(["(0)"]);
});

// The player turning to something else on the map is done with the mandates for now.
test("closes the open list of mandates when a building is picked from the toolbar", async ({ page }) => {
  await openMandateListOverMap(page);

  await page.locator('.building-item[data-building-name="TestFactory"]').click();

  expect(await page.locator("#mandate-panel").count()).toEqual(0);
});

test("closes the open list of mandates when a building is picked on the map", async ({ page }) => {
  await openMandateListOverMap(page);
  await page.locator("#mandate-button").click();
  await placeHub(page);
  await page.locator("#mandate-button").click();

  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: canvasBox.width / 2 - 300, y: canvasBox.height / 2 } });

  expect(await page.locator("#mandate-panel").count()).toEqual(0);
});

test("closes the open list of mandates when anything of a message is clicked", async ({ page }) => {
  await openMandateListOverMap(page);

  await page.locator("#mandate-message-7 .show-mandate-button").click();

  expect(await page.locator("#mandate-panel").count()).toEqual(0);
});

// Every mandate of the open list of mandates: its number, the resource of every criterion and whether
// the criterion is marked completed, and whether the mandate is.
function getListedMandates(page: Page) {
  return page.locator("#mandate-panel .mandate-item").evaluateAll(items => items.map(item => ({
    number: item.querySelector(".mandate-number")!.textContent,
    criteria: [...item.querySelectorAll(".mandate-criterion")].map(criterion => ({
      resource: criterion.querySelector<HTMLElement>(".mandate-criterion-resource")!.dataset.title,
      completed: criterion.classList.contains("mandate-criterion-completed"),
    })),
    completed: item.querySelector(".mandate-checkbox")!.classList.contains("mandate-checkbox-checked"),
  })));
}

// Both sektors are the player's, so the Food the processor brings in is set against the Food the
// other sektor sends out, which is more: between them the player imports no Food at all.
test("sets what one of the player's sektors imports against what another exports when completing mandates", async ({ page }) => {
  await storeSektorSendingOutFood(page, "Beta");
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: "Tester", completed: false, criteria: [{ type: "maximumImport", resourceName: "Food", amount: 0 }] },
  ])));
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("mandates")!)[0].completed)).toEqual(true);
});

// Completing a mandate leaves nothing more to tell of it.
test("stops telling of a mandate once the player completes it", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: "Tester" }]));
    localStorage.setItem("mandates", JSON.stringify([
      { number: 1, owner: "Tester", completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 3 }] },
    ]));
  });
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const toldBeforeBuilding = await page.locator("#mandate-message-1").count();

  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  expect({ toldBeforeBuilding, toldAfterBuilding: await page.locator("#mandate-message-1").count() })
    .toEqual({ toldBeforeBuilding: 1, toldAfterBuilding: 0 });
});

// A sektor of one factory, which turns Water and Energy into as much Food as the ground it stands
// on is worth.
async function storeSektorSendingOutFood(page: Page, sektorId: string) {
  await page.evaluate(sektorId => {
    localStorage.setItem("sektors", JSON.stringify([
      { id: "Alpha", name: "Alpha", owner: "Tester" },
      { id: sektorId, name: sektorId, owner: "Tester" },
    ]));
    localStorage.setItem(`sektor_${sektorId}`, JSON.stringify({
      locationProperties: { soil: [[10]] },
      buildings: [
        { type: "TestFactory", location: { x: 0, y: 0 } },
        { type: "TestHub", location: { x: 0, y: 1 } },
      ],
    }));
  }, sektorId);
}

async function placeBuilding(page: Page, buildingName: string) {
  await page.locator(`.building-item[data-building-name="${buildingName}"]`).click();
  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  await canvas.click({ position: { x: canvasBox!.width / 2, y: canvasBox!.height / 2 } });
  await page.waitForTimeout(200);
}

// What every resource row of the sektor's own panel says, leaving out the header and the row which
// adds the amounts up.
function getLocalThroughputRows(page: Page) {
  return page.locator("#sektor-state-panel .ss-row:not(.ss-header):not(.ss-total)").evaluateAll(rows =>
    rows.map(row => {
      const cells = row.querySelectorAll("span");
      return {
        resource: cells[0].textContent,
        imported: cells[1].textContent,
        exported: cells[2].textContent,
        cellCount: cells.length,
      };
    })
  );
}

// What the whole planet brings in and sends out is what anything a sektor moves is worth measured
// against, so the player can call it up over the map without leaving what they are building.
test("shows what the whole planet moves when the globe beside the panel title is clicked", async ({ page }) => {
  await storeSektorSendingOutFood(page, "Beta");
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  await page.locator("#global-state-button").click();

  expect(await getGlobalDialogRows(page)).toEqual([
    { resource: "Water 💧", imported: "3", exported: "" },
    { resource: "Energy ⚡", imported: "1", exported: "" },
    { resource: "Wood 🪵", imported: "", exported: "3" },
    { resource: "Food 🥕", imported: "", exported: "8" },
  ]);
});

// The player's own sektors are Alpha, being built on, and Beta, while Gamma, stored as Beta is, is
// another player's: so only Beta's 8 Food of the planet's 16 is listed once the player's own are asked
// for over the map.
test("lists only what the player's own sektors move over the map once their button is clicked", async ({ page }) => {
  await storeSektorSendingOutFood(page, "Beta");
  await page.evaluate(() => {
    localStorage.setItem("sektor_Gamma", localStorage.getItem("sektor_Beta")!);
    localStorage.setItem("sektors", JSON.stringify([
      ...JSON.parse(localStorage.getItem("sektors")!),
      { id: "Gamma", name: "Gamma", owner: "Ada" },
    ]));
  });
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  await page.locator("#global-state-button").click();
  await page.locator('#global-state-dialog .global-state-filter-button[data-imports-and-exports-filter="own"]').click();

  expect({
    title: await page.locator("#global-state-dialog .list-title").textContent(),
    rows: await getGlobalDialogRows(page),
  }).toEqual({
    title: "My Imports/Exports",
    rows: [
      { resource: "Water 💧", imported: "3", exported: "" },
      { resource: "Energy ⚡", imported: "1", exported: "" },
      { resource: "Wood 🪵", imported: "", exported: "3" },
      { resource: "Food 🥕", imported: "", exported: "8" },
    ],
  });
});

// Over a map the planet's list begins with what the planet brings in most of, which is what a player
// building there can do the most for.
test("puts the most brought in first when the planet's list is called up over the map", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  await page.locator("#global-state-button").click();

  expect(await getGlobalDialogResourceNames(page))
    .toEqual(["Food 🥕", "Ore 🪨", "Water 💧", "Energy ⚡", "Stone 🧱", "Fuel 🛢️", "Work 🛠️", "Wood 🪵", "Metal ⚙️"]);
});

test("shows the planet's imports and exports over the map", async ({ page }) => {
  await storeSektorSendingOutFood(page, "Beta");
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  await page.locator("#global-state-button").click();

  await expectScreenshot(page, "global-state-dialog", "#global-state-dialog");
});

// The dialog stands at the size of the sektor's own panel, so that the one reads as the other seen
// for the whole planet rather than as something else again.
test("stands the planet's list at the size of the sektor's own panel", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");
  const panelWidth = await page.locator("#sektor-state-panel").evaluate(panel => panel.offsetWidth);

  await page.locator("#global-state-button").click();

  expect(await page.locator("#global-state-dialog").evaluate(dialog => dialog.offsetWidth))
    .toEqual(panelWidth);
});

test("puts the planet's list away when the x in its corner is clicked", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");
  await page.locator("#global-state-button").click();

  await page.locator("#global-state-close-button").click();

  await expect(page.locator("#global-state-dialog")).toHaveCount(0);
});

// More resources than the dialog holds are scrolled through inside it, leaving the dialog the size
// it has, and no bar is drawn down the side of them.
test("scrolls the planet's resources without a bar when there are more than the dialog holds", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");

  await page.locator("#global-state-button").click();

  const scrolling = await page.locator("#global-state-dialog .global-state-list").evaluate(list => {
    list.scrollTop = list.scrollHeight;
    return {
      taller: list.scrollHeight > list.clientHeight,
      scrolledPast: list.scrollTop > 0,
      barWidth: list.offsetWidth - list.clientWidth,
    };
  });

  expect(scrolling).toEqual({ taller: true, scrolledPast: true, barWidth: 0 });
});

// A sektor of a refinery, a house and a processor, which between them move more resources than any
// dialog shows at once.
async function storeSektorMovingManyResources(page: Page, sektorId: string) {
  await page.evaluate(sektorId => {
    localStorage.setItem("sektors", JSON.stringify([
      { id: "Alpha", name: "Alpha", owner: "Tester" },
      { id: sektorId, name: sektorId, owner: "Tester" },
    ]));
    localStorage.setItem(`sektor_${sektorId}`, JSON.stringify({
      locationProperties: { ore: [[6], [6], [6]] },
      buildings: [
        { type: "TestRefinery", location: { x: 0, y: 0 } },
        { type: "TestHouse", location: { x: 1, y: 0 } },
        { type: "TestProcessor", location: { x: 2, y: 0 } },
        { type: "TestHub", location: { x: 0, y: 1 } },
      ],
    }));
  }, sektorId);
}

// A mandate of the player asking for more Stone than any test sektor sends out, so that it is told of
// on the map from the moment it opens, whatever is built.
async function storeMandateNeverCompleted(page: Page) {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: "Tester", completed: false, criteria: [{ type: "minimumExport", resourceName: "Stone", amount: 50 }] },
  ])));
}

// What every resource row of the planet's list says while it stands over the map.
function getGlobalDialogRows(page: Page) {
  return page.locator("#global-state-dialog .global-state-item").evaluateAll(items =>
    items.map(item => {
      const cells = item.querySelectorAll("span");
      return {
        resource: cells[0].textContent,
        imported: cells[1].textContent,
        exported: cells[2].textContent,
      };
    })
  );
}

// The column the resources stand in the order of is named in white, so the player sees what order
// they are looking at.
test("names the column the planet's list over the map is in the order of in white", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");
  await page.locator("#global-state-button").click();

  await page.locator('#global-state-dialog .global-state-sort[data-sort-order="exported"]').click();

  expect(await getGlobalDialogSortColors(page)).toEqual({
    resource: "rgb(153, 153, 153)",
    imported: "rgb(153, 153, 153)",
    exported: "rgb(255, 255, 255)",
  });
});

// The colour each column of the planet's list over the map is named in, with the mouse away from
// all of them.
async function getGlobalDialogSortColors(page: Page) {
  await page.mouse.move(0, 0);
  return page.locator("#global-state-dialog .global-state-sort").evaluateAll(sortButtons =>
    Object.fromEntries(sortButtons.map(sortButton =>
      [(sortButton as HTMLElement).dataset.sortOrder, getComputedStyle(sortButton).color]))
  );
}

// The planet's list over the map is asked for its order the same way as the one beside the sektors:
// by clicking the column the player is looking down.
test("puts the planet's resources in the order of their names when the resource column of the planet's list is clicked", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestProcessor");
  await page.locator("#global-state-button").click();

  await page.locator('#global-state-dialog .global-state-sort[data-sort-order="resource"]').click();

  expect(await getGlobalDialogResourceNames(page))
    .toEqual(["Energy ⚡", "Food 🥕", "Fuel 🛢️", "Metal ⚙️", "Ore 🪨", "Stone 🧱", "Water 💧", "Wood 🪵", "Work 🛠️"]);
});

// The resources of the planet's list, in the order they stand in while it is over the map.
function getGlobalDialogResourceNames(page: Page) {
  return page.locator("#global-state-dialog .global-state-item .global-state-resource")
    .evaluateAll(cells => cells.map(cell => cell.textContent));
}

// Advice a player has already read is left exactly where it is, and advice with something new to
// say goes to the top of the stack, so that the newest is always the one read first.
test("puts the message it has just changed at the top of the stack", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator("#mandate-message-1").waitFor();

  await placeHub(page);
  await placeBuilding(page, "TestHabitat");

  expect(await page.locator(".message").evaluateAll(messages => messages.map(message => message.id)))
    .toEqual([
      "direction-message-Increase-Hapiness",
      "habitat-shortage-message-Care",
      "mandate-message-1",
      "direction-message-Decrease-import-of-Water",
      "direction-message-Decrease-import-of-Ore",
    ]);
});

// A player looking at the map rather than at the messages still catches that the advice changed,
// because the message which changed flashes.
test("flashes a message with something new to say", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);

  await placeBuilding(page, "TestHabitat");

  expect(await page.locator(".message").evaluateAll(messages => messages.map(message => ({
    flashing: message.classList.contains("message-flashing"),
    animation: getComputedStyle(message).animationName,
    seconds: getComputedStyle(message).animationDuration,
    times: getComputedStyle(message).animationIterationCount,
  })))).toEqual([
    { flashing: true, animation: "message-flash", seconds: "1s", times: "2" },
    { flashing: true, animation: "message-flash", seconds: "1s", times: "2" },
    { flashing: true, animation: "message-flash", seconds: "1s", times: "2" },
    { flashing: true, animation: "message-flash", seconds: "1s", times: "2" },
  ]);
});

// Every resource a message names is a thing to point at, not a word of the sentence.
test("names every resource of a message as a thing of its own", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);

  await placeBuilding(page, "TestHabitat");

  expect(await page.locator("#habitat-shortage-message-Care .message-resource")
    .evaluateAll(resources => resources.map(resource => resource.textContent)))
    .toEqual(["Care 🩺"]);
});

// The tool is put down and the panel of the building just put up closed, so that what is on the map
// is only what the pointing marks.
async function deselectEverything(page: Page) {
  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  await canvas.click({ position: { x: canvasBox!.width / 2 + 200, y: canvasBox!.height / 2 + 120 } });
  await page.waitForTimeout(200);
}

// Pointing at a resource says what the whole sektor does with it: the processor making Wood stands
// out in green and the refinery taking it in in red.
test("highlights buildings making a resource in green and buildings taking it in in red", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  const centerX = canvasBox!.width / 2;
  const centerY = canvasBox!.height / 2;
  await placeHub(page);
  await placeBuildingAt(page, "TestProcessor", { x: centerX - 60, y: centerY - 20 });
  await placeBuildingAt(page, "TestRefinery", { x: centerX + 60, y: centerY - 20 });
  await deselectEverything(page);

  await page.locator(".ss-row", { hasText: "Wood" }).first().hover();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "output-hover-highlight", MIDDLE_OF_MAP);
});

// TestKiln takes in Construction for its size but does nothing with it, so pointing at Construction
// marks it in red as a building needing it, with its share of the import.
test("marks a building needing the resource pointed at for having been built", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  const centerX = canvasBox!.width / 2;
  const centerY = canvasBox!.height / 2;
  await placeHub(page);
  await placeBuildingAt(page, "TestProcessor", { x: centerX - 60, y: centerY - 20 });
  await placeBuildingAt(page, "TestKiln", { x: centerX + 60, y: centerY - 20 });
  await deselectEverything(page);

  await page.locator(".ss-row", { hasText: "Construction" }).first().hover();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "construction-hover-highlight", MIDDLE_OF_MAP);
});

async function placeBuildingAt(page: Page, buildingName: string, position: { x: number; y: number }) {
  await page.locator(`.building-item[data-building-name="${buildingName}"]`).click();
  await page.waitForTimeout(100);
  await page.locator("#canvas-container > canvas").click({ position });
  await page.waitForTimeout(200);
}

// A sektor's people are as happy as the habitats they live in can make them, which the header says
// beside everything else known about the sektor.
test("says how happy the sektor's people are", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  await placeHub(page);
  await placeBuildingAt(page, "TestCarer", { x: canvasBox!.width / 2 - 60, y: canvasBox!.height / 2 - 20 });

  await placeBuildingAt(page, "TestHabitat", { x: canvasBox!.width / 2 + 60, y: canvasBox!.height / 2 - 20 });

  expect(await page.locator("#sektor-stats .sektor-stat").evaluateAll(stats => stats.map(stat => ({
    tooltip: stat.querySelector(".sektor-stat-icon")!.getAttribute("data-title"),
    value: stat.querySelector(".sektor-stat-value")!.textContent,
  })))).toEqual([
    { tooltip: "Buildings", value: "3 %" },
    { tooltip: "Hapiness", value: "5 / 5 (100 %)" },
    { tooltip: "Deforestation", value: "0 / 0 (0 %)" },
  ]);
});

// A habitat whose people are going without is still somewhere people live, so how happy they are is
// still said — it is simply nothing.
test("says the people of a sektor whose habitat goes without are happy at nothing", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);

  await placeBuilding(page, "TestHabitat");

  await expect(page.locator('#sektor-stats .sektor-stat-icon[data-title="Hapiness"]')).toHaveCount(1);
});

// How happy a sektor's people are is always said, even of a sektor nobody lives in yet.
test("says how happy the people of a sektor with no habitat are", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  await expect(page.locator('#sektor-stats .sektor-stat:has(.sektor-stat-icon[data-title="Hapiness"]) .sektor-stat-value'))
    .toHaveText("0 / 0 (0 %)");
});

test("shows the hapiness of a sektor in its header", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  await placeHub(page);
  await placeBuildingAt(page, "TestCarer", { x: canvasBox!.width / 2 - 60, y: canvasBox!.height / 2 - 20 });

  await placeBuildingAt(page, "TestHabitat", { x: canvasBox!.width / 2 + 60, y: canvasBox!.height / 2 - 20 });

  await expectScreenshot(page, "sektor-hapiness-stat", "#sektor-title");
});

// A building which is no habitat, left without a local resource, stands idle, which the player is
// warned of by the resource it goes without. TestClinic needs Care, which nothing in the sektor makes.
test("warns of what the sektor's buildings other than habitats are going without", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);

  await placeBuilding(page, "TestClinic");

  await expect(page.locator('[id^="building-shortage-message-"]'))
    .toHaveText("⚠️ Some buildings are short of Care 🩺");
});

// A habitat left without what its people need makes them complain, and they complain of the thing
// itself rather than of something being amiss, so the player knows what to see to.
test("complains of what the sektor's habitats are going without", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);

  await placeBuilding(page, "TestHabitat");

  await expect(page.locator('[id^="habitat-shortage-message-"]'))
    .toHaveText("ℹ️ Citizens are complaining about shortage of Care 🩺");
});

// The habitat and the clinic both go without Care, which nothing in the sektor makes. Their warning
// signs are shown only while the Care of the message telling of them is pointed at.
test("shows the warning signs of the buildings going without the resource of a shortage message while it is pointed at", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuildingAtOffset(page, "TestHabitat", 60);
  await placeBuildingAtOffset(page, "TestClinic", -60);
  await deselectEverything(page);

  const shownWarningSigns: Record<string, number> = { "nothing pointed at": await page.locator(".warning-sign").count() };
  for (const messageId of ["habitat-shortage-message-Care", "building-shortage-message-Care"]) {
    await page.locator(`#${messageId} .message-resource`).hover();
    await page.waitForTimeout(100);
    shownWarningSigns[messageId] = await page.locator(".warning-sign").count();
  }
  await page.mouse.move(5, 400);
  await page.waitForTimeout(100);
  shownWarningSigns["pointed away"] = await page.locator(".warning-sign").count();

  expect(shownWarningSigns).toEqual({
    "nothing pointed at": 0,
    "habitat-shortage-message-Care": 1,
    "building-shortage-message-Care": 1,
    "pointed away": 0,
  });
});

test("shows the warning sign of the habitat going without the resource complained of", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestHabitat");
  await deselectEverything(page);

  await page.locator('[id^="habitat-shortage-message-"] .message-resource').hover();
  await page.waitForTimeout(200);

  await expectMapScreenshot(page, "habitat-shortage-warning-sign", MIDDLE_OF_MAP);
});

// A shortage seen to is no longer complained of.
test("stops complaining once the habitat is given what it was going without", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  const canvas = page.locator("#canvas-container > canvas");
  const canvasBox = await canvas.boundingBox();
  await placeHub(page);
  await placeBuildingAt(page, "TestHabitat", { x: canvasBox!.width / 2 + 60, y: canvasBox!.height / 2 - 20 });

  await placeBuildingAt(page, "TestCarer", { x: canvasBox!.width / 2 - 60, y: canvasBox!.height / 2 - 20 });

  await expect(page.locator('[id^="habitat-shortage-message-"]')).toHaveCount(0);
});

test("complains of nothing in a sektor with no habitat", async ({ page }) => {
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);

  await placeBuilding(page, "TestProcessor");

  await expect(page.locator('[id^="habitat-shortage-message-"]')).toHaveCount(0);
});

// A message says which kind it is before it says anything else: what is worth knowing is told, what
// the player is doing against the planet is warned of. A mandate says nothing in front of its number,
// being told apart by its colour instead.
test("tells what is worth knowing apart from what the player is warned of", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);
  await placeFactoryBesideSmokestack(page);

  await placeBuildingAtOffset(page, "TestHabitat", 60);

  expect(await page.locator(".message").evaluateAll(messages => messages.map(message => ({
    id: message.id,
    kind: message.className.replace("message ", "").replace(" message-flashing", ""),
    saidFirst: message.textContent!.slice(0, 2).trim(),
  })))).toEqual([
    { id: "direction-message-Increase-Hapiness", kind: "message-direction", saidFirst: "ℹ️" },
    { id: "habitat-shortage-message-Care", kind: "message-information", saidFirst: "ℹ️" },
    { id: "pollution-message", kind: "message-warning", saidFirst: "⚠️" },
    { id: "direction-message-Decrease-import-of-Energy", kind: "message-direction", saidFirst: "ℹ️" },
    { id: "mandate-message-1", kind: "message-mandate", saidFirst: "1" },
    { id: "direction-message-Decrease-import-of-Water", kind: "message-direction", saidFirst: "ℹ️" },
  ]);
});

test("shows what the player is told and what they are warned of", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);
  await placeFactoryBesideSmokestack(page);

  await placeBuildingAtOffset(page, "TestHabitat", 60);

  await expectScreenshot(page, "information-and-warning-messages", "#messages");
});

// A building put up a little to one side of the middle of the map, so that several stand on ground
// of their own.
async function placeBuildingAtOffset(page: Page, buildingName: string, offsetFromMiddle: number) {
  const canvasBox = await page.locator("#canvas-container > canvas").boundingBox();
  await placeBuildingAt(page, buildingName, {
    x: canvasBox!.width / 2 + offsetFromMiddle,
    y: canvasBox!.height / 2 - 20,
  });
}

// Several messages stand over a good part of the map, so the top-most one carries a button to put
// them away; a single message carries none.
test("puts a collapse button on the top-most of several messages", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await page.locator("#mandate-message-1").waitFor();
  const collapseButtonsBeforeBuilding = await getMessageIdsWithCollapseButton(page);

  await placeHub(page);
  await placeBuilding(page, "TestHabitat");

  expect({
    beforeBuilding: collapseButtonsBeforeBuilding,
    afterBuilding: await getMessageIdsWithCollapseButton(page),
  }).toEqual({
    beforeBuilding: ["mandate-message-1"],
    afterBuilding: ["direction-message-Increase-Hapiness"],
  });
});

test("stacks what the player is told one message beneath the other, the top-most carrying the collapse button", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });

  await placeHub(page);
  await placeBuilding(page, "TestHabitat");

  await expectScreenshot(page, "messages-collapse-button", "#messages");
});

// A player who wants the map rather than the advice puts it away, all but the newest.
test("hides all but the top-most message when the collapse button is clicked", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestHabitat");

  await page.locator("#messages-collapse-button").click();

  expect(await page.locator(".message").evaluateAll(messages => messages.map(message => ({
    id: message.id,
    shown: getComputedStyle(message).display !== "none",
  })))).toEqual([
    { id: "direction-message-Increase-Hapiness", shown: true },
    { id: "habitat-shortage-message-Care", shown: false },
    { id: "mandate-message-1", shown: false },
    { id: "direction-message-Decrease-import-of-Water", shown: false },
    { id: "direction-message-Decrease-import-of-Ore", shown: false },
  ]);
});

// With the messages put away there is nothing left for the collapse button to put away.
test("hides the collapse button once the messages are collapsed", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestHabitat");

  await page.locator("#messages-collapse-button").click();

  await expect(page.locator("#messages-collapse-button")).toBeHidden();
});

// Advice which changes while the messages are put away is still the newest, so it is the one left
// standing, and it flashes like any other so that the player catches that it changed.
test("shows and flashes a message which changes while the messages are collapsed", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeFactoryBesideSmokestack(page);
  await page.locator("#messages-collapse-button").click();

  await placeBuildingAtOffset(page, "TestHabitat", 60);

  expect(await page.locator(".message").evaluateAll(messages => messages.map(message => ({
    id: message.id,
    shown: getComputedStyle(message).display !== "none",
    flashing: message.classList.contains("message-flashing"),
  })))).toEqual([
    { id: "direction-message-Increase-Hapiness", shown: true, flashing: true },
    { id: "habitat-shortage-message-Care", shown: false, flashing: true },
    { id: "pollution-message", shown: false, flashing: true },
    { id: "direction-message-Decrease-import-of-Energy", shown: false, flashing: true },
    { id: "mandate-message-1", shown: false, flashing: true },
    { id: "direction-message-Decrease-import-of-Water", shown: false, flashing: true },
  ]);
});

test("shows only the top-most message once the messages are collapsed", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestHabitat");

  await page.locator("#messages-collapse-button").click();

  await expectScreenshot(page, "messages-collapsed", "#messages");
});

// The messages which carry a collapse button, top-most first.
function getMessageIdsWithCollapseButton(page: Page) {
  return page.locator(".message:has(#messages-collapse-button)")
    .evaluateAll(messages => messages.map(message => message.id));
}

// Messages put away can be brought back from the one left standing.
test("puts an expand button on the message left standing once the messages are collapsed", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestHabitat");

  await page.locator("#messages-collapse-button").click();

  expect(await getShownToggleButtons(page)).toEqual({
    collapse: [],
    expand: ["direction-message-Increase-Hapiness"],
  });
});

test("shows the expand button on the message left standing", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestHabitat");

  await page.locator("#messages-collapse-button").click();

  await expectScreenshot(page, "messages-expand-button", "#messages");
});

// Brought back, the messages stand as they did before they were put away, ready to be put away
// again.
test("shows all messages again when the expand button is clicked", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeBuilding(page, "TestHabitat");
  await page.locator("#messages-collapse-button").click();

  await page.locator("#messages-expand-button").click();

  expect({
    shownMessages: await page.locator(".message").evaluateAll(messages => messages.map(message => ({
      id: message.id,
      shown: getComputedStyle(message).display !== "none",
    }))),
    toggleButtons: await getShownToggleButtons(page),
  }).toEqual({
    shownMessages: [
      { id: "direction-message-Increase-Hapiness", shown: true },
      { id: "habitat-shortage-message-Care", shown: true },
      { id: "mandate-message-1", shown: true },
      { id: "direction-message-Decrease-import-of-Water", shown: true },
      { id: "direction-message-Decrease-import-of-Ore", shown: true },
    ],
    toggleButtons: {
      collapse: ["direction-message-Increase-Hapiness"],
      expand: [],
    },
  });
});

// A single message has nothing behind it to bring back. The player's only sektor moves nothing, so
// no direction is told beside the mandate.
test("puts no expand button on a single message", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: "Tester" }])));
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");

  await page.locator("#mandate-message-1").waitFor();

  await expect(page.locator("#messages-expand-button")).toHaveCount(0);
});

// The messages whose collapse or expand button the player can see, top-most first.
async function getShownToggleButtons(page: Page) {
  const messageIdsWithShownButton = (buttonId: string) => page.locator(".message")
    .evaluateAll((messages, buttonId) => messages
      .filter(message => {
        const button = message.querySelector(`#${buttonId}`);
        return button !== null && getComputedStyle(button).display !== "none"
          && getComputedStyle(message).display !== "none";
      })
      .map(message => message.id), buttonId);

  return {
    collapse: await messageIdsWithShownButton("messages-collapse-button"),
    expand: await messageIdsWithShownButton("messages-expand-button"),
  };
}

// The player is told how many messages are put away, all of them but the one left standing.
test("tells on the expand button how many messages are collapsed", async ({ page }) => {
  await storeSektorMovingManyResources(page, "Beta");
  await storeMandateNeverCompleted(page);
  await page.goto("/sektor.html?id=Alpha&test=true");
  await page.locator('#canvas-container[data-rendered="true"]').waitFor({ timeout: 5000 });
  await placeHub(page);
  await placeFactoryBesideSmokestack(page);
  await placeBuildingAtOffset(page, "TestHabitat", 60);

  await page.locator("#messages-collapse-button").click();

  expect(await page.locator("#messages-expand-button")
    .evaluate(button => getComputedStyle(button, "::after").content)).toEqual('"5"');
});
