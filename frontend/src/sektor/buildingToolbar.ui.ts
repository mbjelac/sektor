import p5 from "p5";
import { isUnlockedFor, mandatesStillNeeded } from "./buildings/mandatesNeeded";
import { buildingDefinitions } from "./buildings/buildings";
import { createColumnHeaders, createConstructionDisplay, createFunctionDisplay } from "./buildingFunctionDisplay.ui";
import { parseCommands } from "../../../shared/parseCommands";
import { applyCommands, withoutDepthWrites } from "../../../shared/applyCommands";
import { drawFloor, drawFloorWireframe } from "../../../shared/drawFloor";
import { BLOCK_SIZE } from "../../../shared/constants";
import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";
import { buildingTags } from "./buildings/buildingTags";
import { isShownByBuildingTag } from "./buildings/buildingTagFilter";
import { buildingVariantNumber } from "./buildings/buildingVariant";
import { drawSeaBed, drawSeaSurface } from "./sea.ui";
import * as icons from "../icons";

const TOOLBAR_FUNCTION_PANEL_MARGIN = 8;
const THUMBNAIL_WIDTH = 100;
const THUMBNAIL_HEIGHT = 70;

// The destruction tool sits among the buildings in the toolbar and is selected like one,
// but clicking the map with it destroys the building there instead of constructing.
export const DESTRUCTION_TOOL = "Destroy";

let selectedBuilding: string | null = null;
// The buildings the player has not completed enough mandates for, which can be picked to be looked
// at but not put up.
let unavailableBuildingNames = new Set<string>();
// How many mandates the player building on the sektor has completed, which says how many more each
// unavailable building needs.
let toolbarCompletedMandateCount = 0;
// The code of a building's variants is needed to draw it on the map, also when the map is shown
// without the toolbar, so it is looked up straight from the definitions.
const buildingCodesMap = new Map(buildingDefinitions.map(building => [building.name, building.renderingCodes]));
let selectedBuildingTag: string = buildingTags[0];
let selectionCallback: ((buildingName: string | null) => void) | null = null;

export function getSelectedBuilding(): string | null {
  return selectedBuilding;
}

export function isSelectedBuildingUnavailable(): boolean {
  return selectedBuilding !== null && unavailableBuildingNames.has(selectedBuilding);
}

export function onBuildingSelected(callback: (buildingName: string | null) => void) {
  selectionCallback = callback;
}

export function getBuildingCode(name: string, variantIndex: number | undefined): string | null {
  const renderingCodes = buildingCodesMap.get(name) ?? [];
  return renderingCodes[getBuildingVariantNumber(name, variantIndex)] ?? null;
}

export function getBuildingVariantNumber(name: string, variantIndex: number | undefined): number {
  return buildingVariantNumber(variantIndex, buildingCodesMap.get(name)?.length ?? 0);
}

export function deselectBuilding(): void {
  selectedBuilding = null;
  document.querySelectorAll(".building-item").forEach((buildingItem) => buildingItem.classList.remove("selected"));
  hideToolbarFunctionPanel();
  selectionCallback?.(null);
}

let toolbarFunctionPanel: HTMLElement | null = null;

// A building which has not been built yet stands on no location, so an output of its named
// after a location property is shown by that property's name alone, without an amount. How many
// times over its functions can be done between them is shown under its name, and what goes into
// building it below its functions.
function showToolbarFunctionPanel(building: BuildingDefinition) {
  hideToolbarFunctionPanel();

  toolbarFunctionPanel = document.createElement("div");
  toolbarFunctionPanel.id = "toolbar-function-panel";

  const buildingTitle = document.createElement("div");
  buildingTitle.className = "fp-title";
  buildingTitle.textContent = building.name;
  toolbarFunctionPanel.appendChild(buildingTitle);

  // A building the player cannot put up yet is still looked at in full, with a word under its name of
  // how far they are from it.
  if (unavailableBuildingNames.has(building.name)) {
    toolbarFunctionPanel.appendChild(createUnavailableMessage(mandatesStillNeeded(building, toolbarCompletedMandateCount)));
  }

  if (building.properties.poolSize) {
    toolbarFunctionPanel.appendChild(createPoolSizeRow(building.properties.poolSize));
  }

  toolbarFunctionPanel.appendChild(createColumnHeaders());

  // Only the functions scroll, so the building's name and the column headers stay in sight above
  // them however far down the player has scrolled.
  const functionsContent = document.createElement("div");
  functionsContent.className = "fp-content";
  for (const buildingFunction of building.buildingFunctions) {
    functionsContent.appendChild(createFunctionDisplay({ buildingFunction: buildingFunction }));
  }
  if (building.buildingSize !== undefined) {
    functionsContent.appendChild(createConstructionDisplay(building.buildingSize));
  }
  toolbarFunctionPanel.appendChild(functionsContent);

  document.body.appendChild(toolbarFunctionPanel);

  // The panel is always shown beside the top of the construction panel, so it stays in the
  // same place whichever building is selected and however many functions that building has.
  const constructionPanel = document.getElementById("construction-panel")!;
  const constructionPanelRect = constructionPanel.getBoundingClientRect();
  toolbarFunctionPanel.style.left = `${constructionPanelRect.right + TOOLBAR_FUNCTION_PANEL_MARGIN}px`;
  toolbarFunctionPanel.style.top = `${constructionPanelRect.top}px`;
}

function createUnavailableMessage(mandatesStillNeededCount: number): HTMLElement {
  const unavailableMessage = document.createElement("div");
  unavailableMessage.id = "toolbar-unavailable-message";
  const count = document.createElement("b");
  count.textContent = String(mandatesStillNeededCount);
  unavailableMessage.append("Unavailable. ", count, " more mandates needed.");
  return unavailableMessage;
}

function createPoolSizeRow(poolSize: number): HTMLElement {
  const poolSizeRow = document.createElement("div");
  poolSizeRow.className = "fp-pool-size";

  const poolSizeLabel = document.createElement("span");
  poolSizeLabel.className = "fp-pool-size-label";
  poolSizeLabel.textContent = "MultiBlock: ";
  poolSizeRow.appendChild(poolSizeLabel);

  const poolSizeValue = document.createElement("span");
  poolSizeValue.className = "fp-pool-size-value";
  poolSizeValue.textContent = String(poolSize);
  poolSizeRow.appendChild(poolSizeValue);

  return poolSizeRow;
}

function hideToolbarFunctionPanel() {
  if (toolbarFunctionPanel) {
    toolbarFunctionPanel.remove();
    toolbarFunctionPanel = null;
  }
}

// The buildings are shown whether or not the player may build them, so that everybody looking at a
// sektor sees what can stand in it. A building the player has not completed enough mandates for is
// shown as unavailable.
export function initToolbar(completedMandateCount: number, isViewMode = false) {
  const toolbar = document.getElementById("toolbar")!;
  // Claiming a sektor while looking at it builds the toolbar a second time, now with the
  // buildings selectable, so whatever it held before is taken out of it first.
  toolbar.innerHTML = "";
  selectedBuilding = null;
  toolbarCompletedMandateCount = completedMandateCount;
  unavailableBuildingNames = findUnavailableBuildingNames(completedMandateCount);
  hideToolbarFunctionPanel();
  showConstructionTitleIcon();
  showBuildingTagFilter();
  const thumbnails: Thumbnail[] = [];

  for (const building of buildingDefinitions) {
    const item = document.createElement("div");
    item.className = "building-item";
    if (building.name === DESTRUCTION_TOOL) {
      item.classList.add("destruction-tool");
    }
    item.classList.toggle("building-unavailable", unavailableBuildingNames.has(building.name));
    item.dataset.buildingName = building.name;

    const canvasContainer = document.createElement("div");
    canvasContainer.className = "building-image";
    canvasContainer.style.height = "70px";
    item.appendChild(canvasContainer);
    showBuildingLock(building, canvasContainer);

    const label = document.createElement("div");
    label.className = "building-name";
    label.textContent = building.name;
    item.appendChild(label);

    // A sektor being looked at rather than played has nothing in it to take down, so the
    // destruction tool is shown among the buildings but does not answer to being clicked.
    if (isViewMode && building.name === DESTRUCTION_TOOL) {
      item.classList.add("not-selectable");
    } else {
      item.addEventListener("click", () => {
        if (selectedBuilding === building.name) {
          selectedBuilding = null;
          item.classList.remove("selected");
          hideToolbarFunctionPanel();
        } else {
          toolbar.querySelectorAll(".building-item").forEach((el) => el.classList.remove("selected"));
          selectedBuilding = building.name;
          item.classList.add("selected");
          hideToolbarFunctionPanel();
          if (building.buildingFunctions.length > 0) {
            showToolbarFunctionPanel(building);
          }
        }
        selectionCallback?.(selectedBuilding);
      });
    }

    toolbar.appendChild(item);

    thumbnails.push({building, canvasContainer});
  }

  showBuildingsHavingSelectedTag();
  showBuildingThumbnails(thumbnails);
}

// Completing or no longer completing mandates while building on the map makes buildings available or
// unavailable, which the toolbar shows at once, keeping whatever the player has picked. Returns the
// buildings which have just become available.
export function updateToolbarAvailability(completedMandateCount: number): BuildingDefinition[] {
  const previouslyUnavailableBuildingNames = unavailableBuildingNames;
  toolbarCompletedMandateCount = completedMandateCount;
  unavailableBuildingNames = findUnavailableBuildingNames(completedMandateCount);

  for (const building of buildingDefinitions) {
    const item = document.querySelector<HTMLElement>(`.building-item[data-building-name="${building.name}"]`);
    if (!item) continue;
    item.classList.toggle("building-unavailable", unavailableBuildingNames.has(building.name));
    const canvasContainer = item.querySelector<HTMLElement>(".building-image")!;
    canvasContainer.querySelector(".building-lock")?.remove();
    showBuildingLock(building, canvasContainer);
  }

  // The panel of the building picked tells whether it is unavailable, so it is told anew.
  const selectedBuildingDefinition = buildingDefinitions.find(building => building.name === selectedBuilding);
  if (toolbarFunctionPanel && selectedBuildingDefinition) showToolbarFunctionPanel(selectedBuildingDefinition);

  return buildingDefinitions.filter(building =>
    previouslyUnavailableBuildingNames.has(building.name) && !unavailableBuildingNames.has(building.name));
}

// The picture a building is shown by in the toolbar, once it has been drawn.
export function getBuildingThumbnailSource(buildingName: string): string | null {
  return document.querySelector<HTMLImageElement>(`.building-item[data-building-name="${buildingName}"] img.building-thumbnail`)?.src ?? null;
}

function findUnavailableBuildingNames(completedMandateCount: number): Set<string> {
  return new Set(buildingDefinitions
    .filter(building => !isAvailable(building, completedMandateCount))
    .map(building => building.name));
}

function showBuildingLock(building: BuildingDefinition, canvasContainer: HTMLElement) {
  if (!unavailableBuildingNames.has(building.name)) return;
  canvasContainer.appendChild(createBuildingLock(mandatesStillNeeded(building, toolbarCompletedMandateCount)));
}

// A building the player has not completed enough mandates for carries a padlock in the corner of its
// picture, followed by how many more mandates it needs.
function createBuildingLock(mandatesStillNeededCount: number): HTMLElement {
  const lock = document.createElement("span");
  lock.className = "building-lock";
  lock.innerHTML = icons.lockClosedSolidIcon;
  const count = document.createElement("span");
  count.className = "building-lock-count";
  count.textContent = String(mandatesStillNeededCount);
  lock.append(count);
  return lock;
}

// The crane in front of the panel's title is the one marking, on the map, the buildings which need a
// resource pointed at for having been built.
function showConstructionTitleIcon() {
  document.getElementById("construction-title-icon")!.innerHTML = icons.constructionCrane;
}

function showBuildingTagFilter() {
  const buildingTagFilter = document.getElementById("building-tag-filter")!;
  buildingTagFilter.innerHTML = "";
  // The player is never shown every building at once, so the toolbar opens on the first tag.
  selectedBuildingTag = buildingTags[0];

  for (const buildingTag of buildingTags) {
    const tagButton = document.createElement("button");
    tagButton.className = "building-tag";
    tagButton.dataset.buildingTag = buildingTag;
    tagButton.dataset.title = capitalized(buildingTag);
    tagButton.innerHTML = buildingTagIcon(buildingTag);
    if (buildingTag === selectedBuildingTag) {
      tagButton.classList.add("selected");
    }
    tagButton.addEventListener("click", () => selectBuildingTag(buildingTag));
    buildingTagFilter.appendChild(tagButton);
  }

  showSelectedBuildingTagName();
}

// The player looks for one kind of building at a time, so picking a tag lets go of the one picked
// before. A tag is picked by clicking it, or by following a message which points the player at it.
export function selectBuildingTag(buildingTag: string) {
  document.querySelectorAll(".building-tag").forEach(tagButton =>
    tagButton.classList.toggle("selected", (tagButton as HTMLElement).dataset.buildingTag === buildingTag),
  );
  selectedBuildingTag = buildingTag;
  showSelectedBuildingTagName();
  showBuildingsHavingSelectedTag();
}

function showSelectedBuildingTagName() {
  document.getElementById("building-tag-name")!.textContent = capitalized(selectedBuildingTag);
}

function showBuildingsHavingSelectedTag() {
  document.querySelectorAll<HTMLElement>(".building-item").forEach(buildingItem => {
    const building = buildingDefinitions.find(buildingDefinition => buildingDefinition.name === buildingItem.dataset.buildingName)!;
    // The destruction tool is no building and has no tags, but the player needs it whatever
    // buildings they are looking for.
    buildingItem.hidden = building.name !== DESTRUCTION_TOOL && !isShownByBuildingTag(building, selectedBuildingTag);
  });
}

// The icon of a tag is named after the tag, so that a tag written into building-tags.md needs
// nothing more than an icon of the same name. The icons are drawn in black, which is replaced by
// the color of the button they sit in, so they can be colored like the rest of the toolbar.
export function buildingTagIcon(buildingTag: string): string {
  const iconName = `buildingTag${capitalized(buildingTag)}`;
  const iconMarkup = (icons as Record<string, string>)[iconName];
  return iconMarkup.replaceAll("#000000", "currentColor");
}

export function capitalized(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

// Every building the player has unlocked is theirs to place in any sektor. The destruction tool is
// no building and needs no mandates, so it is always available — without it the player could not
// take back a building they misplaced.
function isAvailable(building: BuildingDefinition, completedMandateCount: number): boolean {
  return building.name === DESTRUCTION_TOOL || isUnlockedFor(building, completedMandateCount);
}

interface Thumbnail {
  building: BuildingDefinition;
  canvasContainer: HTMLElement;
}

// A browser lends out only so many WebGL canvases at once, and one canvas per building in the
// toolbar took so many of them that the map lost its own canvas and went blank. Every thumbnail is
// therefore drawn on one single canvas, one building after another, and each drawing is kept as a
// picture, which never has to change once it is taken. The canvas is handed back once the last
// building has been drawn on it.
function showBuildingThumbnails(thumbnails: Thumbnail[]) {
  if (thumbnails.length === 0) return;

  new p5((sketch: p5) => {
    let thumbnailCanvas: HTMLCanvasElement;

    sketch.setup = () => {
      const canvas = sketch.createCanvas(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT, sketch.WEBGL);
      canvas.parent(offscreenCanvasContainer());
      thumbnailCanvas = canvas.elt as HTMLCanvasElement;
      const viewWidth = THUMBNAIL_WIDTH / 0.7;
      const viewHeight = viewWidth * THUMBNAIL_HEIGHT / THUMBNAIL_WIDTH;
      sketch.ortho(-viewWidth / 2, viewWidth / 2, -viewHeight / 2, viewHeight / 2);

      const cameraDistance = 800;
      const cameraAngleY = Math.PI / 4;
      const cameraAngleX = Math.PI / 6;
      const cameraX = cameraDistance * Math.sin(cameraAngleY) * Math.cos(cameraAngleX);
      const cameraY = -cameraDistance * Math.sin(cameraAngleX);
      const cameraZ = cameraDistance * Math.cos(cameraAngleY) * Math.cos(cameraAngleX);
      sketch.camera(cameraX, cameraY, cameraZ, 0, 0, 0, 0, 1, 0);
      sketch.noLoop();
    };

    sketch.draw = () => {
      for (const thumbnail of thumbnails) {
        // Every building is drawn on the canvas the one before it was drawn on, so each of them
        // starts from the state the canvas was set up in, and its picture is taken before the
        // next building paints over it.
        sketch.push();
        drawBuildingThumbnail(sketch, thumbnail.building);
        sketch.pop();
        keepThumbnailAsImage(thumbnailCanvas, thumbnail.canvasContainer);
      }

      // Giving up the canvas waits until the frame it was drawn in is over, so that p5 is done
      // with the sketch before the sketch is taken away from it.
      setTimeout(() => {
        releaseWebGlContext(thumbnailCanvas);
        sketch.remove();
      }, 0);
    };
  });
}

// The one canvas the thumbnails are drawn on shows none of them in the end, so it is kept out of
// sight while it is being drawn on.
function offscreenCanvasContainer(): HTMLElement {
  const container = document.createElement("div");
  container.style.position = "absolute";
  container.style.left = "-9999px";
  document.body.appendChild(container);
  return container;
}

function drawBuildingThumbnail(sketch: p5, building: BuildingDefinition) {
  sketch.background(42);
  sketch.ambientLight(60);
  sketch.pointLight(255, 255, 255, 2 * BLOCK_SIZE, -3 * BLOCK_SIZE, -2 * BLOCK_SIZE);
  sketch.noStroke();

  sketch.translate(0, BLOCK_SIZE * 0.15, 0);
  if (building.properties.showFloor === false) {
    drawFloorWireframe(sketch, BLOCK_SIZE);
  } else if (building.properties.marine) {
    drawSeaBed(sketch);
  } else {
    drawFloor(sketch, BLOCK_SIZE, [162, 220, 134]);
  }
  const commands = parseCommands(building.renderingCodes[0]);
  applyCommands(sketch, commands);
  if (building.properties.showFloor !== false && building.properties.marine) {
    drawStillSeaSurface(sketch);
  }
}

// A marine building is shown standing on the sea, so the player can tell it goes nowhere else. The
// water is drawn as it is on the map: its surface is laid over the bed and the building writing no
// depth, so what reaches under the water is seen through it, but without the glints: a thumbnail is
// a still picture, and the waves would only be caught at one moment.
function drawStillSeaSurface(sketch: p5) {
  withoutDepthWrites(sketch, () => drawSeaSurface(sketch));
}

function keepThumbnailAsImage(thumbnailCanvas: HTMLCanvasElement, canvasContainer: HTMLElement) {
  const thumbnailImage = document.createElement("img");
  thumbnailImage.className = "building-thumbnail";
  thumbnailImage.width = THUMBNAIL_WIDTH;
  thumbnailImage.height = THUMBNAIL_HEIGHT;
  thumbnailImage.src = thumbnailCanvas.toDataURL();
  canvasContainer.appendChild(thumbnailImage);
}

// Taking the canvas out of the page leaves the browser to free its WebGL context whenever it gets
// around to it, which is too late for the canvases waiting for one, so the context is given up
// explicitly.
function releaseWebGlContext(thumbnailCanvas: HTMLCanvasElement) {
  const webGlContext = thumbnailCanvas.getContext("webgl2") ?? thumbnailCanvas.getContext("webgl");
  if (!webGlContext) return;
  webGlContext.getExtension("WEBGL_lose_context")?.loseContext();
}
