import { buildingsUnlockedOnLevel, isUnlockedFor } from "./buildings/levelNeeded";
import { buildingDefinitions } from "./buildings/buildings";
import { createColumnHeaders, createConstructionDisplay, createFunctionDisplay } from "./buildingFunctionDisplay.ui";
import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";
import { buildingTags } from "./buildings/buildingTags";
import { isShownByBuildingTag } from "./buildings/buildingTagFilter";
import { buildingVariantNumber } from "./buildings/buildingVariant";
import * as icons from "../icons";
import { BuildingThumbnail, drawBuildingThumbnails } from "./buildingThumbnails.ui";

const TOOLBAR_FUNCTION_PANEL_MARGIN = 8;

// The destruction tool sits among the buildings in the toolbar and is selected like one,
// but clicking the map with it destroys the building there instead of constructing.
export const DESTRUCTION_TOOL = "Destroy";

let selectedBuilding: string | null = null;
// The buildings the level the player is on does not unlock, which the toolbar does not show.
let unavailableBuildingNames = new Set<string>();
// The code of a building's variants is needed to draw it on the map, also when the map is shown
// without the toolbar, so it is looked up straight from the definitions.
const buildingCodesMap = new Map(buildingDefinitions.map(building => [building.name, building.renderingCodes]));
let selectedBuildingTag: string = buildingTags[0];
let selectionCallback: ((buildingName: string | null) => void) | null = null;

export function getSelectedBuilding(): string | null {
  return selectedBuilding;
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

// The player is shown only the buildings the level they are on unlocks. The others are in the toolbar
// but hidden, to be shown as soon as the player reaches the level they need.
export function initToolbar(playerLevel: number, isViewMode = false) {
  const toolbar = document.getElementById("toolbar")!;
  // Claiming a sektor while looking at it builds the toolbar a second time, now with the
  // buildings selectable, so whatever it held before is taken out of it first.
  toolbar.innerHTML = "";
  selectedBuilding = null;
  unavailableBuildingNames = findUnavailableBuildingNames(playerLevel);
  hideToolbarFunctionPanel();
  showConstructionTitleIcon();
  showBuildingTagFilter();
  const thumbnails: BuildingThumbnail[] = [];

  for (const building of buildingDefinitions) {
    const item = document.createElement("div");
    item.className = "building-item";
    if (building.name === DESTRUCTION_TOOL) {
      item.classList.add("destruction-tool");
    }
    item.dataset.buildingName = building.name;

    const canvasContainer = document.createElement("div");
    canvasContainer.className = "building-image";
    canvasContainer.style.height = "70px";
    item.appendChild(canvasContainer);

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
  drawBuildingThumbnails(thumbnails);
}

// Reaching a level while building on the map shows the buildings it unlocks in the toolbar at once,
// keeping whatever the player has picked, unless what they picked is hidden, which they can no longer
// hold.
export function updateToolbarAvailability(playerLevel: number) {
  unavailableBuildingNames = findUnavailableBuildingNames(playerLevel);

  showBuildingsHavingSelectedTag();
  if (selectedBuilding !== null && unavailableBuildingNames.has(selectedBuilding)) deselectBuilding();
}

// The buildings of the toolbar a level unlocks. The destruction tool is no building, and is not told
// of as unlocked.
export function getBuildingsUnlockedOnLevel(level: number): BuildingDefinition[] {
  return buildingsUnlockedOnLevel(buildingDefinitions, level).filter(building => building.name !== DESTRUCTION_TOOL);
}

function findUnavailableBuildingNames(playerLevel: number): Set<string> {
  return new Set(buildingDefinitions
    .filter(building => !isAvailable(building, playerLevel))
    .map(building => building.name));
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
    // buildings they are looking for. A building the player may not put up yet is not shown at all.
    buildingItem.hidden = unavailableBuildingNames.has(building.name)
      || (building.name !== DESTRUCTION_TOOL && !isShownByBuildingTag(building, selectedBuildingTag));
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
// no building and needs no level, so it is always available — without it the player could not take
// back a building they misplaced.
function isAvailable(building: BuildingDefinition, playerLevel: number): boolean {
  return building.name === DESTRUCTION_TOOL || isUnlockedFor(building, playerLevel);
}
