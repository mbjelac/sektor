import { installTooltips } from "../tooltip.ui";
import { requireLogin } from "../login/requireLogin";
import { showUser } from "../login/userDisplay.ui";
import { getSektorList, SektorListItem } from "./sektorList.api";
import { getUsername } from "../login/login.api";
import { getSektorSummary } from "./sektorSummary";
import { globeAsiaAustraliaIcon, oreDeposits, userIcon } from "../icons";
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
import { onMandatesSaved } from "../mandates/mandates.api";
import { canClaimMoreSektors, pointsToNextAllowance } from "../playerLevel";
import { isBiomeOpenOnLevel } from "../biomes";
import { scoreOfPlayer } from "../score/currentPlayerScore";
import { showPlayerScore } from "../score/playerScore.ui";
import { levelOf, reachLevel } from "../score/reachLevel";
import { showPlayerLevel } from "../score/playerLevel.ui";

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
  // Any sektor appearing or changing may change what the player's trade is worth, and so the level
  // they reach, which is worked out first, as it says which sektors they may claim.
  const score = scoreOfPlayer(getUsername(), sektors, summaries);
  const level = reachLevel(getUsername(), score);
  showPlayerScore(score);
  showPlayerLevel(level);

  container.appendChild(createHeader(sektors, level, score));

  for (const sektor of sektors.filter(isShownToPlayer)) {
    container.appendChild(createListItem(sektor));
  }

  updateGlobalStatePanel({ globalImportsAndExports: planetImportsAndExports, playerImportsAndExports });
}

function createHeader(sektors: SektorListItem[], level: number | null, score: number | null): HTMLElement {
  const header = document.createElement("div");
  header.className = "sektor-list-header";

  header.appendChild(createListTitle("Sektors"));

  const allowanceNotice = createAllowanceNotice(sektors, level, score);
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

  return header;
}

// A player owning as many sektors as their level allows is told, below the name of the list, that they
// can claim no more, and how many more points to score before they can. A player on a level no
// higher one allows more than is told only that they can claim no more. Somebody not logged in is
// told nothing.
function createAllowanceNotice(sektors: SektorListItem[], level: number | null, score: number | null): HTMLElement | null {
  if (level === null || score === null) return null;
  if (canClaimMoreSektors(sektors.map(sektor => sektor.owner), getUsername(), level)) return null;

  const notice = document.createElement("div");
  notice.id = "sektor-allowance-notice";
  const pointsMissing = pointsToNextAllowance(level, score);
  notice.innerHTML = pointsMissing === null
    ? "No more sektors allowed."
    : `No more sektors allowed.<br>Score <b>${pointsMissing}</b> more points to increase allowance.`;
  return notice;
}

// A sektor nobody owns of a biome type the level the player is on does not open is left off the list
// and unmarked on the planet, as they cannot claim it. A sektor somebody owns is shown, whatever its
// biome type, and so is a sektor lying nowhere on the planet, which has no biome type.
function isShownToPlayer(sektorListItem: SektorListItem): boolean {
  if (sektorListItem.owner) return true;
  const location = sektorListItem.location;
  const region = location && getPlanet().regionRings[location.ring]?.[location.index];
  if (!region) return true;
  return isBiomeOpenOnLevel(regionCover(region), levelOf(getUsername()));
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
planetBackground.showSektors(getSektorList().filter(isShownToPlayer));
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
  planetBackground.showSektors(getSektorList().filter(isShownToPlayer));
  renderLeaderboard();
}
