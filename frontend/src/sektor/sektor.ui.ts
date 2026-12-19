import { installTooltips } from "../tooltip.ui";
import { showFunctionsUnlockedDialog } from "./functionsUnlockedDialog.ui";
import p5 from "p5";
import {drawFloor, drawFloorWireframe} from "../../../shared/drawFloor";
import {parseCommands} from "../../../shared/parseCommands";
import {BakedBodies, bakeCommands, drawBakedBodies} from "../../../shared/bakeCommands";
import {withoutDepthWrites} from "../../../shared/applyCommands";
import {BLOCK_SIZE} from "../../../shared/constants";
import {initToolbar, updateToolbarAvailability, getSelectedBuilding, onBuildingSelected, deselectBuilding, getBuildingCode, getBuildingVariantNumber, DESTRUCTION_TOOL} from "./buildingToolbar.ui";
import { BuildingLocation, BuildingResourceAmounts, Location, Sektor, SektorState } from "./Sektor";
import { buildingDefinitions, everyBuildingDefinition } from "./buildings/buildings";
import {showBuildingPanel, hideBuildingPanel} from "./buildings/buildingPanel.ui";
import { randomVariantIndex } from "./buildings/buildingVariant";
import { updateSektorStatePanel } from "./sektorStatePanel.ui";
import { onResourceHover, ResourcePointing } from "../resourceHover.ui";
import { getSektorData, saveSektorData } from "./sektor.api";
import { getPlanetImportsAndExportsWhileBuilding, getPlayerImportsAndExportsWhileBuilding } from "../planetImportsAndExports";
import { resourceMarkingOf } from "./resourceMarking";
import { onWarningSignsShown, showDirectionMessages, showMandateMessages, updateMessages, WarningSigns } from "../messages.ui";
import { recalculateMandates } from "../mandates/recalculateMandates";
import { getMandates, onMandatesSaved } from "../mandates/mandates.api";
import { getGivenSektorName, getSektorList, getSektorLocation, getSektorOwner, getTakenSektorNames, removeSektorOwner, setGivenSektorName, setSektorOwner } from "../list/sektorList.api";
import { locationPropertiesToLocations } from "./locationProperties";
import { initPropertyToggler, getSelectedProperty, selectProperty } from "./propertyToggler.ui";
import { floorColor, floorColorAlongRange, propertyValueColor } from "../properties";
import { desertFloorFraction } from "./desertFloor";
import { getLocalResources, getResourceIcon } from "../resources";
import { arrowLeftIcon, buildingOfficeIcon, ecosystemDamage as deforestationIcon, eyeIcon, faceSmileIcon, pencilSquareIcon, xMarkIcon } from "../icons";
import { sektorDeforestation } from "./deforestation";
import { createClaimButton } from "../claimButton.ui";
import { canClaimMoreSektors } from "../playerLevel";
import { biomesUnlockedBetweenLevels, isBiomeOpenOnLevel } from "../biomes";
import { regionCover } from "../list/regionLabels";
import { formatNumber } from "../formatNumber";
import { MODIFIER_MIN, MODIFIER_MAX } from "../../../shared/modifierLimits";
import { SEKTOR_SIZE } from "../../../shared/sektorSize";
import { ELEVATION, GROUND, isRiver, RIVER_FROM_EAST, RIVER_FROM_NORTH, SEA } from "../../../shared/terrain";
import { drawRiverBed, drawRiverGlints, drawRiverSurface, RIVER_NAME, RiverSquare } from "./river.ui";
import { riverGlintStrips, riverSideFlowedInFrom, riverSides } from "./river";
import { elevationRenderingCode, elevationSides, squareVariation, ELEVATION_NAME } from "./terrainFeatures";
import { FOREST_NAME, forestRenderingCode } from "./forest";
import { terrainStyleOfRegion } from "./terrainStyle";
import { elevationCoverOfRegion } from "./elevationCover";
import { PlanetRegion } from "../list/parsePlanet";
import { getPlanet } from "../list/planet";
import { drawSeaBed, drawSeaGlints, drawSeaSurface, SeaSquare, SEA_COLOR, SEA_NAME } from "./sea.ui";
import { getUsername } from "../login/login.api";
import { requireLogin } from "../login/requireLogin";
import { showClaimDialog } from "../claimDialog.ui";
import { showAbandonDialog } from "./abandonDialog.ui";
import { showUser } from "../login/userDisplay.ui";
import { isTestMode } from "../testMode";
import { showRenameDialog } from "../renameDialog.ui";
import { hideMandatePanel, showMandateButton, showMandateCounts } from "../mandates/mandateButton.ui";
import { renderMandateList } from "../mandates/mandateList.ui";
import { scoreOfPlayer } from "../score/currentPlayerScore";
import { getSektorSummary } from "../list/sektorSummary";
import { scoreDirectionsOf } from "../score/currentScoreAnalysis";
import { showPlayerScore } from "../score/playerScore.ui";
import { levelOf, reachLevel } from "../score/reachLevel";
import { showPlayerLevel } from "../score/playerLevel.ui";
import { locationQualityModifier } from "./locationQuality";

installTooltips();
requireLogin();
showUser();
showMandateButton();
showScore();

const FLOOR_PROPERTY = "soil";
const sektorId = new URLSearchParams(window.location.search).get("id");
// A sektor is only opened for building by the player who claimed it. Everybody else looks at
// it without the tools for changing it, as does its owner when asking for view mode.
let isViewMode = new URLSearchParams(window.location.search).get("mode") === "view" || !isSektorOwnedByCurrentPlayer();

function isSektorOwnedByCurrentPlayer(): boolean {
  const owner = getSektorOwnerName();
  return owner !== null && owner === getUsername();
}

function getSektorOwnerName(): string | null {
  // The sektor of a test run is made up along with its locations, and belongs to whoever opened it.
  if (isTestMode) return getUsername();
  return sektorId ? getSektorOwner(sektorId) : null;
}

// The player is shown which sektor they are looking at, above the panels on the left.
function showSektorName() {
  document.getElementById("sektor-header")?.remove();

  const header = document.createElement("div");
  header.id = "sektor-header";

  const title = document.createElement("div");
  title.id = "sektor-title";
  header.appendChild(title);

  // The way back to the list sits in front of the name of the sektor being left.
  const leaveButton = document.createElement("button");
  leaveButton.id = "leave-button";
  leaveButton.dataset.title = "Back to list";
  leaveButton.innerHTML = arrowLeftIcon;
  leaveButton.addEventListener("click", () => { window.location.href = "/"; });
  title.appendChild(leaveButton);

  const nameElement = document.createElement("div");
  nameElement.id = "sektor-name";
  nameElement.textContent = getDisplayedSektorName();
  title.appendChild(nameElement);

  // A sektor is the player's to call what they like, but only while they are the one building on
  // it, so the pencil is not there for anybody looking at somebody else's sektor.
  if (!isViewMode) title.appendChild(createRenameButton());

  const claimOrAbandonButton = createClaimOrAbandonButton();
  if (claimOrAbandonButton) title.appendChild(claimOrAbandonButton);

  document.getElementById("left-panels")!.prepend(header);

  showSektorStats(sektor.getSektorState());
}

function createRenameButton(): HTMLElement {
  const renameButton = document.createElement("button");
  renameButton.id = "rename-button";
  renameButton.dataset.title = "Rename sektor";
  renameButton.innerHTML = pencilSquareIcon;
  renameButton.addEventListener("click", renameSektor);
  return renameButton;
}

// The sektor goes by its new name from the moment it is given one, so the header is drawn again
// with it.
function renameSektor() {
  showRenameDialog({
    name: getGivenSektorName(sektorId!) ?? "",
    takenNames: getTakenSektorNames(sektorId!),
    onRenamed: givenName => {
      setGivenSektorName(sektorId!, givenName);
      showSektorName();
    },
  });
}

// Taking a sektor up and giving it up stand beside its name: a sektor nobody holds is offered to the
// player looking at it, unless they already own as many sektors as their level allows,
// or are not yet on the level its biome type needs, and the player's own sektor can be
// given up. A sektor somebody else holds offers neither.
function createClaimOrAbandonButton(): HTMLElement | null {
  const owner = getSektorOwnerName();
  if (!owner) {
    if (!canCurrentPlayerClaimSektors() || !isSektorBiomeOpen()) return null;
    const claimButton = createClaimButton(claimSektor);
    claimButton.id = "map-claim-button";
    return claimButton;
  }
  if (owner === getUsername()) return createAbandonButton();
  return null;
}

function canCurrentPlayerClaimSektors(): boolean {
  const sektorOwnerNames = getSektorList().map(sektorListItem => sektorListItem.owner);
  return canClaimMoreSektors(sektorOwnerNames, getUsername(), levelOf(getUsername()));
}

// A sektor lying nowhere on the planet has no biome type, and is closed to nobody.
function isSektorBiomeOpen(): boolean {
  if (!sektorRegion) return true;
  return isBiomeOpenOnLevel(regionCover(sektorRegion), levelOf(getUsername()));
}

// A sektor carries the name it was made with, so the player is only asked whether they want it.
// It is claimed without leaving the map, which then turns from being looked at into being built on.
function claimSektor() {
  showClaimDialog({
    sektorName: getGivenSektorName(sektorId!) ?? sektorId!,
    onConfirmed: () => {
      setSektorOwner(sektorId!, getUsername()!);
      // Edit mode is entered before the header is drawn again, as it is what puts the pencil for
      // renaming beside the name. It is entered before the sektor claimed is counted towards the
      // player's mandates, so that the toolbar it shows tells of the buildings the claim unlocks.
      enterEditMode();
      recalculateMandates(getUsername());
      showScore();
      showFunctionsUnlocked();
      showSektorName();
      showSektorOwner();
    },
  });
}

function enterEditMode() {
  isViewMode = false;
  showToolbarToOwner();
  showMessagesToOwner();
}

// Only the owner of a sektor builds on it, so nobody else is shown what could be built there.
// The owner keeps the toolbar also when asking for view mode, only without the tools for changing
// the sektor.
function showToolbarToOwner() {
  const constructionPanel = document.getElementById("construction-panel")!;
  constructionPanel.hidden = !isSektorOwnedByCurrentPlayer();
  if (!constructionPanel.hidden) initToolbar(getBuilderLevel(), isViewMode);
}

// What the messages tell is advice to whoever builds on the sektor, so nobody else is shown them: not
// the owner of another player's sektor, nor anybody looking at a sektor nobody has claimed yet.
function showMessagesToOwner() {
  document.getElementById("messages")!.hidden = !isSektorOwnedByCurrentPlayer();
}

function createAbandonButton(): HTMLElement {
  const abandonButton = document.createElement("button");
  abandonButton.id = "map-abandon-button";
  abandonButton.textContent = "Abandon";
  abandonButton.addEventListener("click", abandonSektor);
  return abandonButton;
}

// A sektor given up is nobody's again, and the player has nothing more to do on it, so they are
// taken back to the list. The sektor of a test run is stored nowhere, so there is no owner to take
// off it.
function abandonSektor() {
  showAbandonDialog({
    sektorName: getDisplayedSektorName(),
    onConfirmed: () => {
      if (sektorId) removeSektorOwner(sektorId);
      // The sektor given up no longer counts towards the player's mandates.
      recalculateMandates(getUsername());
      window.location.href = "/";
    },
  });
}

// A sektor claimed by another player carries their name, so that the player knows whose sektor
// they are looking at. Their own sektor carries nothing, and nor does a sektor nobody holds.
function showSektorOwner() {
  const owner = getSektorOwnerName();
  if (!owner || owner === getUsername()) return;

  const ownerElement = document.createElement("div");
  ownerElement.id = "sektor-owner";

  const label = document.createElement("span");
  label.className = "sektor-owner-label";
  label.textContent = "Owned by:";
  ownerElement.appendChild(label);

  const ownerName = document.createElement("span");
  ownerName.className = "sektor-owner-name";
  ownerName.textContent = owner;
  ownerElement.appendChild(ownerName);

  document.getElementById("sektor-header")!.appendChild(ownerElement);
}

function getDisplayedSektorName(): string {
  // The sektor of a test run is made up along with its locations, and so is its name.
  if (isTestMode) return "Test Sektor";
  // A sektor nobody has claimed and named yet is shown as having no name, as it is in the list.
  return (getGivenSektorName(sektorId!) ?? "").trim() || "No name";
}

if (!isTestMode && (!sektorId || !getSektorData(sektorId))) {
  showSektorNotFound();
}

function showSektorNotFound() {
  document.body.innerHTML = "";
  const message = document.createElement("div");
  message.id = "sektor-not-found";
  message.textContent = "Sektor not found";
  document.body.appendChild(message);
  throw new Error("Sektor not found");
}

// Every location gets the same properties every time the test sektor is opened, so that the
// tests always see the same map. Each value is spread over the whole range a property value
// can take, however wide that range is.
function createTestLocations(gridSize: number): Location[][] {
  const propertyValueCount = MODIFIER_MAX - MODIFIER_MIN + 1;
  return Array.from({ length: gridSize }, (_, x) =>
    Array.from({ length: gridSize }, (_, z) => ({
      properties: {
        soil: ((x * 17 + z * 31) % propertyValueCount) + MODIFIER_MIN,
        groundwater: ((x * 13 + z * 23) % propertyValueCount) + MODIFIER_MIN,
        ore: ((x * 7 + z * 41) % propertyValueCount) + MODIFIER_MIN,
        insolation: ((x * 29 + z * 11) % propertyValueCount) + MODIFIER_MIN,
        wind: ((x * 37 + z * 19) % propertyValueCount) + MODIFIER_MIN,
        // Nothing has been built in the test sektor to foul it.
        pollution: 0,
      },
    }))
  );
}

function getLocations(): Location[][] {
  if (isTestMode) {
    return createTestLocations(SEKTOR_SIZE);
  }
  if (sektorId) {
    const sektorData = getSektorData(sektorId);
    if (sektorData) {
      return locationPropertiesToLocations(sektorData.locationProperties);
    }
  }
  return [];
}

// What every square of the map is made of. A sektor made before there was any sea carries no
// terrain at all, and is taken to be dry land the whole way across.
function getTerrain(): number[][] {
  if (isTestMode) {
    return createTestTerrain();
  }
  if (sektorId) {
    const terrainOfSektor = getSektorData(sektorId)?.terrain;
    if (terrainOfSektor) return terrainOfSektor;
  }
  return Array.from({ length: SEKTOR_SIZE }, () => Array.from({ length: SEKTOR_SIZE }, () => GROUND));
}

// The test sektor has a bay in one corner, rock standing about the rim, a river coming in over the
// rim at the far side and turning to run out over the rim again, and dry land everywhere else, so that the tests see water, rock, land and the coast between them, in the same place
// every time. The middle of the map is left plain ground, as that is where a test puts its
// buildings, and so are the four corners, one of which a test builds on to see the sides of a
// floor.
const TEST_TERRAIN_ROWS = [
  "~~~~....^.",
  "~~~......^",
  "~~........",
  "~.........",
  "..........",
  ".........^",
  "..........",
  "......5333",
  "^.....5...",
  ".^....5...",
];

const TEST_TERRAIN_SQUARES: { [drawn: string]: number } = {
  "~": SEA,
  "^": ELEVATION,
  ".": GROUND,
  "3": RIVER_FROM_NORTH,
  "5": RIVER_FROM_EAST,
};

function createTestTerrain(): number[][] {
  return TEST_TERRAIN_ROWS.map(row => [...row].map(square => TEST_TERRAIN_SQUARES[square]));
}

const terrain = getTerrain();
const sektorRegion = getSektorRegion();
const terrainStyle = terrainStyleOfRegion(sektorRegion);
const elevationCover = elevationCoverOfRegion(sektorRegion);
const sektor = new Sektor(getLocations(), everyBuildingDefinition, getLocalResources(), terrain);
const locations = sektor.getLocations();
const initialEcosystemSupport = getInitialEcosystemSupport();
// A building just put up is shown going up for a while, from the moment it was placed, before it
// is shown standing there finished.
interface Construction {
  renderingCode: string;
  duration: number;
  startMillis: number;
}
const placedBuildings: { type: string; location: BuildingLocation; variantIndex?: number; code: string; construction?: Construction; animationStartDelayMillis: number }[] = [];

// The region of the planet the sektor lies on, which the look of its ground, rock and forests is
// taken from. The test sektor lies nowhere on the planet, and neither does a sektor made before
// sektors were put on it.
function getSektorRegion(): PlanetRegion | null {
  if (isTestMode || !sektorId) return null;
  const location = getSektorLocation(sektorId);
  if (!location) return null;
  return getPlanet().regionRings[location.ring]?.[location.index] ?? null;
}

function locationsToLocationProperties(locationMatrix: Location[][]): { [key: string]: number[][] } {
  if (locationMatrix.length === 0) return {};
  const propertyNames = Object.keys(locationMatrix[0][0].properties);
  return Object.fromEntries(
    propertyNames.map(name => [
      name,
      locationMatrix.map(row => row.map(location => location.properties[name])),
    ])
  );
}

function saveState() {
  if (!sektorId) return;
  const state = sektor.getState();
  saveSektorData(sektorId, {
    // The terrain of a sektor is settled when it is made and never changes, so it is written back
    // on every save, which would otherwise drop it.
    terrain,
    locationProperties: locationsToLocationProperties(locations),
    buildings: state.buildings,
    initialEcosystemSupport,
  });
  // A sektor changed is a change to what its owner's sektors do between them.
  recalculateMandates(getSektorOwnerName());
  // Whoever's sektor it is, it may change what the player looking at it earns by their trade, and
  // so the level they reach, and what it unlocks.
  showScore();
  showFunctionsUnlocked();
}

// The score of the player looking at the map, whoever's sektor it is, the level it reaches them, and
// the changes which would raise it the most.
function showScore() {
  const sektors = getSektorList();
  const sektorSummaries = sektors.map(sektorListItem => getSektorSummary(sektorListItem.id));
  const score = scoreOfPlayer(getUsername(), sektors, sektorSummaries);
  const level = reachLevel(getUsername(), score);
  showPlayerScore(score);
  showPlayerLevel(level);
  const playerName = getUsername();
  if (playerName) showDirectionMessages(scoreDirectionsOf(playerName, sektors, sektorSummaries));
}

// The level the player building here was on when last told what their level unlocks: the level they
// open the map on, the first for a player new to the planet, so nothing they already had is told of
// as unlocked.
let notifiedLevel = getBuilderLevel();

// A level reached may unlock buildings, which the toolbar shows at once, and biome types, whose
// sektors the player may then claim, and the player is told of both. Only the player building here
// has a toolbar to show them in.
function showFunctionsUnlocked() {
  if (document.getElementById("construction-panel")!.hidden) return;
  const level = getBuilderLevel();
  const unlockedBuildings = updateToolbarAvailability(level);
  const unlockedBiomes = biomesUnlockedBetweenLevels(notifiedLevel, level);
  notifiedLevel = level;
  if (unlockedBuildings.length > 0 || unlockedBiomes.length > 0) {
    showNotification("functionsUnlocked", "lime", dismissNotification =>
      showFunctionsUnlockedDialog(unlockedBuildings, unlockedBiomes, dismissNotification));
  }
}

// The mandates the player looking at the map still has to complete, whoever's sektor it is, how many
// they have, beside the icon of the list of mandates, and the list itself, where it is open, so that
// a mandate or criterion completed or no longer completed shows there at once. A mandate given up
// is no longer the player's, so all of it is shown anew once one is.
function showPlayerMandates() {
  showMandateCounts();
  renderMandateList();
  showMandateMessages(
    getMandates().filter(mandate => mandate.owner === getUsername() && !mandate.completed),
    showPlayerMandates,
  );
}

// Which buildings a toolbar offers depends on the level of the player building on this sektor. A
// sektor nobody has claimed is there for whoever is looking at it to claim, so until somebody does,
// it is the level of the player looking at it which says what its toolbar holds.
function getBuilderLevel(): number {
  return levelOf(getSektorOwnerName() ?? getUsername());
}

// How much the ecosystem was supported when the sektor was made is settled then and never changes,
// so it is read once and written back on every save, which would otherwise drop it.
function getInitialEcosystemSupport(): number {
  if (isTestMode || !sektorId) return 0;
  return getSektorData(sektorId)?.initialEcosystemSupport ?? 0;
}

// A building whose function is starved, which is disabled, or whose output pollution has decreased,
// has a warning sign over it, but the sign is shown only while the player asks for it through a
// message telling of the building: while the resource of a message of a shortage is pointed at, the
// signs of the buildings going without it, and for a while after the eye button of a message naming
// no resource is clicked, the signs of the buildings it tells of.
let pointedAtWarningSignLocations: BuildingLocation[] = [];
const CLICKED_WARNING_SIGNS_DURATION_MILLISECONDS = 3000;
let clickedWarningSignLocations: BuildingLocation[] = [];
let clickedWarningSignsShownUntil = 0;

function updateSektorState() {
  const sektorState = sektor.getSektorState();
  // What this sektor moves is worth what it does for the planet, so the planet is worked out anew
  // with this sektor as it now stands every time anything here changes.
  const planetImportsAndExports = getPlanetImportsAndExportsWhileBuilding(sektorId, sektorState);
  const playerImportsAndExports = getPlayerImportsAndExportsWhileBuilding(
    sektorId,
    sektorState,
    getSektorOwnerName() === getUsername(),
    getUsername(),
  );
  updateSektorStatePanel(sektorState, { globalImportsAndExports: planetImportsAndExports, playerImportsAndExports });
  pointAtResource(hoveredResource);
  const buildingsWithOutputDecreasedByPollution = sektor.findBuildingsWithOutputDecreasedByPollution();
  updateMessages(
    sektorState.habitatShortages,
    sektorState.buildingShortages,
    buildingsWithOutputDecreasedByPollution.length > 0,
    sektorState.disabledBuildings.length,
    sektorState.wastedExportAmount,
  );
  refreshOpenBuildingPanel();
  showSektorStats(sektorState);
}

// What a building is starved of can change with anything built or switched elsewhere in the
// sektor, so an open panel is redrawn from the new state rather than left showing the old one.
function refreshOpenBuildingPanel() {
  if (!selectedBuildingLocation) return;
  const openedBuilding = placedBuildings.find(building =>
    building.location.x === selectedBuildingLocation!.x && building.location.y === selectedBuildingLocation!.y
  );
  if (openedBuilding) openBuildingPanel(openedBuilding);
}

// How far along a sektor is stands beside its name: how much of it is built over, how happy its
// people are and how much of it is deforested. How much it imports and exports is left out: the
// panel on the right lists it resource by resource and totals it against what its hubs can carry.
function showSektorStats(sektorState: SektorState) {
  document.getElementById("sektor-stats")?.remove();

  const stats = document.createElement("div");
  stats.id = "sektor-stats";
  // A sektor has a hundred places to build on, so the number of its buildings is also how much of
  // it is built over.
  stats.appendChild(createStat(buildingOfficeIcon, "Buildings", `${formatNumber(sektor.getState().buildings.length)} %`));
  stats.appendChild(createStat(faceSmileIcon, "Hapiness", formatHapiness(sektorState)));
  stats.appendChild(createStat(deforestationIcon, "Deforestation", formatDeforestation(sektorState)));

  document.getElementById("sektor-title")!.appendChild(stats);
}

// How happy the sektor's people are is told against how happy they could be, so the player sees
// how far their habitats are from being given all they ask for. A sektor with no habitat could make
// no Hapiness at all, so there is nothing to tell it against and it stands at nothing.
function formatHapiness(sektorState: SektorState): string {
  const percentage = sektorState.possibleHapiness === 0
    ? 0
    : Math.round(sektorState.hapiness / sektorState.possibleHapiness * 100);
  return `${formatNumber(sektorState.hapiness)} / ${formatNumber(sektorState.possibleHapiness)} (${percentage} %)`;
}

function formatDeforestation(sektorState: SektorState): string {
  const deforestation = sektorDeforestation(initialEcosystemSupport, sektorState.ecosystemSupport);
  return `${formatNumber(deforestation.deforestation)} / ${formatNumber(deforestation.initialEcosystemSupport)} (${deforestation.percentage} %)`;
}

function createStat(icon: string, tooltip: string, value: string): HTMLElement {
  const stat = document.createElement("div");
  stat.className = "sektor-stat";

  const iconElement = document.createElement("span");
  iconElement.className = "sektor-stat-icon";
  iconElement.innerHTML = icon;
  iconElement.dataset.title = tooltip;
  stat.appendChild(iconElement);

  const valueElement = document.createElement("span");
  valueElement.className = "sektor-stat-value";
  valueElement.textContent = value;
  stat.appendChild(valueElement);

  return stat;
}

function loadSavedState() {
  if (!sektorId) return;
  const sektorData = getSektorData(sektorId);
  if (!sektorData) return;
  sektor.loadState({ buildings: sektorData.buildings });
  for (const building of sektorData.buildings) {
    const code = placedBuildingCode(building.type, building.location, building.variantIndex);
    if (code) {
      placedBuildings.push({
        type: building.type,
        location: building.location,
        variantIndex: building.variantIndex,
        code,
        animationStartDelayMillis: randomAnimationStartDelayMillis(building.type),
      });
      floorGeometryNeedsRebaking = true;
    }
  }
  updateSektorState();
}

let selectedBuildingLocation: BuildingLocation | null = null;
// Pointing at a resource marks what the sektor does with it: the buildings taking it in stand out in
// red, and the ones making it in green, neither of which anything else on the map is drawn in.
const IMPORT_HIGHLIGHT_COLOR: [number, number, number] = [255, 0, 0];
const EXPORT_HIGHLIGHT_COLOR: [number, number, number] = [0, 192, 0];

let hoveredResource: ResourcePointing | null = null;
// What every building takes in and gives out of the resource pointed at only changes with the
// sektor, so it is worked out when the resource is pointed at and whenever the sektor changes,
// rather than every frame.
let hoveredResourceAmounts: BuildingResourceAmounts[] = [];

// Wherever the resource is pointed at, only functions running count towards what a building is told
// to take in and give out, as a stopped function takes nothing in and gives nothing out.
function pointAtResource(resourcePointing: ResourcePointing | null) {
  hoveredResource = resourcePointing;
  hoveredResourceAmounts = resourcePointing
    ? sektor.getBuildingResourceAmounts(resourcePointing.resourceName)
    : [];
  pointedAtWarningSignLocations = resourcePointing?.shortageOf
    ? sektor.findBuildingsGoingWithout(resourcePointing.resourceName, resourcePointing.shortageOf === "habitats")
    : [];
}
// Clicked again while they are shown, the signs are shown for the whole while anew.
function showWarningSigns(warningSigns: WarningSigns) {
  clickedWarningSignLocations = warningSigns === "pollution"
    ? sektor.findBuildingsWithOutputDecreasedByPollution()
    : sektor.getSektorState().disabledBuildings;
  clickedWarningSignsShownUntil = performance.now() + CLICKED_WARNING_SIGNS_DURATION_MILLISECONDS;
}

function openBuildingPanel(placed: { type: string; location: BuildingLocation; variantIndex?: number; code: string }) {
  const buildingState = sektor.getBuildingState(placed.location);
  if (!buildingState) return;
  const code = placedBuildingCode(placed.type, placed.location, placed.variantIndex);
  if (!code) return;
  const placedFloorColor = floorColorAt(placed.location.x, placed.location.y);
  selectedBuildingLocation = placed.location;
  const definition = buildingDefinitions.find(definition => definition.name === placed.type);
  showBuildingPanel({
    name: placed.type,
    code: code,
    modifier: placedBuildingModifier(placed),
    buildingFunctions: buildingState.buildingFunctions,
    unusedPool: buildingState.unusedPool,
    disabled: buildingState.disabled,
    outputDecreasedByPollution: sektor.isOutputDecreasedByPollution(placed.location),
    locationProperties: locations[placed.location.x]?.[placed.location.y]?.properties,
    floorColor: placedFloorColor,
    showFloor: definition?.properties.showFloor,
    drawFloorInstead: definition?.properties.marine ? drawSeaBed : undefined,
    drawOverBuilding: definition?.properties.marine ? drawStillSeaSurfaceInPanel : undefined,
    location: placed.location,
    // A sektor being looked at rather than played is only ever read, so it is shown without the
    // controls which would change it.
    onDestroy: isViewMode ? undefined : () => destroyBuilding(placed.location),
    onSetFunctionMultiplier: isViewMode ? undefined : (functionIndex, multiplier) => setFunctionMultiplier(placed.location, functionIndex, multiplier),
  });
}

// A marine building is shown in the panel standing in the sea, as it is in the toolbar: the surface
// is laid over the bed and the building writing no depth, so what reaches under the water is seen
// through it, and with no glints, as the preview is a still picture.
function drawStillSeaSurfaceInPanel(preview: p5) {
  withoutDepthWrites(preview, () => drawSeaSurface(preview));
}

// Doing a function more or fewer times over changes what the building consumes and produces, so the
// sektor is recalculated, which redraws the panel too.
function setFunctionMultiplier(location: BuildingLocation, functionIndex: number, multiplier: number) {
  sektor.setFunctionMultiplier(location, functionIndex, multiplier);
  updateSektorState();
  saveState();
}

function destroyBuilding(location: BuildingLocation) {
  const result = sektor.destroyBuilding(location);
  if (!result.success) {
    showError(result.error ?? "Cannot destroy");
    return;
  }
  const index = placedBuildings.findIndex(building => building.location.x === location.x && building.location.y === location.y);
  if (index !== -1) placedBuildings.splice(index, 1);
  floorGeometryNeedsRebaking = true;
  hideBuildingPanel();
  selectedBuildingLocation = null;
  updateSektorState();
  saveState();
}

// A square with no building on it is shown the way a building is, so that a player clicking on it
// is told what the square is and what the ground there holds. It names whatever the square is made
// of, and it comes without the button which would take a building down: there is nothing there to
// destroy, and the sea and the rock are not the player's to remove.
function openTerrainPanel(location: BuildingLocation) {
  selectedBuildingLocation = location;
  showBuildingPanel({
    name: terrainNameAt(location.x, location.y),
    code: terrainRenderingCodeAt(location.x, location.y),
    buildingFunctions: [],
    locationProperties: locations[location.x]?.[location.y]?.properties,
    floorColor: floorColorAt(location.x, location.y),
    drawFloorInstead: waterDrawnInPanelAt(location),
    location: location,
  });
}

// A square of water is shown in the panel as it is on the map, with no glints shimmering over it.
function waterDrawnInPanelAt(location: BuildingLocation): ((preview: p5) => void) | undefined {
  if (isSeaLocation(location.x, location.y)) return drawSeaInPanel;
  if (isRiverLocation(location.x, location.y)) return preview => drawRiverInPanel(preview, location);
  return undefined;
}

// The panel shows a square on its own, drawn in one pass, so the water is laid over the bed straight
// after it.
function drawSeaInPanel(preview: p5) {
  drawSeaBed(preview);
  drawSeaSurface(preview);
}

function drawRiverInPanel(preview: p5, location: BuildingLocation) {
  const sides = riverSides(terrain, location.x, location.y);
  drawRiverBed(preview, sides, floorColorAt(location.x, location.y));
  drawRiverSurface(preview, sides);
}

function terrainNameAt(gx: number, gy: number): string {
  if (isSeaLocation(gx, gy)) return SEA_NAME;
  if (isRiverLocation(gx, gy)) return RIVER_NAME;
  if (isElevationLocation(gx, gy)) return ELEVATION_NAME;
  return EMPTY_NAME;
}

// What the panel calls a square of plain ground with nothing built on it.
const EMPTY_NAME = "Empty";

// Only rock stands on a square of its own: the sea and the bare ground are the floor and nothing
// more, so the panel shows them with no bodies over the floor.
function terrainRenderingCodeAt(gx: number, gy: number): string {
  return isElevationLocation(gx, gy)
    ? elevationRenderingCode(squareVariation(gx, gy), elevationSides(terrain, gx, gy), terrainStyle, elevationCover)
    : "";
}

// The property selected in the geography panel is shown on every floor, whose edges are
// colored by that location's property value. The floors themselves already show the soil
// property, so soil needs no overlay.
function getOverlayProperty(): string | null {
  const selectedProperty = getSelectedProperty();
  return selectedProperty === FLOOR_PROPERTY ? null : selectedProperty;
}

// Selecting a building in the toolbar selects the location property its output is named after,
// so that the overlay shows where the building produces the most; deselecting it, or selecting
// a building whose outputs name no property, goes back to plain soil floors.
function selectBuildingProperty(buildingName: string | null) {
  const buildingDefinition = buildingDefinitions.find(definition => definition.name === buildingName);
  const outputs = buildingDefinition?.buildingFunctions.map(buildingFunction => buildingFunction.outputs).flat() ?? [];
  selectProperty(outputs.find(output => output.locationProperty !== undefined)?.locationProperty ?? FLOOR_PROPERTY);
}

// The frames are see-through, so they leave the depth of the scene alone: a building standing
// behind a frame is drawn after it, and would otherwise be cut away where the frame lies over it.
function drawPropertyOverlay(p: p5, propertyName: string) {
  withoutDepthWrites(p, () => {
    for (let x = 0; x < SEKTOR_SIZE; x++) {
      for (let y = 0; y < SEKTOR_SIZE; y++) {
        const propertyValue = locations[x]?.[y]?.properties[propertyName] ?? 0;
        // A square holding none of the property would get a frame too faint to see, so it is
        // left without one.
        if (propertyValue === 0) continue;
        drawLocationHighlight(p, { x, y }, propertyValueColor(propertyName, propertyValue));
      }
    }
  });
}

// The highlight sits clear above the floor rather than on it, so that the two do not fight
// over the same depth, which shows up as the floor's wireframe stippling through it.
function drawLocationHighlight(p: p5, location: BuildingLocation, color: [number, number, number] | [number, number, number, number]) {
  const { wx, wz } = gridToWorld(location.x, location.y);
  const borderWidth = BLOCK_SIZE * 0.04;
  const thickness = BLOCK_SIZE * 0.01;
  const heightAboveFloor = BLOCK_SIZE * 0.01;
  const sides = [
    { x: wx, z: wz - HALF + borderWidth / 2, w: BLOCK_SIZE, d: borderWidth },
    { x: wx, z: wz + HALF - borderWidth / 2, w: BLOCK_SIZE, d: borderWidth },
    { x: wx - HALF + borderWidth / 2, z: wz, w: borderWidth, d: BLOCK_SIZE },
    { x: wx + HALF - borderWidth / 2, z: wz, w: borderWidth, d: BLOCK_SIZE },
  ];
  for (const side of sides) {
    p.push();
    p.noStroke();
    p.noLights();
    p.fill(color[0], color[1], color[2], color[3] ?? 255);
    p.translate(side.x, -FLOOR_HEIGHT / 2 - heightAboveFloor - thickness / 2, side.z);
    p.box(side.w, thickness, side.d);
    p.pop();
  }
}

const WARNING_SIZE = BLOCK_SIZE * 0.36;
const WARNING_HEIGHT = BLOCK_SIZE * 0.595;

// A warning is a sign floating over the building, a page element laid over the canvas rather than
// drawn in it, so that no building standing in front of it can hide it. Each frame it is moved to
// where its middle shows on the screen and sized to the zoom, so that it stays as big beside its
// building as it would be drawn on the map.
const warningSignElements: HTMLElement[] = [];

const WARNING_SIGN_SVG = `<svg viewBox="-50 -50 100 90" xmlns="http://www.w3.org/2000/svg">
  <polygon points="0,-50 50,40 -50,40" fill="#ffdd00"/>
  <rect x="-5" y="-20" width="10" height="30" fill="#000"/>
  <rect x="-5" y="17" width="10" height="10" fill="#000"/>
</svg>`;

// A building whose sign is asked for twice over has one sign.
function uniqueLocations(locations: BuildingLocation[]): BuildingLocation[] {
  return locations.filter((location, locationIndex) =>
    locations.findIndex(otherLocation => otherLocation.x === location.x && otherLocation.y === location.y) === locationIndex);
}

function updateWarningSigns(p: p5, warnedLocations: BuildingLocation[], currentZoom: number) {
  resizeOverlayElements(warningSignElements, warnedLocations.length, "warning-sign", WARNING_SIGN_SVG);
  warnedLocations.forEach((location, signIndex) => {
    const signElement = warningSignElements[signIndex];
    const { wx, wz } = gridToWorld(location.x, location.y);
    const { screenX, screenY } = worldToScreen(p, wx, -WARNING_HEIGHT, wz, currentZoom);
    signElement.style.left = `${screenX}px`;
    signElement.style.top = `${screenY}px`;
    signElement.style.width = `${WARNING_SIZE / currentZoom}px`;
  });
}

// Elements laid over the canvas are kept as many as there is to show, made or removed as that
// changes, rather than made anew every frame.
function resizeOverlayElements(elements: HTMLElement[], count: number, className: string, innerHTML = "") {
  const container = document.getElementById("canvas-container")!;
  while (elements.length < count) {
    const element = document.createElement("div");
    element.className = className;
    element.innerHTML = innerHTML;
    container.appendChild(element);
    elements.push(element);
  }
  while (elements.length > count) {
    elements.pop()!.remove();
  }
}

// A label saying how much of the pointed-at resource a building takes in (-) or makes (+) is a page
// element laid over the canvas rather than drawn in it, so that its text and icon come out as crisp
// as the rest of the page does at any zoom, and no building can stand in front of it. Each frame it
// is moved to where the centre of its square shows on the screen.
const resourceAmountLabelElements: HTMLElement[] = [];

interface ResourceAmountLabel {
  location: BuildingLocation;
  text: string;
}

function updateResourceAmountLabels(
  p: p5,
  resourceAmountLabels: ResourceAmountLabel[],
  currentZoom: number,
) {
  resizeOverlayElements(resourceAmountLabelElements, resourceAmountLabels.length, "resource-amount-label");
  resourceAmountLabels.forEach((resourceAmountLabel, labelIndex) => {
    const labelElement = resourceAmountLabelElements[labelIndex];
    const { wx, wz } = gridToWorld(resourceAmountLabel.location.x, resourceAmountLabel.location.y);
    const { screenX, screenY } = worldToScreen(p, wx, -FLOOR_HEIGHT / 2, wz, currentZoom);
    showResourceAmountLabelContent(labelElement, resourceAmountLabel);
    labelElement.style.left = `${screenX}px`;
    labelElement.style.top = `${screenY}px`;
  });
}

// The labels are moved every frame, but what they say only changes with the resource pointed at, so
// a label is filled anew only when it is to say something else.
function showResourceAmountLabelContent(labelElement: HTMLElement, resourceAmountLabel: ResourceAmountLabel) {
  if (labelElement.textContent === resourceAmountLabel.text) return;
  labelElement.textContent = resourceAmountLabel.text;
}

// The view is orthographic, so a point lands on the screen as far from its middle as it lies from
// the eye along the camera's right and up, one pixel for every zoom's worth of world.
function worldToScreen(p: p5, worldX: number, worldY: number, worldZ: number, currentZoom: number): { screenX: number; screenY: number } {
  const { eyeX, eyeY, eyeZ, rightX, rightY, rightZ, upX, upY, upZ } = getCameraBasis(p);
  const fromEyeX = worldX - eyeX;
  const fromEyeY = worldY - eyeY;
  const fromEyeZ = worldZ - eyeZ;
  const alongRight = rightX * fromEyeX + rightY * fromEyeY + rightZ * fromEyeZ;
  const alongUp = upX * fromEyeX + upY * fromEyeY + upZ * fromEyeZ;
  return {
    screenX: p.width / 2 + alongRight / currentZoom,
    screenY: p.height / 2 + alongUp / currentZoom,
  };
}

// Drawing the hundred floors one by one costs p5 a geometry rebuild and a GPU upload per
// floor per frame, which dwarfs everything else on the canvas. The grid only changes when a
// building that hides its floor is built or destroyed, so it is baked into a single geometry
// and rebaked only then.
let opaqueFloorGeometry: p5.Geometry | null = null;
let waterSurfaceGeometry: p5.Geometry | null = null;
let floorGeometryNeedsRebaking = true;

// The map is baked in two parts because it has to be drawn in two passes. Everything solid goes
// into the first — the land, and the beds of the sea, which are as solid as the land is — and
// fills the depth buffer, so that nothing buried under the map shows through it. Only the surfaces
// of the water go into the second, which is laid over the first writing no depth of its own,
// because a surface half seen through must not hide the bed and the buildings standing behind it.
function rebakeFloorGeometry(p: p5) {
  if (opaqueFloorGeometry) {
    p.freeGeometry(opaqueFloorGeometry);
  }
  if (waterSurfaceGeometry) {
    p.freeGeometry(waterSurfaceGeometry);
  }
  opaqueFloorGeometry = p.buildGeometry(() => bakeOpaqueFloors(p));
  waterSurfaceGeometry = p.buildGeometry(() => bakeWaterSurfaces(p));
  floorGeometryNeedsRebaking = false;
}

function bakeOpaqueFloors(p: p5) {
  forEachLocation(p, (x, z) => {
    if (!isFloorSolid(x, z)) {
      drawFloorWireframe(p, BLOCK_SIZE);
    } else if (isSeaLocation(x, z)) {
      drawSeaBed(p);
    } else if (isRiverLocation(x, z)) {
      drawRiverBed(p, riverSides(terrain, x, z), floorColorAt(x, z));
    } else {
      drawFloor(p, BLOCK_SIZE, floorColorAt(x, z));
    }
  });
}

function bakeWaterSurfaces(p: p5) {
  forEachLocation(p, (x, z) => {
    if (!isFloorSolid(x, z)) return;
    if (isSeaLocation(x, z)) drawSeaSurface(p);
    if (isRiverLocation(x, z)) drawRiverSurface(p, riverSides(terrain, x, z));
  });
}

// Every location is baked where it stands on the map, so that the whole grid comes out as one
// geometry however many passes it takes to draw it.
function forEachLocation(p: p5, bakeLocation: (x: number, z: number) => void) {
  for (let x = 0; x < SEKTOR_SIZE; x++) {
    for (let z = 0; z < SEKTOR_SIZE; z++) {
      p.push();
      const { wx, wz } = gridToWorld(x, z);
      p.translate(wx, 0, wz);
      bakeLocation(x, z);
      p.pop();
    }
  }
}

function isFloorSolid(x: number, z: number): boolean {
  const placedBuilding = placedBuildings.find(building => building.location.x === x && building.location.y === z);
  if (!placedBuilding) return true;
  const buildingDefinition = buildingDefinitions.find(definition => definition.name === placedBuilding.type);
  return buildingDefinition?.properties.showFloor !== false;
}

// Outcrops standing in the same shape, with the same sides running into neighbouring rock, draw
// the same bodies, so one bake serves every such square however many of them a map has. They are
// baked under their shape and sides rather than under their own name, which every one of them shares.
function bakedElevationBodies(p: p5, location: BuildingLocation): BakedBodies {
  const variation = squareVariation(location.x, location.y);
  const sides = elevationSides(terrain, location.x, location.y);
  const bakeName = `${ELEVATION_NAME} ${variation} ${sides.north} ${sides.east} ${sides.south} ${sides.west}`;
  return bakedBuildingBodies(p, bakeName, elevationRenderingCode(variation, sides, terrainStyle, elevationCover));
}

// Every building of a type drawn as the same variant draws the same bodies, so one bake serves all
// of its locations.
const bakedBuildings = new Map<string, BakedBodies>();

function bakedBuildingBodies(p: p5, type: string, renderingCode: string, modifier: number = 1): BakedBodies {
  const alreadyBaked = bakedBuildings.get(type);
  if (alreadyBaked) return alreadyBaked;
  const bakedBodies = bakeCommands(p, parseCommands(renderingCode, modifier));
  bakedBuildings.set(type, bakedBodies);
  return bakedBodies;
}

// A building goes up the way the variant it is drawn as does. One whose definition does not say how
// that variant goes up is there finished the moment it is placed. So is every building of a test run,
// whose screenshots would otherwise catch it half built.
function startConstruction(type: string, variantIndex: number | undefined, startMillis: number): Construction | undefined {
  if (isTestMode) return undefined;
  const constructionRender = buildingDefinitions.find(definition => definition.name === type)?.constructionRender;
  if (!constructionRender) return undefined;
  const renderingCode = constructionRender.renderingCodes[getBuildingVariantNumber(type, variantIndex)];
  if (!renderingCode) return undefined;
  return { renderingCode, duration: constructionRender.duration, startMillis };
}

// A building whose definition delays the start of its animations waits a random part of that delay,
// drawn once as it is put on the map, whether the player builds it or the sektor is loaded with it.
function randomAnimationStartDelayMillis(type: string): number {
  const randomizedDelayAnimationStart = everyBuildingDefinition.find(definition => definition.name === type)?.properties.randomizedDelayAnimationStart ?? 0;
  return Math.random() * randomizedDelayAnimationStart * 1000;
}

// The construction's animations are timed from the moment the building was placed, so they play
// from their beginning whenever the building goes up. Once the construction is over it is dropped
// and the building is drawn finished from then on, its animations held at their start and its
// ashow bodies hidden until its delay is over: the time handed on stays below zero until then.
function drawPlacedBuilding(p: p5, building: { type: string; location: BuildingLocation; variantIndex?: number; code: string; construction?: Construction; animationStartDelayMillis: number }) {
  if (building.construction) {
    const constructionMillis = p.millis() - building.construction.startMillis;
    if (constructionMillis < building.construction.duration) {
      const constructionBodies = bakedBuildingBodies(p, `${placedBuildingBakeName(building)} construction`, building.construction.renderingCode);
      drawBakedBodies(p, constructionBodies, constructionMillis);
      return;
    }
    building.construction = undefined;
  }
  const animationMillis = p.millis() - building.animationStartDelayMillis;
  const modifier = placedBuildingModifier(building);
  drawBakedBodies(p, bakedBuildingBodies(p, `${placedBuildingBakeName(building)} ${modifier}`, building.code, modifier), animationMillis);
}

// A building shows in its drawing how good its location is for what it makes, so buildings of a
// type standing on locations as good as each other are drawn alike, and are baked as one.
function placedBuildingModifier(building: { type: string; location: BuildingLocation }): number {
  const buildingFunctions = everyBuildingDefinition.find(definition => definition.name === building.type)?.buildingFunctions ?? [];
  return locationQualityModifier(buildingFunctions, locations[building.location.x]?.[building.location.y]?.properties ?? {});
}

// Forests standing in the same shape draw the same bodies, so they are baked under their shape
// rather than under the name every one of them shares.
// Buildings of a type drawn as the same variant draw the same bodies, so they are baked under their
// variant as well as their type.
function placedBuildingBakeName(building: { type: string; location: BuildingLocation; variantIndex?: number }): string {
  return building.type === FOREST_NAME
    ? `${FOREST_NAME} ${squareVariation(building.location.x, building.location.y)}`
    : `${building.type} ${getBuildingVariantNumber(building.type, building.variantIndex)}`;
}

function showError(message: string) {
  showNotification(message, "red");
}

const NOTIFICATION_DURATION_MILLIS = 5000;
// The frame each notification still counting down has asked for next.
const notificationCountdownFrames = new Map<HTMLElement, number>();

// A notification says its piece over the map for a while and then goes away on its own, so that
// the player is told what happened without being stopped from building. How long it has left is
// shown beside it, as an arc which gets shorter until there is none of it left, when the
// notification goes away. A notification told while others still stand comes below them.
// A notification with more to it than its words is told with a way to show the rest, which is given
// the way to close the notification, for when the player is done with what it told them.
function showNotification(message: string, textColor: string, showDetails?: (dismissNotification: () => void) => void) {
  const notification = createNotification(message, textColor, showDetails);
  document.getElementById("notifications")!.append(notification);
  countDownNotification(notification, performance.now());
}

// A player who wants to read a notification at leisure clicks its arc, which stops it going away on
// its own: the arc turns into an X, and the notification stays until the player clicks that. The rest
// of a notification is shown by the eye in front of the arc, and a player looking at it is reading at
// leisure as well.
function createNotification(
  message: string,
  textColor: string,
  showDetails: ((dismissNotification: () => void) => void) | undefined,
): HTMLElement {
  const notification = document.createElement("div");
  notification.className = "notification";
  notification.style.color = textColor;

  const notificationText = document.createElement("span");
  notificationText.className = "notification-text";
  notificationText.textContent = message;

  const countdown = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  countdown.classList.add("notification-countdown");
  countdown.setAttribute("viewBox", "0 0 24 24");
  countdown.innerHTML = `<circle class="notification-countdown-arc" cx="12" cy="12" r="10" pathLength="1"></circle>`;
  countdown.addEventListener("click", () => keepNotification(notification));

  const closeButton = document.createElement("button");
  closeButton.className = "notification-close-button";
  closeButton.hidden = true;
  closeButton.innerHTML = xMarkIcon;
  closeButton.addEventListener("click", () => closeNotification(notification));

  notification.append(notificationText);
  if (showDetails) {
    const detailsButton = document.createElement("button");
    detailsButton.className = "notification-details-button";
    detailsButton.innerHTML = eyeIcon;
    detailsButton.addEventListener("click", () => {
      keepNotification(notification);
      showDetails(() => closeNotification(notification));
    });
    notification.append(detailsButton);
  }
  notification.append(countdown, closeButton);
  return notification;
}

function countDownNotification(notification: HTMLElement, startMillis: number) {
  const remainingFraction = Math.max(0, 1 - (performance.now() - startMillis) / NOTIFICATION_DURATION_MILLIS);
  if (remainingFraction === 0) {
    closeNotification(notification);
    return;
  }

  // A test looks at the notification while it is still counting down, so there the arc stands
  // whole for as long as the notification is shown, so that it looks the same whenever it is looked at.
  const shownFraction = isTestMode ? 1 : remainingFraction;
  notification.querySelector<SVGElement>(".notification-countdown-arc")!.style.strokeDashoffset = String(1 - shownFraction);
  notificationCountdownFrames.set(
    notification,
    requestAnimationFrame(() => countDownNotification(notification, startMillis)),
  );
}

function keepNotification(notification: HTMLElement) {
  stopNotificationCountdown(notification);
  notification.querySelector<SVGElement>(".notification-countdown")!.style.display = "none";
  notification.querySelector<HTMLElement>(".notification-close-button")!.hidden = false;
}

function closeNotification(notification: HTMLElement) {
  stopNotificationCountdown(notification);
  notification.remove();
}

function stopNotificationCountdown(notification: HTMLElement) {
  const countdownFrame = notificationCountdownFrames.get(notification);
  if (countdownFrame !== undefined) cancelAnimationFrame(countdownFrame);
  notificationCountdownFrames.delete(notification);
}

// The view is set so that the map fills it.
const ZOOM = 1.2;

const HALF = BLOCK_SIZE / 2;
const FLOOR_HEIGHT = BLOCK_SIZE * 0.15;

function gridToWorld(gx: number, gy: number): { wx: number; wz: number } {
  return {
    wx: (gx - SEKTOR_SIZE / 2 + 0.5) * BLOCK_SIZE,
    wz: (gy - SEKTOR_SIZE / 2 + 0.5) * BLOCK_SIZE,
  };
}

// What the top of a location is colored: the sea where the map is under water, otherwise its soil.
// The desert has no soil, and is colored in a sand of the square's own instead.
function floorColorAt(gx: number, gy: number): [number, number, number] {
  if (isSeaLocation(gx, gy)) return SEA_COLOR;
  if (terrainStyle === "desert") return floorColorAlongRange(desertFloorFraction(gx, gy), terrainStyle);
  return floorColor(locations[gx]?.[gy]?.properties[FLOOR_PROPERTY] ?? 0, terrainStyle);
}

function isSeaLocation(gx: number, gy: number): boolean {
  return terrain[gx]?.[gy] === SEA;
}

function isRiverLocation(gx: number, gy: number): boolean {
  return isRiver(terrain[gx]?.[gy]);
}

function isElevationLocation(gx: number, gy: number): boolean {
  return terrain[gx]?.[gy] === ELEVATION;
}

// Every square of rock on the map. Rock is not built and never taken down, so the list is made
// once and stands for as long as the sektor is open.
const elevationLocations: BuildingLocation[] = everyElevationLocation();

function everyElevationLocation(): BuildingLocation[] {
  const locationsOfRock: BuildingLocation[] = [];
  for (let gx = 0; gx < SEKTOR_SIZE; gx++) {
    for (let gy = 0; gy < SEKTOR_SIZE; gy++) {
      if (isElevationLocation(gx, gy)) locationsOfRock.push({ x: gx, y: gy });
    }
  }
  return locationsOfRock;
}

// Every square of the sea, ready to be shimmered over: where it lies on the map, and where the
// middle of it stands in the world. The sea does not move, so the list is made once.
const seaSquares: SeaSquare[] = everySeaSquare();

function everySeaSquare(): SeaSquare[] {
  const squares: SeaSquare[] = [];
  for (let gx = 0; gx < SEKTOR_SIZE; gx++) {
    for (let gy = 0; gy < SEKTOR_SIZE; gy++) {
      if (!isSeaLocation(gx, gy)) continue;
      const { wx, wz } = gridToWorld(gx, gy);
      squares.push({ x: gx, z: gy, centerX: wx, centerZ: wz });
    }
  }
  return squares;
}

// Every square of the river, ready to be shimmered over: where the middle of it stands in the world,
// and the strips of glints the river runs down through it. The river does not move
// either, so the list is made once.
const riverSquares: RiverSquare[] = everyRiverSquare();

function everyRiverSquare(): RiverSquare[] {
  const squares: RiverSquare[] = [];
  for (let gx = 0; gx < SEKTOR_SIZE; gx++) {
    for (let gy = 0; gy < SEKTOR_SIZE; gy++) {
      if (!isRiverLocation(gx, gy)) continue;
      const { wx, wz } = gridToWorld(gx, gy);
      squares.push({
        centerX: wx,
        centerZ: wz,
        glintStrips: riverGlintStrips(riverSides(terrain, gx, gy), riverSideFlowedInFrom(terrain, gx, gy)),
      });
    }
  }
  return squares;
}

function rayAABB(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  minX: number, minY: number, minZ: number,
  maxX: number, maxY: number, maxZ: number,
): number | null {
  let tmin = -Infinity;
  let tmax = Infinity;

  if (Math.abs(dx) < 1e-10) {
    if (ox < minX || ox > maxX) return null;
  } else {
    let t1 = (minX - ox) / dx;
    let t2 = (maxX - ox) / dx;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-10) {
    if (oy < minY || oy > maxY) return null;
  } else {
    let t1 = (minY - oy) / dy;
    let t2 = (maxY - oy) / dy;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-10) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    let t1 = (minZ - oz) / dz;
    let t2 = (maxZ - oz) / dz;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin;
}

// Read the current view matrix from p5's renderer (includes orbit transforms).
// The view matrix is column-major. World-space camera axes are rows of the 3x3 rotation part.
// The eye position is recovered by: eye = -R^T * t (where t is the translation column).
function getCameraBasis(p: p5): {
  eyeX: number; eyeY: number; eyeZ: number;
  rightX: number; rightY: number; rightZ: number;
  upX: number; upY: number; upZ: number;
  fwdX: number; fwdY: number; fwdZ: number;
} {
  const m = (p as any)._renderer.states.uViewMatrix.mat4;

  // Column-major layout: m[col*4 + row]
  // Row 0 of rotation = right axis
  const rX = m[0], rY = m[4], rZ = m[8];
  // Row 1 = up axis
  const uX = m[1], uY = m[5], uZ = m[9];
  // Row 2 = -forward axis (camera looks along -Z in view space)
  const fX = -m[2], fY = -m[6], fZ = -m[10];

  // Translation column
  const tx = m[12], ty = m[13], tz = m[14];

  // Eye = -R^T * t
  const eyeX = -(rX * tx + uX * ty + (-fX) * tz);
  const eyeY = -(rY * tx + uY * ty + (-fY) * tz);
  const eyeZ = -(rZ * tx + uZ * ty + (-fZ) * tz);

  return {
    eyeX, eyeY, eyeZ,
    rightX: rX, rightY: rY, rightZ: rZ,
    upX: uX, upY: uY, upZ: uZ,
    fwdX: fX, fwdY: fY, fwdZ: fZ,
  };
}

function findClickedTile(p: p5, currentZoom: number): { x: number; y: number } | null {
  const { eyeX, eyeY, eyeZ, rightX, rightY, rightZ, upX, upY, upZ, fwdX, fwdY, fwdZ } = getCameraBasis(p);

  const ndcX = (p.mouseX / p.width) * 2 - 1;
  const ndcY = (p.mouseY / p.height) * 2 - 1;

  const hw = p.width * currentZoom / 2;
  const hh = p.height * currentZoom / 2;

  const ox = eyeX + rightX * ndcX * hw + upX * ndcY * hh;
  const oy = eyeY + rightY * ndcX * hw + upY * ndcY * hh;
  const oz = eyeZ + rightZ * ndcX * hw + upZ * ndcY * hh;

  let bestT = Infinity;
  let bestTile: { x: number; y: number } | null = null;

  for (let gx = 0; gx < SEKTOR_SIZE; gx++) {
    for (let gy = 0; gy < SEKTOR_SIZE; gy++) {
      const { wx, wz } = gridToWorld(gx, gy);
      const t = rayAABB(
        ox, oy, oz,
        fwdX, fwdY, fwdZ,
        wx - HALF, -FLOOR_HEIGHT / 2, wz - HALF,
        wx + HALF, FLOOR_HEIGHT / 2, wz + HALF,
      );
      if (t !== null && t < bestT) {
        bestT = t;
        bestTile = { x: gx, y: gy };
      }
    }
  }

  return bestTile;
}

const CAM_DIST = 800;
const CAM_ELEVATION = Math.PI / 6;

const LEFT_MOUSE_BUTTON = 0;
const MIDDLE_MOUSE_BUTTON = 1;

// Two presses of the panning button count as a doubleclick when they come this close together and
// land this near one another. The browser's own doubleclick is no use here, as it is only raised
// for the left button, never for the middle one.
const DOUBLECLICK_MILLIS = 400;
const DOUBLECLICK_PIXELS = 5;

const sektorUi = (p: p5) => {
  let camAngleY = Math.PI / 4;
  let camElevation = CAM_ELEVATION;
  // The spot on the floor in the middle of the screen. It is kept on the floor rather than in screen
  // pixels so that turning the map turns it around whatever the player has dragged into the middle
  // of the screen, not around the middle of the map, which may be off the screen by then.
  let lookedAtWorldX = 0;
  let lookedAtWorldZ = 0;
  let dragMode: "rotate" | "pan" | null = null;
  let isSpacePressed = false;
  let didDrag = false;
  let mouseDownOnCanvas = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let lastPanPressMillis = -Infinity;
  let lastPanPressX = 0;
  let lastPanPressY = 0;
  let zoom = ZOOM;

  // Asking the page how big the canvas is makes the browser lay the whole page out there and then,
  // before it can answer. The wheel fires many times over a single frame, so reading the size on
  // every turn of it laid the page out over and over for one frame of zooming — which is why
  // zooming dragged while turning the map, which reads nothing, never did. The size is read only
  // when it can have changed, and zooming works off what was read.
  let containerWidth = 0;
  let containerHeight = 0;

  function readContainerSize(container: HTMLElement) {
    containerWidth = container.offsetWidth;
    containerHeight = container.offsetHeight;
  }

  function updateOrtho() {
    const hw = containerWidth * zoom / 2;
    const hh = containerHeight * zoom / 2;
    p.ortho(-hw, hw, -hh, hh);
  }

  p.setup = () => {
    const container = document.getElementById("canvas-container")!;
    const canvas = p.createCanvas(container.offsetWidth, container.offsetHeight, p.WEBGL);
    canvas.parent(container);
    readContainerSize(container);
    updateOrtho();

    // The canvas keeps the size it was made at, but the view it carries is cut to the size of the
    // page, so a resized window has to be read afresh rather than left to the next zoom to notice.
    window.addEventListener("resize", () => {
      readContainerSize(container);
      updateOrtho();
    });

    updateCamera(p);

    window.addEventListener("keydown", (event: KeyboardEvent) => {
      if (!isSpaceOnTheMap(event)) return;
      isSpacePressed = true;
      // Left alone, space scrolls the page and takes the map out of view.
      event.preventDefault();
    });
    window.addEventListener("keyup", (event: KeyboardEvent) => {
      if (!isSpaceOnTheMap(event)) return;
      isSpacePressed = false;
    });

    canvas.elt.addEventListener("mousedown", (event: MouseEvent) => {
      const isPanDrag = event.button === MIDDLE_MOUSE_BUTTON
        || (event.button === LEFT_MOUSE_BUTTON && isSpacePressed);
      if (!isPanDrag && event.button !== LEFT_MOUSE_BUTTON) return;
      // The middle button starts the browser's own scrolling, which has to be called off for it
      // to drag the map instead.
      if (isPanDrag) event.preventDefault();
      if (isPanDrag && isSecondPressOfDoubleclick(event)) centreMap();
      dragMode = isPanDrag ? "pan" : "rotate";
      didDrag = false;
      // Only a plain left press is a press on a location: dragging the map around is not building
      // on the location the drag happened to start over.
      mouseDownOnCanvas = dragMode === "rotate";
      lastMouseX = event.clientX;
      lastMouseY = event.clientY;
    });
    window.addEventListener("mouseup", () => { dragMode = null; });
    window.addEventListener("mousemove", (event: MouseEvent) => {
      if (dragMode === null) return;
      const dx = event.clientX - lastMouseX;
      const dy = event.clientY - lastMouseY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) didDrag = true;
      lastMouseX = event.clientX;
      lastMouseY = event.clientY;
      if (dragMode === "pan") {
        panMap(dx, dy);
        keepMapWithinReach();
      } else {
        camAngleY -= dx * 0.005;
        camElevation += dy * 0.005;
        camElevation = Math.max(0.05, Math.min(Math.PI / 2 - 0.05, camElevation));
      }
      updateCamera(p);
    });
    canvas.elt.addEventListener("wheel", (e: WheelEvent) => {
      e.preventDefault();
      zoom *= e.deltaY > 0 ? 1.05 : 0.95;
      zoom = Math.max(0.3, Math.min(3, zoom));
      updateOrtho();
      updateCamera(p);
    }, { passive: false });
  };

  // The map follows the mouse by as many pixels as the mouse moved, whatever angle it is looked at
  // from and however far it is zoomed in, so the camera moves the other way along the floor. A pixel
  // across the screen is a pixel's worth of floor, but a pixel down the screen is more floor the
  // flatter the map is looked at, since the floor runs away from the camera.
  function panMap(mouseMovedX: number, mouseMovedY: number) {
    const right = screenRightAxis();
    const awayAlongFloor = { x: Math.sin(camAngleY), z: Math.cos(camAngleY) };
    const floorAcross = mouseMovedX * zoom;
    const floorAway = mouseMovedY * zoom / Math.sin(camElevation);
    lookedAtWorldX -= right.x * floorAcross + awayAlongFloor.x * floorAway;
    lookedAtWorldZ -= right.z * floorAcross + awayAlongFloor.z * floorAway;
  }

  // The map is never dragged off the screen: however far it is pushed, the middle of the screen
  // stays over it, so the corner square the map is being dragged away from comes to rest there.
  function keepMapWithinReach() {
    const firstCorner = gridToWorld(0, 0);
    const lastCorner = gridToWorld(SEKTOR_SIZE - 1, SEKTOR_SIZE - 1);
    lookedAtWorldX = Math.max(firstCorner.wx, Math.min(lastCorner.wx, lookedAtWorldX));
    lookedAtWorldZ = Math.max(firstCorner.wz, Math.min(lastCorner.wz, lookedAtWorldZ));
  }

  // The map goes back to sitting in the middle of the screen, looked at from the same side and
  // from as near as before: a player who has dragged themselves into a corner is given the whole
  // map back without losing the angle and the zoom they had picked.
  function centreMap() {
    lookedAtWorldX = 0;
    lookedAtWorldZ = 0;
    updateCamera(p);
  }

  // Whether this press of the panning button finishes a doubleclick: the press before it was on
  // the same spot and only a moment ago. Every press is remembered as the one to measure the next
  // against, so a third press doubleclicks with the second.
  function isSecondPressOfDoubleclick(event: MouseEvent): boolean {
    const isDoubleclick = p.millis() - lastPanPressMillis < DOUBLECLICK_MILLIS
      && Math.abs(event.clientX - lastPanPressX) <= DOUBLECLICK_PIXELS
      && Math.abs(event.clientY - lastPanPressY) <= DOUBLECLICK_PIXELS;
    lastPanPressMillis = p.millis();
    lastPanPressX = event.clientX;
    lastPanPressY = event.clientY;
    return isDoubleclick;
  }

  // Space is the map's to take only while the player is on the map itself — while they are typing
  // a name into a field it is theirs to type with.
  function isSpaceOnTheMap(event: KeyboardEvent): boolean {
    if (event.code !== "Space") return false;
    const target = event.target as HTMLElement | null;
    const tagName = target?.tagName;
    return tagName !== "INPUT" && tagName !== "TEXTAREA";
  }

  function updateCamera(p: p5) {
    const camX = lookedAtWorldX + CAM_DIST * Math.sin(camAngleY) * Math.cos(camElevation);
    const camY = -CAM_DIST * Math.sin(camElevation);
    const camZ = lookedAtWorldZ + CAM_DIST * Math.cos(camAngleY) * Math.cos(camElevation);
    p.camera(camX, camY, camZ, lookedAtWorldX, 0, lookedAtWorldZ, 0, 1, 0);
  }

  // The world direction a pixel to the right on the screen goes in. The camera is never rolled, so
  // screen right stays level with the floor.
  function screenRightAxis(): { x: number; y: number; z: number } {
    return { x: Math.cos(camAngleY), y: 0, z: -Math.sin(camAngleY) };
  }

  p.mouseReleased = (event?: MouseEvent) => {
    if (!mouseDownOnCanvas) return;
    mouseDownOnCanvas = false;
    if (didDrag) return;

    const grid = findClickedTile(p, zoom);

    if (!grid) {
      hideBuildingPanel();
      selectedBuildingLocation = null;
      deselectBuilding();
      return;
    }

    const selected = getSelectedBuilding();

    if (!selected) {
      // No building tool selected — check if there's a placed building to inspect
      const placed = placedBuildings.find(b => b.location.x === grid.x && b.location.y === grid.y);
      if (placed) {
        hideMandatePanel();
        openBuildingPanel(placed);
      } else {
        openTerrainPanel({ x: grid.x, y: grid.y });
      }
      return;
    }

    // The buildings of a sektor belonging to somebody else are there to be looked at, so a
    // player without the sektor is told why the one they picked does not go up.
    if (isViewMode) {
      showError("noOwnership");
      return;
    }

    if (selected === DESTRUCTION_TOOL) {
      destroyBuilding({ x: grid.x, y: grid.y });
      return;
    }

    const result = sektor.createBuilding({ type: selected, location: { x: grid.x, y: grid.y }, variantIndex: randomVariantIndex() });

    for (const building of result.addedBuildings) {
      const code = placedBuildingCode(building.type, building.location, building.variantIndex);
      if (code) {
        placedBuildings.push({
          type: building.type,
          location: building.location,
          variantIndex: building.variantIndex,
          code,
          construction: startConstruction(building.type, building.variantIndex, p.millis()),
          animationStartDelayMillis: randomAnimationStartDelayMillis(building.type),
        });
        floorGeometryNeedsRebaking = true;
      }
    }

    if (result.error === undefined) {
      updateSektorState();
      saveState();
      // After putting a building up a player more often looks at what they built than builds another
      // of the same, so the tool is put down while the new building stays selected on the map. A
      // player who does want a row of the same building holds SHIFT to keep the tool in hand.
      if (!event?.shiftKey) deselectBuilding();
      const newBuilding = placedBuildings.find(building => building.location.x === grid.x && building.location.y === grid.y);
      if (newBuilding) openBuildingPanel(newBuilding);
    }

    if (result.error !== undefined) {
      showError(result.error);
    }
  };

  p.draw = () => {
    p.background(30);

    p.ambientLight(60);
    p.pointLight(255, 255, 255, 2 * BLOCK_SIZE, -3 * BLOCK_SIZE, -2 * BLOCK_SIZE);

    // Stroke has to be set before baking, so that the floor edges end up in the geometry.
    p.stroke(150, 150, 150, 80);
    if (floorGeometryNeedsRebaking) {
      rebakeFloorGeometry(p);
    }
    const bakedOpaqueFloors = opaqueFloorGeometry;
    const bakedWaterSurfaces = waterSurfaceGeometry;
    if (bakedOpaqueFloors) {
      p.model(bakedOpaqueFloors);
    }

    p.noStroke();
    // Rock stands on the map the way a building does, on a floor drawn like any other ground, so
    // it is drawn the way a building is — baked once per kind and stamped wherever it stands.
    for (const location of elevationLocations) {
      p.push();
      const { wx, wz } = gridToWorld(location.x, location.y);
      p.translate(wx, 0, wz);
      drawBakedBodies(p, bakedElevationBodies(p, location), p.millis());
      p.pop();
    }

    for (const building of placedBuildings) {
      p.push();
      const { wx, wz } = gridToWorld(building.location.x, building.location.y);
      p.translate(wx, 0, wz);
      drawPlacedBuilding(p, building);
      p.pop();
    }

    // The surface of the water is half seen through and writes no depth, so it is drawn after
    // everything standing in it: what reaches under the water is then seen through the surface,
    // while what stands above it hides the surface as it should.
    p.stroke(150, 150, 150, 80);
    if (bakedWaterSurfaces) {
      withoutDepthWrites(p, () => p.model(bakedWaterSurfaces));
    }

    // The glints swell and fade by the clock, so a test run would catch the water at a different
    // moment every time and no two screenshots of the same map would come out alike. A test is
    // shown the water standing still instead.
    if (!isTestMode) {
      drawSeaGlints(p, seaSquares, p.millis());
      drawRiverGlints(p, riverSquares, p.millis());
    }

    const overlayProperty = getOverlayProperty();
    if (overlayProperty) {
      drawPropertyOverlay(p, overlayProperty);
    }

    if (selectedBuildingLocation) {
      drawLocationHighlight(p, selectedBuildingLocation, [255, 255, 0]);
    }

    // A resource pointed at in the building panel leaves the selected building with its own marking,
    // and without an amount, as the panel already tells what it takes in and gives out.
    const resourceAmountLabels: ResourceAmountLabel[] = [];
    if (hoveredResource) {
      const resourceIcon = getResourceIcon(hoveredResource.resourceName) ?? "";
      for (const buildingResourceAmounts of hoveredResourceAmounts) {
        const location = buildingResourceAmounts.location;
        if (hoveredResource.fromBuildingPanel && isSelectedBuildingLocation(location)) continue;
        const resourceMarking = resourceMarkingOf(buildingResourceAmounts, resourceIcon);
        if (!resourceMarking) continue;
        drawLocationHighlight(p, location, resourceMarking.kind === "consumer" ? IMPORT_HIGHLIGHT_COLOR : EXPORT_HIGHLIGHT_COLOR);
        if (resourceMarking.label !== null) resourceAmountLabels.push({ location, text: resourceMarking.label });
      }
    }

    const shownClickedWarningSignLocations = performance.now() < clickedWarningSignsShownUntil ? clickedWarningSignLocations : [];
    updateWarningSigns(p, uniqueLocations([...pointedAtWarningSignLocations, ...shownClickedWarningSignLocations]), zoom);
    updateResourceAmountLabels(p, resourceAmountLabels, zoom);

    document.getElementById("canvas-container")!.dataset.rendered = "true";
  };
};

function isSelectedBuildingLocation(location: BuildingLocation): boolean {
  return selectedBuildingLocation !== null
    && location.x === selectedBuildingLocation.x
    && location.y === selectedBuildingLocation.y;
}

// A forest is not among the buildings of the toolbar, and is drawn in the shape its square is
// counted down to; every other building is drawn the same wherever it stands.
function placedBuildingCode(type: string, location: BuildingLocation, variantIndex: number | undefined): string | null {
  return type === FOREST_NAME
    ? forestRenderingCode(squareVariation(location.x, location.y), terrainStyle)
    : getBuildingCode(type, variantIndex);
}

new p5(sektorUi);
showSektorName();
showSektorOwner();
showToolbarToOwner();
showMessagesToOwner();
initPropertyToggler();
onBuildingSelected(buildingName => {
  selectBuildingProperty(buildingName);
  // A building picked from the toolbar is something else to look at than the mandates.
  if (buildingName) hideMandatePanel();
});
// Whatever the player does with a message takes them away from the mandates, so they are put away.
document.getElementById("messages")!.addEventListener("click", event => {
  if ((event.target as HTMLElement).closest("button, .message-link, .mandate-criterion")) hideMandatePanel();
});
onResourceHover(pointAtResource);
onWarningSignsShown(showWarningSigns);
if (!isTestMode) {
  loadSavedState();
}
// A player is told what is worth knowing about the sektor from the moment the map is open, before
// they have built anything at all.
const openedSektorState = sektor.getSektorState();
updateMessages(
  openedSektorState.habitatShortages,
  openedSektorState.buildingShortages,
  sektor.findBuildingsWithOutputDecreasedByPollution().length > 0,
  openedSektorState.disabledBuildings.length,
  openedSektorState.wastedExportAmount,
);
showPlayerMandates();
// However the mandates change — a sektor changed, a mandate or a sektor claimed or given up — what is
// told of them on the map is told anew.
onMandatesSaved(showPlayerMandates);
if (isTestMode) {
  (window as any).updateSektorStatePanel = updateSektorStatePanel;
  (window as any).showBuildingPanel = showBuildingPanel;
}
