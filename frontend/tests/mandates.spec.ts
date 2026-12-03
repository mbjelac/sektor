import { test, expect, Page } from "@playwright/test";
import { makeSektorsByHand } from "./test-utils";

const CURRENT_PLAYER = "Tester";

test.beforeEach(async ({ page }) => {
  await makeSektorsByHand(page);
  // Stored from the login page, so that the storage is not put back on every later navigation.
  await page.goto("/login.html");
  await page.evaluate(currentPlayer => localStorage.setItem("username", currentPlayer), CURRENT_PLAYER);
});

// A mandate asking for some Wood exported and at most some Water imported, which nobody owns yet.
async function storeUnclaimedMandate(page: Page) {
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
}

// A mandate is claimed only from its popup, so the row offers nothing to click but itself.
test("offers no Claim button on a mandate of the list", async ({ page }) => {
  await storeUnclaimedMandate(page);

  await page.goto("/?test=true");

  expect(await page.locator("#mandate-panel .mandate-item button").count()).toEqual(0);
});

test("shows a mandate free to claim in a popup when it is clicked", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-dialog").evaluate(dialog => ({
    isVisible: dialog.checkVisibility(),
    mandateNumber: (dialog as HTMLElement).dataset.mandateNumber,
  }))).toEqual({ isVisible: true, mandateNumber: "3" });
});

test("titles the popup of a mandate Mandate followed by its number", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-dialog .dialog-title").textContent()).toEqual("Mandate 3");
});

test("makes the player the owner of a mandate claimed from its popup and closes the popup", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();
  await page.locator("#mandate-claim-button").click();

  expect(await page.evaluate(() => ({
    owners: JSON.parse(localStorage.getItem("mandates")!).map((mandate: { owner: string | null }) => mandate.owner),
    isPopupShown: document.getElementById("mandate-dialog") !== null,
    listedMandates: document.querySelectorAll("#mandate-panel .mandate-item").length,
  }))).toEqual({ owners: [CURRENT_PLAYER, null], isPopupShown: false, listedMandates: 1 });
});

// The player works on 3 mandates not yet completed, as many as they may, so the mandate free to claim
// cannot be claimed.
async function storeThreeIncompleteMandatesAndOneFree(page: Page) {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    ...[1, 2, 3].map(mandateNumber => ({
      number: mandateNumber,
      owner: currentPlayer,
      completed: false,
      criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12 }],
    })),
    { number: 4, owner: null, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12 }] },
  ])), CURRENT_PLAYER);
}

test("offers no Claim button on a mandate while the player works on 3 mandates not yet completed", async ({ page }) => {
  await storeThreeIncompleteMandatesAndOneFree(page);
  await page.goto("/?test=true");
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="unclaimed"]').click();

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-dialog").evaluate(dialog => ({
    isShown: dialog.checkVisibility(),
    hasClaimButton: dialog.querySelector("#mandate-claim-button") !== null,
  }))).toEqual({ isShown: true, hasClaimButton: false });
});

// Where Claim would stand, the player is told in red why they cannot claim the mandate.
test("tells the player in place of Claim that they cannot claim more while they work on 3 mandates", async ({ page }) => {
  await storeThreeIncompleteMandatesAndOneFree(page);
  await page.goto("/?test=true");
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="unclaimed"]').click();

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-dialog").evaluate(dialog => {
    const refusal = dialog.querySelector<HTMLElement>("#mandate-claim-refusal")!;
    const closeBox = dialog.querySelector("#mandate-close-button")!.getBoundingClientRect();
    const refusalBox = refusal.getBoundingClientRect();
    return {
      lines: refusal.innerText.split("\n"),
      color: getComputedStyle(refusal).color,
      isRightOfClose: refusalBox.left > closeBox.right,
      rightEdgesMeet: Math.round(refusalBox.right) === Math.round(dialog.querySelector(".mandate-dialog-buttons")!.getBoundingClientRect().right),
    };
  })).toEqual({
    lines: ["Too many", "incomplete mandates!"],
    color: "rgb(255, 107, 107)",
    isRightOfClose: true,
    rightEdgesMeet: true,
  });
});

// The player holds a mandate exporting at least 12 Wood. Of the mandates free to claim, the one
// exporting at least 30 Wood shares its criterion; the one exporting at least 5 Ore does not.
async function storeHeldWoodMandateAndTwoFree(page: Page) {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: currentPlayer, completed: false, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12 }] },
    { number: 2, owner: null, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 30 }] },
    { number: 3, owner: null, criteria: [{ type: "minimumExport", resourceName: "Ore", amount: 5 }] },
  ])), CURRENT_PLAYER);
}

test("warns at the end of the row of a mandate free to claim sharing a criterion with one of the player's", async ({ page }) => {
  await storeHeldWoodMandateAndTwoFree(page);
  await page.goto("/?test=true");

  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="unclaimed"]').click();

  expect(await page.locator("#mandate-panel .mandate-item").evaluateAll(items => items.map(item => {
    const warning = item.querySelector(".mandate-held-criterion-warning");
    return {
      mandateNumber: (item as HTMLElement).dataset.mandateNumber,
      warning: warning?.textContent ?? null,
      isAtEnd: warning !== null && Math.round(warning.getBoundingClientRect().right) === Math.round(item.getBoundingClientRect().right
        - parseFloat(getComputedStyle(item).paddingRight) - parseFloat(getComputedStyle(item).borderRightWidth)),
    };
  }))).toEqual([
    { mandateNumber: "2", warning: "⚠️", isAtEnd: true },
    { mandateNumber: "3", warning: null, isAtEnd: false },
  ]);
});

// Under what the mandate asks for stands, below a small white heading, the criterion of the player's
// own mandate it shares, told the same way; and there is no Claim button.
test("tells in the popup of a mandate sharing a criterion with the player's which one they hold, and offers no Claim", async ({ page }) => {
  await storeHeldWoodMandateAndTwoFree(page);
  await page.goto("/?test=true");
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="unclaimed"]').click();

  await page.locator('#mandate-panel .mandate-item[data-mandate-number="2"]').click();

  expect(await page.locator("#mandate-dialog").evaluate(dialog => {
    const heading = dialog.querySelector<HTMLElement>(".mandate-held-criteria-heading")!;
    return {
      heading: heading.textContent,
      headingColor: getComputedStyle(heading).color,
      criteria: [...dialog.querySelectorAll(".mandate-description-line")].map(line => line.textContent),
      hasClaimButton: dialog.querySelector("#mandate-claim-button") !== null,
    };
  })).toEqual({
    heading: "Already claimed:",
    headingColor: "rgb(255, 255, 255)",
    criteria: ["Export at least 30 🪵 Wood", "Export at least 12 🪵 Wood"],
    hasClaimButton: false,
  });
});

// Three mandates free to claim ask for Wood exported, in different amounts, and one for Ore exported.
async function storeThreeWoodMandatesAndOneOre(page: Page) {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12 }] },
    { number: 2, owner: null, criteria: [{ type: "minimumExport", resourceName: "Ore", amount: 5 }] },
    { number: 3, owner: null, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 30 }] },
    { number: 4, owner: null, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 20 }] },
  ])));
}

test("lists only one of the mandates free to claim asking for the same", async ({ page }) => {
  await storeThreeWoodMandatesAndOneOre(page);

  await page.goto("/?test=true");

  expect(await page.locator("#mandate-panel .mandate-item").evaluateAll(items =>
    items.map(item => (item as HTMLElement).dataset.mandateNumber)))
    .toEqual(["1", "2"]);
});

// Once the oldest mandate asking for Wood exported is claimed, the next oldest of them, 3, is listed in
// its place, warned of, as the player now holds that criterion. The mandate made in place of the one
// claimed is drawn at random, so only the mandates asking for Wood that were there before are looked at.
test("lists the next oldest of the mandates asking for the same once the one listed is claimed", async ({ page }) => {
  await storeThreeWoodMandatesAndOneOre(page);
  await page.goto("/?test=true");
  await page.locator('#mandate-panel .mandate-item[data-mandate-number="1"]').click();
  await page.locator("#mandate-claim-button").click();

  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="unclaimed"]').click();

  expect(await page.locator("#mandate-panel .mandate-item").evaluateAll(items => items
    .filter(item => ["1", "3", "4"].includes((item as HTMLElement).dataset.mandateNumber!))
    .map(item => ({
      mandateNumber: (item as HTMLElement).dataset.mandateNumber,
      isWarned: item.querySelector(".mandate-held-criterion-warning") !== null,
    }))))
    .toEqual([{ mandateNumber: "3", isWarned: true }]);
});

// No building there is makes Stone, so a mandate asking for Stone sent out cannot be completed and is
// not listed; Wood is made by the processor, and at most so much pollution can always be kept to.
test("does not list a mandate free to claim asking for what no available building makes", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, criteria: [{ type: "minimumExport", resourceName: "Stone", amount: 5 }] },
    { number: 2, owner: null, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 5 }] },
    { number: 3, owner: null, criteria: [{ type: "maximumPollution", amount: 60 }] },
  ])));

  await page.goto("/?test=true");

  expect(await page.locator("#mandate-panel .mandate-item").evaluateAll(items =>
    items.map(item => (item as HTMLElement).dataset.mandateNumber)))
    .toEqual(["2", "3"]);
});

// A mandate the player has claimed stays theirs to see, even when no available building makes what it
// asks for; they may give it up.
test("lists a mandate of the player's own asking for what no available building makes", async ({ page }) => {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: currentPlayer, completed: false, criteria: [{ type: "minimumExport", resourceName: "Stone", amount: 5 }] },
  ])), CURRENT_PLAYER);
  await page.goto("/?test=true");

  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="own"]').click();

  expect(await page.locator("#mandate-panel .mandate-item").evaluateAll(items =>
    items.map(item => (item as HTMLElement).dataset.mandateNumber)))
    .toEqual(["1"]);
});

// A claimed mandate is no longer waiting to be claimed, so a new one, owned by nobody, takes its place.
test("makes a new mandate in place of one claimed", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();
  await page.locator("#mandate-claim-button").click();

  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("mandates")!)
    .map((mandate: { number: number; owner: string | null }) => ({ number: mandate.number, owner: mandate.owner }))))
    .toEqual([{ number: 3, owner: "Tester" }, { number: 4, owner: null }]);
});

// A mandate just claimed is shown among the player's own, the list turning to them and scrolling down
// to it below the many the player already has. Those are all completed and ask for Wood, not Ore, so
// none of them stands in the way of claiming another.
test("lists the player's own mandates with the one just claimed in view", async ({ page }) => {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    ...Array.from({ length: 20 }, (_, mandateIndex) => ({
      number: mandateIndex + 1,
      owner: currentPlayer,
      completed: true,
      criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 5 }],
    })),
    { number: 21, owner: null, criteria: [{ type: "minimumExport", resourceName: "Ore", amount: 12 }] },
  ])), CURRENT_PLAYER);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();
  await page.locator("#mandate-claim-button").click();

  expect(await page.locator("#mandate-panel").evaluate(mandatePanel => {
    const panelBox = mandatePanel.getBoundingClientRect();
    const headerBox = mandatePanel.querySelector(".mandate-header")!.getBoundingClientRect();
    const claimedBox = mandatePanel.querySelector('.mandate-item[data-mandate-number="21"]')!.getBoundingClientRect();
    return {
      selectedFilters: [...mandatePanel.querySelectorAll<HTMLElement>(".mandate-filter-button.selected")]
        .map(filterButton => filterButton.dataset.mandateFilter),
      isScrolled: mandatePanel.querySelector(".mandate-list")!.scrollTop > 0,
      isClaimedInView: claimedBox.top >= headerBox.bottom && claimedBox.bottom <= panelBox.bottom,
    };
  })).toEqual({ selectedFilters: ["own"], isScrolled: true, isClaimedInView: true });
});

test("leaves the mandate unclaimed and closes the popup when Close is clicked", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();
  await page.locator("#mandate-close-button").click();

  expect(await page.evaluate(() => ({
    owners: JSON.parse(localStorage.getItem("mandates")!).map((mandate: { owner: string | null }) => mandate.owner),
    isPopupShown: document.getElementById("mandate-dialog") !== null,
  }))).toEqual({ owners: [null], isPopupShown: false });
});

test("shows Close on the left and Claim on the right along the bottom of the popup", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();

  await expect(page.locator("#mandate-dialog")).toHaveScreenshot("mandate-dialog.png", { maxDiffPixelRatio: 0 });
});

test("tells what the mandate asks for in full in its popup, a line for every criterion", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-dialog .mandate-description-line").allTextContents()).toEqual([
    "Export at least 12 🪵 Wood",
    "Import at most 7 💧 Water",
  ]);
});

test("makes the popup of a mandate 30% of the window high", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();

  const heights = await page.locator("#mandate-dialog").evaluate(dialog => ({
    popup: dialog.getBoundingClientRect().height,
    thirtyPercentOfWindow: window.innerHeight * 0.3,
  }));
  expect(heights.popup).toEqual(heights.thirtyPercentOfWindow);
});

// More criteria than the popup holds are scrolled through between its title and its buttons, with no
// bar drawn for doing it.
test("scrolls a long list of criteria in the popup without a bar", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    {
      number: 1,
      owner: null,
      criteria: Array.from({ length: 20 }, (_, index) => ({ type: "minimumExport", resourceName: "Wood", amount: index + 5 })),
    },
  ])));
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();

  const buttonsBottomBeforeScrolling = (await page.locator("#mandate-claim-button").boundingBox())!.y;
  const scrolling = await page.locator("#mandate-dialog .mandate-description").evaluate(description => {
    description.scrollTop = description.scrollHeight;
    return {
      taller: description.scrollHeight > description.clientHeight,
      scrolledPast: description.scrollTop > 0,
      barWidth: description.offsetWidth - description.clientWidth,
    };
  });
  const buttonsBottomAfterScrolling = (await page.locator("#mandate-claim-button").boundingBox())!.y;

  expect({ ...scrolling, buttonsMoved: buttonsBottomBeforeScrolling !== buttonsBottomAfterScrolling })
    .toEqual({ taller: true, scrolledPast: true, barWidth: 0, buttonsMoved: false });
});

// Free-to-claim mandates are listed when the page opens, so their button is underlined.
test("shows the buttons choosing which mandates are listed beside the title", async ({ page }) => {
  await storeMandatesOfEveryOwner(page);
  await page.goto("/?test=true");

  await expect(page.locator("#mandate-panel .mandate-header")).toHaveScreenshot("mandate-header.png", { maxDiffPixelRatio: 0 });
});

// Ada's mandate is neither free to claim nor the player's own, so it is never listed.
async function storeMandatesOfEveryOwner(page: Page) {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, criteria: [] },
    { number: 2, owner: currentPlayer, criteria: [] },
    { number: 3, owner: "Ada", criteria: [] },
  ])), CURRENT_PLAYER);
}

function getListing(page: Page) {
  return page.evaluate(() => ({
    title: document.querySelector("#mandate-panel .list-title")!.textContent,
    mandates: [...document.querySelectorAll("#mandate-panel .mandate-number")].map(mandateNumber => mandateNumber.textContent),
    selectedFilter: document.querySelector<HTMLElement>("#mandate-panel .mandate-filter-button.selected")!.dataset.mandateFilter,
  }));
}

test("opens on the mandates free to claim, titled Available mandates", async ({ page }) => {
  await storeMandatesOfEveryOwner(page);

  await page.goto("/?test=true");

  expect(await getListing(page)).toEqual({ title: "Available mandates", mandates: ["1"], selectedFilter: "unclaimed" });
});

test("lists the player's own mandates when their button is clicked", async ({ page }) => {
  await storeMandatesOfEveryOwner(page);
  await page.goto("/?test=true");

  await page.locator('.mandate-filter-button[data-mandate-filter="own"]').click();

  expect(await getListing(page)).toEqual({ title: "My mandates", mandates: ["2"], selectedFilter: "own" });
});

test("lists the mandates free to claim again when their button is clicked", async ({ page }) => {
  await storeMandatesOfEveryOwner(page);
  await page.goto("/?test=true");

  await page.locator('.mandate-filter-button[data-mandate-filter="own"]').click();
  await page.locator('.mandate-filter-button[data-mandate-filter="unclaimed"]').click();

  expect(await getListing(page)).toEqual({ title: "Available mandates", mandates: ["1"], selectedFilter: "unclaimed" });
});

// A mandate the player owns is theirs already, so it offers nothing to claim.
test("shows the player's own mandate without a Claim button", async ({ page }) => {
  await storeMandatesOfEveryOwner(page);
  await page.goto("/?test=true");

  await page.locator('.mandate-filter-button[data-mandate-filter="own"]').click();

  expect(await page.locator("#mandate-panel .mandate-item .claim-button").count()).toEqual(0);
});

// A player without a mandate of their own has nothing to choose between.
test("shows a player with no mandates of their own the mandates free to claim and no buttons", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, criteria: [] },
    { number: 3, owner: "Ada", criteria: [] },
  ])));

  await page.goto("/?test=true");

  expect(await page.evaluate(() => ({
    title: document.querySelector("#mandate-panel .list-title")!.textContent,
    mandates: [...document.querySelectorAll("#mandate-panel .mandate-number")].map(mandateNumber => mandateNumber.textContent),
    filterButtons: document.querySelectorAll("#mandate-panel .mandate-filter-button").length,
  }))).toEqual({ title: "Available mandates", mandates: ["1"], filterButtons: 0 });
});

// Claiming a first mandate gives the player something of their own to look at.
test("shows the buttons once the player has claimed a mandate", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();
  await page.locator("#mandate-claim-button").click();

  expect(await page.locator("#mandate-panel .mandate-filter-button").count()).toEqual(2);
});

// The player's own mandates say by the checkbox in front of their numbers whether they are completed.
test("checks the boxes of the player's completed mandates and leaves the others empty", async ({ page }) => {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: currentPlayer, completed: true, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12 }] },
    { number: 2, owner: currentPlayer, completed: false, criteria: [{ type: "maximumImport", resourceName: "Water", amount: 7 }] },
  ])), CURRENT_PLAYER);
  await page.goto("/?test=true");

  await page.locator('.mandate-filter-button[data-mandate-filter="own"]').click();

  await expect(page.locator("#mandate-panel")).toHaveScreenshot("own-mandates.png", { maxDiffPixelRatio: 0 });
});

// A criterion the player's sektors already complete stands on pale green, the others are left as they are.
test("puts the completed criteria of the player's mandates on pale green", async ({ page }) => {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    {
      number: 1,
      owner: currentPlayer,
      completed: false,
      criteria: [
        { type: "minimumExport", resourceName: "Wood", amount: 12, completed: true },
        { type: "maximumImport", resourceName: "Water", amount: 7, completed: false },
      ],
    },
  ])), CURRENT_PLAYER);
  await page.goto("/?test=true");

  await page.locator('.mandate-filter-button[data-mandate-filter="own"]').click();

  await expect(page.locator("#mandate-panel .mandate-item")).toHaveScreenshot("mandate-item-criterion-completed.png", { maxDiffPixelRatio: 0 });
});

// A mandate of the player with one criterion completed and one not.
async function storeHalfCompletedMandate(page: Page) {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    {
      number: 5,
      owner: currentPlayer,
      completed: false,
      criteria: [
        { type: "minimumExport", resourceName: "Wood", amount: 12, completed: true },
        { type: "maximumImport", resourceName: "Water", amount: 7, completed: false },
      ],
    },
  ])), CURRENT_PLAYER);
}

async function openOwnMandates(page: Page) {
  await page.goto("/?test=true");
  await page.locator('.mandate-filter-button[data-mandate-filter="own"]').click();
}

test("darkens a mandate of the list under the pointer", async ({ page }) => {
  await storeHalfCompletedMandate(page);
  await openOwnMandates(page);

  await page.locator("#mandate-panel .mandate-item").hover();

  expect(await page.locator("#mandate-panel .mandate-item").evaluate(item => getComputedStyle(item).filter))
    .toEqual("brightness(0.85)");
});

// Clicking a mandate anywhere opens it up in full: its number, and every criterion told in full with
// whether it is completed in front of it.
test("opens a mandate in full when it is clicked in the list", async ({ page }) => {
  await storeHalfCompletedMandate(page);
  await openOwnMandates(page);

  await page.locator("#mandate-panel .mandate-number").click();

  expect(await page.locator("#mandate-details-dialog").evaluate(dialog => ({
    title: dialog.querySelector(".dialog-title")!.textContent,
    criteria: [...dialog.querySelectorAll(".mandate-description-line")].map(line => ({
      text: line.querySelector(".mandate-description-text")!.textContent,
      completed: line.querySelector(".mandate-checkbox")!.classList.contains("mandate-checkbox-checked"),
    })),
    buttons: [...dialog.querySelectorAll("button")].map(button => button.textContent),
  }))).toEqual({
    title: "Mandate 5",
    criteria: [
      { text: "Export at least 12 🪵 Wood", completed: true },
      { text: "Import at most 7 💧 Water", completed: false },
    ],
    buttons: ["Abandon", "Close"],
  });
});

test("closes the mandate opened in full when Close is clicked", async ({ page }) => {
  await storeHalfCompletedMandate(page);
  await openOwnMandates(page);
  await page.locator("#mandate-panel .mandate-item").click();

  await page.locator("#mandate-close-button").click();

  expect(await page.locator("#mandate-details-dialog").count()).toEqual(0);
});

// A mandate nobody owns is opened in the popup claiming it, not the one of the player's own mandates.
test("opens a mandate free to claim in the popup claiming it", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();

  expect({
    claiming: await page.locator("#mandate-dialog").count(),
    details: await page.locator("#mandate-details-dialog").count(),
  }).toEqual({ claiming: 1, details: 0 });
});

// The half-completed mandate, and a second mandate of the player, so that the player still has a
// mandate of their own after giving the first up.
async function storeTwoOwnMandates(page: Page) {
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    {
      number: 5,
      owner: currentPlayer,
      completed: false,
      criteria: [
        { type: "minimumExport", resourceName: "Wood", amount: 12, completed: true },
        { type: "maximumImport", resourceName: "Water", amount: 7, completed: false },
      ],
    },
    { number: 6, owner: currentPlayer, completed: false, criteria: [{ type: "minimumExport", resourceName: "Ore", amount: 9, completed: false }] },
  ])), CURRENT_PLAYER);
}

test("shows the player's own mandate in full, a checkbox in front of every criterion, Abandon in red in the bottom left and Close in the bottom right", async ({ page }) => {
  await storeHalfCompletedMandate(page);
  await openOwnMandates(page);

  await page.locator("#mandate-panel .mandate-item").click();

  await expect(page.locator("#mandate-details-dialog")).toHaveScreenshot("mandate-details-dialog-abandonable.png", { maxDiffPixelRatio: 0 });
});

// A mandate nobody owns is nobody's to give up.
test("offers no Abandon on a mandate free to claim opened in full", async ({ page }) => {
  await storeUnclaimedMandate(page);
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-number").click();

  expect(await page.locator("#mandate-dialog button").allTextContents()).toEqual(["Close", "Claim"]);
});

// A mandate given up is nobody's: it leaves the player's list, with nothing of it completed, and the
// popup goes.
test("gives a mandate up when Abandon is clicked in it opened in full", async ({ page }) => {
  await storeTwoOwnMandates(page);
  await openOwnMandates(page);
  await page.locator("#mandate-panel .mandate-item", { hasText: "5" }).click();

  await page.locator("#mandate-abandon-button").click();

  expect(await page.evaluate(() => ({
    stored: JSON.parse(localStorage.getItem("mandates")!).map((mandate: {
      number: number; owner: string | null; completed: boolean; criteria: { completed: boolean }[]
    }) => ({
      number: mandate.number,
      owner: mandate.owner,
      completed: mandate.completed,
      criteriaCompleted: mandate.criteria.map(criterion => criterion.completed),
    })),
    isPopupShown: document.getElementById("mandate-details-dialog") !== null,
    listed: [...document.querySelectorAll("#mandate-panel .mandate-number")].map(mandateNumber => mandateNumber.textContent),
  }))).toEqual({
    stored: [
      { number: 5, owner: null, completed: false, criteriaCompleted: [false, false] },
      { number: 6, owner: CURRENT_PLAYER, completed: false, criteriaCompleted: [false] },
    ],
    isPopupShown: false,
    listed: ["6"],
  });
});

// Given up, the mandate is free to claim again, by anybody.
test("lists a mandate given up among those free to claim", async ({ page }) => {
  await storeTwoOwnMandates(page);
  await openOwnMandates(page);
  await page.locator("#mandate-panel .mandate-item", { hasText: "5" }).click();
  await page.locator("#mandate-abandon-button").click();

  await page.locator('.mandate-filter-button[data-mandate-filter="unclaimed"]').click();

  expect(await page.locator("#mandate-panel .mandate-number").allTextContents()).toEqual(["5"]);
});

// Nothing is imported while the player has no sektor of their own, so a mandate asking for at most so
// much imported is completed the moment it is claimed.
test("works out whether a mandate is completed the moment it is claimed", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 4, owner: null, completed: false, criteria: [{ type: "maximumImport", resourceName: "Water", amount: 7, completed: false }] },
  ])));
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();
  await page.locator("#mandate-claim-button").click();

  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("mandates")!)[0].completed)).toEqual(true);
});

// Alpha, the player's sektor, sends out the Ore its mine digs and brings in the Energy the mine runs on.
async function storeSektorMovingOreAndEnergy(page: Page) {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer }]));
    localStorage.setItem("sektor_Alpha", JSON.stringify({
      locationProperties: { ore: [[6]] },
      buildings: [
        { type: "TestMine", location: { x: 0, y: 0 } },
        { type: "TestHub", location: { x: 0, y: 1 } },
      ],
    }));
  }, CURRENT_PLAYER);
}

// Every criterion of the list ends with how far the player's sektors have got with it, whoever's
// mandate it is: the Ore sent out counts towards exporting Ore, the Energy brought in counts against
// exporting Energy, and Water is moved by no sektor of theirs.
test("tells in the list how far the player's sektors have got with every criterion", async ({ page }) => {
  await storeSektorMovingOreAndEnergy(page);
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, criteria: [{ type: "minimumExport", resourceName: "Ore", amount: 10 }] },
    { number: 2, owner: null, criteria: [{ type: "minimumExport", resourceName: "Energy", amount: 5 }] },
    { number: 3, owner: null, criteria: [{ type: "maximumImport", resourceName: "Water", amount: 5 }] },
  ])));
  await page.goto("/?test=true");

  expect(await page.locator("#mandate-panel .mandate-criterion").evaluateAll(criteria =>
    criteria.map(criterion => criterion.querySelector(".mandate-criterion-current-amount")?.textContent ?? null)))
    .toEqual(["(6)", "(-4)", "(0)"]);
});

// The player's sektors send out 6 Ore, so a mandate asking for at least 5 of it sent out would be a
// point for nothing and is not listed, while one asking for at least 10 is. A mandate asking for at
// most so much Water brought in is listed although no sektor of theirs brings in any.
test("does not list a mandate free to claim which asks for at least what the player's sektors already make", async ({ page }) => {
  await storeSektorMovingOreAndEnergy(page);
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, criteria: [{ type: "minimumExport", resourceName: "Ore", amount: 5 }] },
    { number: 2, owner: null, criteria: [{ type: "minimumExport", resourceName: "Ore", amount: 10 }] },
    { number: 3, owner: null, criteria: [{ type: "maximumImport", resourceName: "Water", amount: 5 }] },
  ])));
  await page.goto("/?test=true");

  expect(await page.locator("#mandate-panel .mandate-item").evaluateAll(items =>
    items.map(item => (item as HTMLElement).dataset.mandateNumber)))
    .toEqual(["2", "3"]);
});

// Under every criterion of a mandate opened in full stands what the player's sektors move of its
// resource now, below nothing where they move it the other way to the one the criterion asks for.
test("tells under every criterion of a mandate opened in full what the player's sektors move now", async ({ page }) => {
  await storeSektorMovingOreAndEnergy(page);
  await page.evaluate(currentPlayer => localStorage.setItem("mandates", JSON.stringify([
    {
      number: 1,
      owner: currentPlayer,
      criteria: [
        { type: "minimumExport", resourceName: "Ore", amount: 10 },
        { type: "minimumExport", resourceName: "Energy", amount: 5 },
        { type: "maximumImport", resourceName: "Water", amount: 5 },
      ],
    },
  ])), CURRENT_PLAYER);
  await page.goto("/?test=true");
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="own"]').click();

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await readCurrentLines(page)).toEqual(["Current 6", "Current -4", "Current 0"]);
});

// Alpha, the player's sektor, started with 12 EcosystemSupport and has lost all of it, its forests
// all gone.
async function storeDeforestedSektorAndMandate(page: Page) {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer }]));
    localStorage.setItem("sektor_Alpha", JSON.stringify({ locationProperties: {}, buildings: [], initialEcosystemSupport: 12 }));
    localStorage.setItem("mandates", JSON.stringify([
      { number: 1, owner: currentPlayer, criteria: [{ type: "maximumDeforestation", amount: 15 }] },
    ]));
  }, CURRENT_PLAYER);
  await page.goto("/?test=true");
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="own"]').click();
}

test("tells a deforestation criterion in the list in short, by a burning forest named Deforestation", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);

  expect(await page.locator("#mandate-panel .mandate-criterion").evaluate(criterion => ({
    picture: criterion.querySelector(".mandate-criterion-measure")!.textContent,
    tooltip: criterion.querySelector(".mandate-criterion-measure")!.getAttribute("data-title"),
    amount: criterion.querySelector(".mandate-criterion-amount")!.textContent,
    current: criterion.querySelector(".mandate-criterion-current-amount")!.textContent,
  }))).toEqual({ picture: "🌳🔥", tooltip: "Deforestation", amount: "≤ 15", current: "(12)" });
});

test("tells a deforestation criterion in full, and how deforested the player's sektors are now", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);

  await page.locator("#mandate-panel .mandate-item").click();

  expect({
    line: await page.locator("#mandate-details-dialog .mandate-description-text").textContent(),
    current: (await readCurrentLines(page))[0],
  }).toEqual({ line: "Deforestation at most 15", current: "Current 12" });
});

// Alpha, the player's sektor, has a forest standing on ground fouled 40.
async function storePollutedSektorAndMandate(page: Page) {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer }]));
    localStorage.setItem("sektor_Alpha", JSON.stringify({
      locationProperties: { pollution: [[40]] },
      buildings: [{ type: "Forest", location: { x: 0, y: 0 } }],
    }));
    localStorage.setItem("mandates", JSON.stringify([
      { number: 1, owner: currentPlayer, criteria: [{ type: "maximumPollution", amount: 60 }] },
    ]));
  }, CURRENT_PLAYER);
  await page.goto("/?test=true");
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="own"]').click();
}

test("tells a pollution criterion in the list in short, by a factory named Pollution", async ({ page }) => {
  await storePollutedSektorAndMandate(page);

  expect(await page.locator("#mandate-panel .mandate-criterion").evaluate(criterion => ({
    picture: criterion.querySelector(".mandate-criterion-measure")!.textContent,
    tooltip: criterion.querySelector(".mandate-criterion-measure")!.getAttribute("data-title"),
    amount: criterion.querySelector(".mandate-criterion-amount")!.textContent,
    current: criterion.querySelector(".mandate-criterion-current-amount")!.textContent,
  }))).toEqual({ picture: "🏭", tooltip: "Pollution", amount: "≤ 60", current: "(40)" });
});

test("tells a pollution criterion in full, and how polluted the player's sektors are now", async ({ page }) => {
  await storePollutedSektorAndMandate(page);

  await page.locator("#mandate-panel .mandate-item").click();

  expect({
    line: await page.locator("#mandate-details-dialog .mandate-description-text").textContent(),
    current: (await readCurrentLines(page))[0],
  }).toEqual({ line: "Pollution at most 60", current: "Current 40" });
});

// Alpha, the player's sektor, has two habitats, housing 80 people.
async function storePopulatedSektorAndMandate(page: Page) {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer }]));
    localStorage.setItem("sektor_Alpha", JSON.stringify({
      locationProperties: {},
      buildings: [
        { type: "TestHabitat", location: { x: 0, y: 0 } },
        { type: "TestHabitat", location: { x: 0, y: 1 } },
      ],
    }));
    localStorage.setItem("mandates", JSON.stringify([
      { number: 1, owner: currentPlayer, criteria: [{ type: "minimumPopulation", amount: 120 }] },
      { number: 2, owner: currentPlayer, criteria: [{ type: "maximumPopulation", amount: 40 }] },
    ]));
  }, CURRENT_PLAYER);
  await page.goto("/?test=true");
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="own"]').click();
}

test("tells a population criterion in the list in short, by a baby named Population", async ({ page }) => {
  await storePopulatedSektorAndMandate(page);

  expect(await page.locator("#mandate-panel .mandate-criterion").evaluateAll(criteria => criteria.map(criterion => ({
    picture: criterion.querySelector(".mandate-criterion-measure")!.textContent,
    tooltip: criterion.querySelector(".mandate-criterion-measure")!.getAttribute("data-title"),
    amount: criterion.querySelector(".mandate-criterion-amount")!.textContent,
    current: criterion.querySelector(".mandate-criterion-current-amount")!.textContent,
  })))).toEqual([
    { picture: "👶🏽", tooltip: "Population", amount: "≥ 120", current: "(80)" },
    { picture: "👶🏽", tooltip: "Population", amount: "≤ 40", current: "(80)" },
  ]);
});

test("tells a population criterion in full, and how many people the player's sektors house now", async ({ page }) => {
  await storePopulatedSektorAndMandate(page);

  const details = [];
  for (const mandateNumber of [1, 2]) {
    await page.locator(`#mandate-panel .mandate-item[data-mandate-number="${mandateNumber}"]`).click();
    details.push({
      line: await page.locator("#mandate-details-dialog .mandate-description-text").textContent(),
      current: (await readCurrentLines(page))[0],
    });
    await page.locator("#mandate-details-dialog #mandate-close-button").click();
  }

  expect(details).toEqual([
    { line: "Population at least 120", current: "Current 80" },
    { line: "Population at most 40", current: "Current 80" },
  ]);
});

// Alpha, the player's sektor, has a habitat given the Care it asks for by a carer running on Food
// brought in through a hub, so it makes 5 Hapiness.
async function storeHappySektorAndMandate(page: Page) {
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer }]));
    localStorage.setItem("sektor_Alpha", JSON.stringify({
      locationProperties: {},
      buildings: [
        { type: "TestHub", location: { x: 0, y: 0 } },
        { type: "TestCarer", location: { x: 0, y: 1 } },
        { type: "TestHabitat", location: { x: 0, y: 2 } },
      ],
    }));
    localStorage.setItem("mandates", JSON.stringify([
      { number: 1, owner: currentPlayer, criteria: [{ type: "minimumHapiness", amount: 8 }] },
    ]));
  }, CURRENT_PLAYER);
  await page.goto("/?test=true");
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="own"]').click();
}

test("tells a hapiness criterion in the list in short, by a smiling face named Hapiness", async ({ page }) => {
  await storeHappySektorAndMandate(page);

  expect(await page.locator("#mandate-panel .mandate-criterion").evaluate(criterion => ({
    picture: criterion.querySelector(".mandate-criterion-measure")!.textContent,
    tooltip: criterion.querySelector(".mandate-criterion-measure")!.getAttribute("data-title"),
    amount: criterion.querySelector(".mandate-criterion-amount")!.textContent,
    current: criterion.querySelector(".mandate-criterion-current-amount")!.textContent,
  }))).toEqual({ picture: "☺️", tooltip: "Hapiness", amount: "≥ 8", current: "(5)" });
});

test("tells a hapiness criterion in full, and how much Hapiness the player's sektors make now", async ({ page }) => {
  await storeHappySektorAndMandate(page);

  await page.locator("#mandate-panel .mandate-item").click();

  expect({
    line: await page.locator("#mandate-details-dialog .mandate-description-text").textContent(),
    current: (await readCurrentLines(page))[0],
  }).toEqual({ line: "Hapiness at least 8", current: "Current 5" });
});

// One mandate of every category, nobody's yet.
async function storeMandateOfEveryCategory(page: Page) {
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, criteria: [{ type: "minimumExport", resourceName: "Wood", amount: 12 }] },
    { number: 2, owner: null, criteria: [{ type: "maximumPollution", amount: 60 }] },
    { number: 3, owner: null, criteria: [{ type: "minimumHapiness", amount: 4 }] },
  ])));
}

test("puts every mandate of the list on the colour of its category, in black", async ({ page }) => {
  await storeMandateOfEveryCategory(page);
  await page.goto("/?test=true");

  expect(await page.locator("#mandate-panel .mandate-item").evaluateAll(items => items.map(item => ({
    background: getComputedStyle(item).backgroundColor,
    text: getComputedStyle(item).color,
  })))).toEqual([
    { background: "rgb(242, 242, 242)", text: "rgb(0, 0, 0)" },
    { background: "rgb(206, 247, 205)", text: "rgb(0, 0, 0)" },
    { background: "rgb(255, 219, 244)", text: "rgb(0, 0, 0)" },
  ]);
});

// Alpha, lying on the planet, sends out 6 Ore and brings in 4 Energy; the mandate asks for both
// exported, so Alpha counts towards the Ore and against the Energy.
test("lists under every criterion of a mandate opened in full the sektors making it up, by name and biome", async ({ page }) => {
  await storeSektorMovingOreAndEnergy(page);
  await page.evaluate(currentPlayer => {
    localStorage.setItem("sektors", JSON.stringify([{ id: "Alpha", name: "Alpha", owner: currentPlayer, location: { ring: 40, index: 10 } }]));
    localStorage.setItem("mandates", JSON.stringify([
      {
        number: 1,
        owner: currentPlayer,
        criteria: [
          { type: "minimumExport", resourceName: "Ore", amount: 10 },
          { type: "minimumExport", resourceName: "Energy", amount: 5 },
          { type: "maximumImport", resourceName: "Water", amount: 5 },
        ],
      },
    ]));
  }, CURRENT_PLAYER);
  await page.goto("/?test=true");
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="own"]').click();

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-details-dialog .mandate-criterion-sektors").evaluateAll(sektorLists =>
    sektorLists.map(sektorList => [...sektorList.querySelectorAll(".mandate-criterion-sektor")].map(row => ({
      name: row.querySelector(".mandate-criterion-sektor-name")!.firstChild!.textContent,
      hasBiome: (row.querySelector(".sektor-biome")?.getAttribute("data-title") ?? "") !== "",
      amount: row.querySelector(".mandate-criterion-sektor-amount")!.textContent,
    })))))
    .toEqual([
      [{ name: "Alpha", hasBiome: true, amount: "+6" }],
      [{ name: "Alpha", hasBiome: true, amount: "-4" }],
    ]);
});

test("lists under a deforestation criterion opened in full the sektors deforested, by how much", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-details-dialog .mandate-criterion-sektor").evaluateAll(rows => rows.map(row => ({
    name: row.querySelector(".mandate-criterion-sektor-name")!.textContent,
    amount: row.querySelector(".mandate-criterion-sektor-amount")!.textContent,
  })))).toEqual([{ name: "Alpha", amount: "12" }]);
});

// The label and the amount of every line telling what the player's sektors come to now, in the mandate
// opened in full.
function readCurrentLines(page: Page): Promise<string[]> {
  return page.locator("#mandate-details-dialog .mandate-description-current").evaluateAll(currentLines =>
    currentLines.map(currentLine => [
      currentLine.querySelector(".mandate-description-current-label")!.textContent,
      currentLine.querySelector(".mandate-description-current-value")!.textContent,
    ].join(" ")));
}

test("sets the label of what the player's sektors come to now on the left and its amount in bold on the right", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-details-dialog .mandate-description-current").evaluate(currentLine => {
    const lineBox = currentLine.getBoundingClientRect();
    const labelBox = currentLine.querySelector(".mandate-description-current-label")!.getBoundingClientRect();
    const value = currentLine.querySelector(".mandate-description-current-value")!;
    return {
      labelOnLeft: labelBox.left === lineBox.left + parseFloat(getComputedStyle(currentLine).paddingLeft),
      valueOnRight: value.getBoundingClientRect().right === lineBox.right - parseFloat(getComputedStyle(currentLine).paddingRight),
      valueWeight: getComputedStyle(value).fontWeight,
    };
  })).toEqual({ labelOnLeft: true, valueOnRight: true, valueWeight: "700" });
});

test("lines up the sektors making up a criterion under what the player's sektors come to now", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-details-dialog").evaluate(dialog => {
    const labelBox = dialog.querySelector(".mandate-description-current-label")!.getBoundingClientRect();
    const valueBox = dialog.querySelector(".mandate-description-current-value")!.getBoundingClientRect();
    const sektorNameBox = dialog.querySelector(".mandate-criterion-sektor-name")!.getBoundingClientRect();
    const sektorAmountBox = dialog.querySelector(".mandate-criterion-sektor-amount")!.getBoundingClientRect();
    return { leftEdgesMeet: sektorNameBox.left === labelBox.left, rightEdgesMeet: sektorAmountBox.right === valueBox.right };
  })).toEqual({ leftEdgesMeet: true, rightEdgesMeet: true });
});

test("lights up a sektor making up a criterion under the pointer", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);
  await page.locator("#mandate-panel .mandate-item").click();

  await page.locator("#mandate-details-dialog .mandate-criterion-sektor").hover();

  expect(await page.locator("#mandate-details-dialog .mandate-criterion-sektor").evaluate(row => getComputedStyle(row).backgroundColor))
    .toEqual("rgb(68, 68, 68)");
});

test("opens a sektor making up a criterion on its map when it is clicked", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);
  await page.locator("#mandate-panel .mandate-item").click();

  await page.locator('#mandate-details-dialog .mandate-criterion-sektor[data-sektor-id="Alpha"]').click();
  await page.waitForURL(/sektor\.html\?id=Alpha$/);

  expect(new URL(page.url()).search).toEqual("?id=Alpha");
});

// A sektor whose map is already open is not opened again: the popup is only put away. The page is
// marked before the click, so that loading it anew, which would also put the popup away, shows.
test("only puts the popup away when the sektor clicked is the one whose map is open", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);
  await page.goto("/sektor.html?id=Alpha");
  await page.locator("#mandate-button").click();
  await page.locator("#mandate-panel .mandate-item").click();
  await page.evaluate(() => (window as unknown as { isNotLoadedAnew: boolean }).isNotLoadedAnew = true);

  await page.locator('#mandate-details-dialog .mandate-criterion-sektor[data-sektor-id="Alpha"]').click();

  expect(await page.evaluate(() => ({
    isNotLoadedAnew: (window as unknown as { isNotLoadedAnew?: boolean }).isNotLoadedAnew ?? false,
    isPopupShown: document.getElementById("mandate-details-dialog") !== null,
  }))).toEqual({ isNotLoadedAnew: true, isPopupShown: false });
});

// A mandate still to be claimed tells which of the player's sektors make up what they come to of it
// as well, lined up under it.
test("lists the sektors making up a criterion of a mandate still to be claimed", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);
  await page.evaluate(() => localStorage.setItem("mandates", JSON.stringify([
    { number: 1, owner: null, criteria: [{ type: "maximumDeforestation", amount: 15 }] },
  ])));
  await page.goto("/?test=true");

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-dialog").evaluate(dialog => {
    const labelBox = dialog.querySelector(".mandate-description-current-label")!.getBoundingClientRect();
    const sektorNameBox = dialog.querySelector(".mandate-criterion-sektor-name")!.getBoundingClientRect();
    return {
      sektors: [...dialog.querySelectorAll(".mandate-criterion-sektor")].map(row => row.textContent),
      leftEdgesMeet: sektorNameBox.left === labelBox.left,
    };
  })).toEqual({ sektors: ["Alpha12"], leftEdgesMeet: true });
});

test("holds the amount of a sektor making up a criterion level with its name, and every amount in white", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);
  await page.evaluate(currentPlayer => {
    const sektors = JSON.parse(localStorage.getItem("sektors")!);
    localStorage.setItem("sektors", JSON.stringify(sektors.map((sektor: object) => ({ ...sektor, location: { ring: 40, index: 10 } }))));
  }, CURRENT_PLAYER);
  await page.reload();
  await page.locator('#mandate-panel .mandate-filter-button[data-mandate-filter="own"]').click();
  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-details-dialog").evaluate(dialog => {
    const middleOf = (element: Element) => {
      const box = element.getBoundingClientRect();
      return Math.round(box.top + box.height / 2);
    };
    const sektorName = dialog.querySelector(".mandate-criterion-sektor-name")!;
    const sektorAmount = dialog.querySelector(".mandate-criterion-sektor-amount")!;
    const currentValue = dialog.querySelector(".mandate-description-current-value")!;
    return {
      amountLevelWithName: middleOf(sektorAmount) === middleOf(sektorName),
      colours: [
        getComputedStyle(dialog.querySelector(".mandate-description-amount")!).color,
        getComputedStyle(currentValue).color,
        getComputedStyle(sektorAmount).color,
      ],
    };
  })).toEqual({ amountLevelWithName: true, colours: ["rgb(255, 255, 255)", "rgb(255, 255, 255)", "rgb(255, 255, 255)"] });
});

test("keeps what the player's sektors come to as far from the right edge as from the left", async ({ page }) => {
  await storeDeforestedSektorAndMandate(page);

  await page.locator("#mandate-panel .mandate-item").click();

  expect(await page.locator("#mandate-details-dialog").evaluate(dialog => {
    const descriptionBox = dialog.querySelector(".mandate-description")!.getBoundingClientRect();
    const margins = (left: Element, right: Element) => ({
      left: Math.round(left.getBoundingClientRect().left - descriptionBox.left),
      right: Math.round(descriptionBox.right - right.getBoundingClientRect().right),
    });
    return {
      current: margins(dialog.querySelector(".mandate-description-current-label")!, dialog.querySelector(".mandate-description-current-value")!),
      sektor: margins(dialog.querySelector(".mandate-criterion-sektor-name")!, dialog.querySelector(".mandate-criterion-sektor-amount")!),
    };
  })).toEqual({ current: { left: 24, right: 24 }, sektor: { left: 24, right: 24 } });
});

// Every mandate opened in full names its category under the title, starting where the word Mandate
// does, in the colour of the category. The checkbox is held in the middle of the two.
test("names the category of a mandate opened in full under its title, in the colour of the category", async ({ page }) => {
  await storeMandateOfEveryCategory(page);
  await page.goto("/?test=true");

  const categories = [];
  for (const mandateNumber of [1, 2, 3]) {
    await page.locator(`#mandate-panel .mandate-item[data-mandate-number="${mandateNumber}"]`).click();
    categories.push(await page.locator("#mandate-dialog").evaluate(dialog => {
      const categoryBox = dialog.querySelector(".mandate-dialog-category")!.getBoundingClientRect();
      const titleBox = dialog.querySelector(".mandate-dialog-title")!.getBoundingClientRect();
      const checkboxBox = dialog.querySelector(".mandate-dialog-header > .mandate-checkbox")!.getBoundingClientRect();
      const category = dialog.querySelector(".mandate-dialog-category")!;
      return {
        name: category.textContent,
        colour: getComputedStyle(category).color,
        startsWithMandate: categoryBox.left === titleBox.left,
        underTitle: categoryBox.top >= titleBox.bottom,
        checkboxInMiddle: Math.abs((checkboxBox.top + checkboxBox.bottom) / 2 - (titleBox.top + categoryBox.bottom) / 2) <= 1,
      };
    }));
    await page.locator("#mandate-close-button").click();
  }

  expect(categories).toEqual([
    { name: "Economy", colour: "rgb(242, 242, 242)", startsWithMandate: true, underTitle: true, checkboxInMiddle: true },
    { name: "Ecology", colour: "rgb(206, 247, 205)", startsWithMandate: true, underTitle: true, checkboxInMiddle: true },
    { name: "Society", colour: "rgb(255, 219, 244)", startsWithMandate: true, underTitle: true, checkboxInMiddle: true },
  ]);
});
