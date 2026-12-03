import { installTooltips } from "../tooltip.ui";
import { requireLogin } from "../login/requireLogin";
import { showUser } from "../login/userDisplay.ui";
import { getSektorList, SektorListItem } from "./sektorList.api";
import { getUsername } from "../login/login.api";
import { getSektorSummary } from "./sektorSummary";
import { globeAsiaAustraliaIcon, lockClosedSolidIcon, oreDeposits, userIcon } from "../icons";
import { renderLeaderboard } from "./leaderboard.ui";
import { createSektorIfNeeded, startCreatingSektors } from "../creation/sektorCreation";
import { createNewMandate, fillMandatePool } from "../mandates/mandateCreation";
import { renderMandateList } from "../mandates/mandateList.ui";
import { showMandateCounts, showMandateStats } from "../mandates/mandateButton.ui";
import { showPurgeButton } from "./purgeButton.ui";
import { globalImportsAndExports } from "../globalImportsAndExports";
import { updateGlobalStatePanel } from "../globalStatePanel.ui";
import { createListTitle } from "../listTitle.ui";
import { showPlanetBackground } from "./planetBackground.ui";
import { getPlanet } from "./planet";
import { regionCover } from "./regionLabels";
import { oreColor } from "./oreMarks.ui";
import { getMandates, onMandatesSaved } from "../mandates/mandates.api";
import { sektorAllowance } from "../sektorAllowance";
import { mandatesMissingForBiome } from "../biomeAvailability";

const LIST_ROW_GAP_PIXELS = 8;

function renderList() {
  const container = document.getElementById("sektor-list")!;
  // The list is drawn again whenever a sektor appears, so whatever stands there is cleared away
  // first, or every sektor would be shown twice over.
  container.replaceChildren();
  const sektors = getSektorList();
  const summaries = sektors.map(sektor => getSektorSummary(sektor.id));
  // Every sektor there is adds to what the planet brings in and sends out, whoever owns it and
  // whether anybody owns it at all.
  const planetImportsAndExports = globalImportsAndExports(summaries);
  // The player's own sektors are set against each other just as the planet's are.
  const playerImportsAndExports = globalImportsAndExports(
    summaries.filter((summary, sektorIndex) => sektors[sektorIndex].owner === getUsername()),
  );

  container.appendChild(createHeader(sektors));

  for (const sektor of sektors) {
    container.appendChild(createListItem(sektor));
  }

  updateGlobalStatePanel({ globalImportsAndExports: planetImportsAndExports, playerImportsAndExports });
}

function createHeader(sektors: SektorListItem[]): HTMLElement {
  const header = document.createElement("div");
  header.className = "sektor-list-header";

  header.appendChild(createListTitle("Sektors"));

  const allowanceNotice = createAllowanceNotice(sektors);
  if (allowanceNotice) header.appendChild(allowanceNotice);

  const name = document.createElement("span");
  name.className = "sektor-list-name";
  name.textContent = "Name";
  header.appendChild(name);

  const biome = document.createElement("span");
  biome.className = "sektor-list-biome";
  biome.innerHTML = globeAsiaAustraliaIcon;
  biome.dataset.title = "Biome type";
  header.appendChild(biome);

  const ore = document.createElement("span");
  ore.className = "sektor-list-ore";
  ore.innerHTML = oreDeposits;
  ore.dataset.title = "Ore deposits";
  header.appendChild(ore);

  const owner = document.createElement("span");
  owner.className = "sektor-list-owner";
  owner.innerHTML = userIcon;
  owner.dataset.title = "Owned by";
  header.appendChild(owner);

  // The column of padlocks has nothing to say of itself, but stands over them all the same.
  const lock = document.createElement("span");
  lock.className = "sektor-list-lock";
  header.appendChild(lock);

  return header;
}

// A player owning as many sektors as their completed mandates allow is told, below the name of the
// list, that they can claim no more, and how many more mandates to complete before they can.
function createAllowanceNotice(sektors: SektorListItem[]): HTMLElement | null {
  const allowance = sektorAllowance(sektors.map(sektor => sektor.owner), getMandates(), getUsername());
  if (allowance.canClaimSektors) return null;

  const notice = document.createElement("div");
  notice.id = "sektor-allowance-notice";
  notice.innerHTML = `No more sektors allowed.<br>Complete <b>${allowance.mandatesToNextAllowance}</b> more mandates to increase allowance.`;
  return notice;
}

function createListItem(sektorListItem: SektorListItem): HTMLElement {
  const item = document.createElement("div");
  item.className = "sektor-list-item";
  item.dataset.sektorId = sektorListItem.id;
  // A click anywhere on the row turns the planet to show the sektor in the middle of it. A sektor
  // made before sektors were put on the planet lies nowhere on it, and the planet stays as it is.
  const location = sektorListItem.location;
  if (location) item.addEventListener("click", () => planetBackground.turnToTriangle(location));
  // A double click anywhere on the row goes into the sektor, to its map.
  item.addEventListener("dblclick", () => {
    window.location.href = `/sektor.html?id=${encodeURIComponent(sektorListItem.id)}`;
  });

  item.appendChild(createName(sektorListItem));
  item.appendChild(createBiome(sektorListItem));
  item.appendChild(createOre(sektorListItem));
  item.appendChild(createOwner(sektorListItem));
  item.appendChild(createLock(sektorListItem));

  return item;
}

// A sektor chosen on the planet is brought into view on the list, below the header standing over
// the list, and its row flashes white for a moment so that the eye finds it. The list jumps rather
// than glides there, or the flash would be over before the row came into view.
function revealSektorInList(sektorId: string) {
  const item = [...document.querySelectorAll<HTMLElement>(".sektor-list-item")].find(listItem => listItem.dataset.sektorId === sektorId);
  if (!item) return;

  const header = document.querySelector<HTMLElement>(".sektor-list-header");
  item.style.scrollMarginTop = `${(header?.offsetHeight ?? 0) + LIST_ROW_GAP_PIXELS}px`;
  item.scrollIntoView({ block: "nearest" });

  // Taken off and put back, so that a row chosen twice in a row flashes the second time too.
  item.classList.remove("sektor-list-item-flash");
  void item.offsetWidth;
  item.classList.add("sektor-list-item-flash");
}

function createName(sektorListItem: SektorListItem): HTMLElement {
  const cell = document.createElement("span");
  cell.className = "sektor-list-name";
  // A sektor nobody has claimed and named yet is shown as having no name, rather than by its id.
  const givenName = (sektorListItem.name ?? "").trim();
  cell.textContent = givenName || "No name";
  if (!givenName) cell.classList.add("sektor-list-no-name");
  return cell;
}

// What covers the sektor's triangle of the planet, by its picture alone, the word for it told on
// hovering the picture. A sektor made before sektors were put on the planet lies nowhere on it, and
// says nothing.
function createBiome(sektorListItem: SektorListItem): HTMLElement {
  const cell = document.createElement("span");
  cell.className = "sektor-list-biome";
  const location = sektorListItem.location;
  if (!location) return cell;
  const region = getPlanet().regionRings[location.ring]?.[location.index];
  if (!region) return cell;
  const [icon, ...words] = regionCover(region).split(" ");
  cell.textContent = icon;
  cell.dataset.title = words.join(" ");
  return cell;
}

// The ore the sektor's area is rich in, marked by a circle in the ore's color as the area is marked
// on the planet, the ore named on hovering it. An area rich in no ore, or a sektor lying nowhere on
// the planet, says nothing.
function createOre(sektorListItem: SektorListItem): HTMLElement {
  const cell = document.createElement("span");
  cell.className = "sektor-list-ore";
  const location = sektorListItem.location;
  const richOre = location && getPlanet().regionRings[location.ring]?.[location.index]?.richOre;
  if (!richOre) return cell;
  const mark = document.createElement("span");
  mark.className = "sektor-list-ore-mark";
  mark.style.backgroundColor = oreColor(richOre);
  mark.dataset.title = richOre.charAt(0).toUpperCase() + richOre.slice(1);
  cell.appendChild(mark);
  return cell;
}

// A sektor nobody holds says nothing of an owner, the player's own sektors are marked as theirs,
// and the rest carry the name of the player who claimed them.
function createOwner(sektorListItem: SektorListItem): HTMLElement {
  const cell = document.createElement("span");
  cell.className = "sektor-list-owner";

  const owner = sektorListItem.owner;

  if (!owner) return cell;

  if (owner === getUsername()) {
    const you = document.createElement("span");
    you.className = "sektor-list-you";
    you.textContent = "You";
    cell.appendChild(you);
    return cell;
  }

  cell.textContent = owner;
  return cell;
}

// A sektor of a biome type the player has not completed enough mandates for carries a padlock at the
// end of its row, followed by how many more mandates open it, as a building closed to them does on the
// toolbar. A sektor lying nowhere on the planet has no biome type, and carries none.
function createLock(sektorListItem: SektorListItem): HTMLElement {
  const cell = document.createElement("span");
  cell.className = "sektor-list-lock";
  const location = sektorListItem.location;
  const region = location && getPlanet().regionRings[location.ring]?.[location.index];
  if (!region) return cell;
  const mandatesMissing = mandatesMissingForBiome(regionCover(region), getMandates(), getUsername());
  if (mandatesMissing === 0) return cell;

  cell.innerHTML = lockClosedSolidIcon;
  const count = document.createElement("span");
  count.className = "sektor-list-lock-count";
  count.textContent = String(mandatesMissing);
  cell.append(count);
  return cell;
}

installTooltips();
requireLogin();
showUser();
showMandateStats();
// A mandate claimed, given up or completed changes the player's counts of them.
onMandatesSaved(showMandateCounts);
const planetBackground = showPlanetBackground(revealSektorInList);
// A list which fills by itself cannot be looked at, as a sektor may appear on it at any moment. A
// test therefore lays this out before the page loads and makes the sektors and mandates it wants by
// hand, one call at a time, rather than sitting out the second between one round of making sektors and
// the next. Nothing in the game lays it out, so a player's list goes on filling on its own.
const areSektorsMadeByHand = (window as unknown as { makeSektorsByHand?: boolean }).makeSektorsByHand === true;

renderList();
planetBackground.showSektors(getSektorList());
showPurgeButton();
if (areSektorsMadeByHand) {
  (window as unknown as { createSektorIfNeeded: () => boolean }).createSektorIfNeeded = createSektorIfNeeded;
  // A mandate made by hand is shown as soon as it is made.
  (window as unknown as { createNewMandate: () => void }).createNewMandate = () => {
    createNewMandate();
    renderMandateList();
  };
  (window as unknown as { fillMandatePool: () => boolean }).fillMandatePool = () => {
    const isCreated = fillMandatePool();
    renderMandateList();
    return isCreated;
  };
} else {
  startCreatingSektors(refreshPage);
  fillMandatePool();
}
renderMandateList();
renderLeaderboard();

// The standings are worked out from the sektors, so they are drawn anew whenever the sektors change.
function refreshPage() {
  renderList();
  planetBackground.showSektors(getSektorList());
  renderLeaderboard();
}
