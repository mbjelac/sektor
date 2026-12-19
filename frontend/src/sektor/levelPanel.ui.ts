import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";
import { buildingTagIcon, capitalized, getBuildingsUnlockedOnLevel } from "./buildingToolbar.ui";
import { BuildingThumbnail, drawBuildingThumbnails } from "./buildingThumbnails.ui";
import { getResourceIcon } from "../resources";
import { biomesUnlockedBetweenLevels } from "../biomes";
import { BiomeDefinition } from "../biomeDefinition";
import { arrowLeftIcon, arrowRightIcon } from "../icons";

// A player reaching a level on the map is shown the level, and what it unlocked: every building it
// unlocked, as it stands in the toolbar, by name, by what it is about and by what it makes, and after
// them every biome type it unlocked. The list scrolls between the title and the button, which stay
// where they are. A level reached while the one before is still shown takes its place.
export function showLevelPanel(playerLevel: number) {
  document.getElementById("level-panel-overlay")?.remove();

  const overlay = document.createElement("div");
  overlay.id = "level-panel-overlay";
  overlay.className = "dialog-overlay";

  const dialog = document.createElement("div");
  dialog.id = "level-panel";
  dialog.className = "dialog";
  overlay.appendChild(dialog);

  const header = document.createElement("div");
  header.className = "level-panel-header";
  dialog.appendChild(header);

  const list = document.createElement("div");
  list.className = "level-panel-list";
  dialog.appendChild(list);

  dialog.appendChild(createCloseButtons(overlay));

  showLevel(playerLevel, playerLevel, header, list);

  document.body.appendChild(overlay);
}

// Every level the player has reached may be looked at again, by the arrows either side of its title:
// the left one to the level below, as far down as the first level, and the right one to the level
// above, as far up as the level the player is on. The pictures of the buildings a level unlocked are
// drawn for it once it is shown, and the list tells when they are all there.
function showLevel(level: number, playerLevel: number, header: HTMLElement, list: HTMLElement) {
  header.replaceChildren();
  if (level > 1) {
    header.appendChild(createLevelArrow("level-panel-previous-level-button", arrowLeftIcon,
      () => showLevel(level - 1, playerLevel, header, list)));
  }

  const title = document.createElement("div");
  title.className = "dialog-title";
  title.textContent = `Level ${level}`;
  header.appendChild(title);

  if (level < playerLevel) {
    header.appendChild(createLevelArrow("level-panel-next-level-button", arrowRightIcon,
      () => showLevel(level + 1, playerLevel, header, list)));
  }

  const thumbnails: BuildingThumbnail[] = [];
  list.replaceChildren(
    ...getBuildingsUnlockedOnLevel(level).map(building => createUnlockedBuildingItem(building, thumbnails)),
    ...biomesUnlockedBetweenLevels(level - 1, level).map(createUnlockedBiomeItem),
  );
  list.dataset.level = `${level}`;
  delete list.dataset.thumbnailsDrawn;
  drawBuildingThumbnails(thumbnails, () => {
    if (list.dataset.level === `${level}`) list.dataset.thumbnailsDrawn = "true";
  });
}

function createLevelArrow(id: string, icon: string, onClick: () => void): HTMLElement {
  const arrow = document.createElement("button");
  arrow.id = id;
  arrow.className = "level-panel-level-arrow";
  arrow.innerHTML = icon;
  arrow.addEventListener("click", onClick);
  return arrow;
}

function createUnlockedBuildingItem(building: BuildingDefinition, thumbnails: BuildingThumbnail[]): HTMLElement {
  const item = document.createElement("div");
  item.className = "level-panel-item";
  item.dataset.buildingName = building.name;

  const image = document.createElement("div");
  image.className = "level-panel-image";
  item.appendChild(image);
  thumbnails.push({ building, canvasContainer: image });

  const text = document.createElement("div");
  text.className = "level-panel-text";
  text.appendChild(createFunctionType("Building"));

  const heading = document.createElement("div");
  heading.className = "level-panel-heading";

  const name = document.createElement("span");
  name.className = "level-panel-name";
  name.textContent = building.name;
  heading.appendChild(name);

  heading.appendChild(createTagList(building));

  text.appendChild(heading);

  const outputLabel = document.createElement("div");
  outputLabel.className = "level-panel-outputs-label";
  outputLabel.textContent = "Produces:";
  text.appendChild(outputLabel);

  text.appendChild(createOutputList(building));

  item.appendChild(text);
  return item;
}

// A biome type is told by its picture and its name, and beneath its name, by what it is like.
function createUnlockedBiomeItem(biomeDefinition: BiomeDefinition): HTMLElement {
  const item = document.createElement("div");
  item.className = "level-panel-item";
  item.dataset.biomeName = biomeDefinition.name;

  const image = document.createElement("div");
  image.className = "level-panel-image level-panel-biome-icon";
  image.textContent = biomeDefinition.icon;
  item.appendChild(image);

  const text = document.createElement("div");
  text.className = "level-panel-text";
  text.appendChild(createFunctionType("Biome"));

  const name = document.createElement("span");
  name.className = "level-panel-name";
  name.textContent = biomeDefinition.name;
  text.appendChild(name);

  const description = document.createElement("div");
  description.className = "level-panel-biome-description";
  description.textContent = biomeDefinition.description;
  text.appendChild(description);

  item.appendChild(text);
  return item;
}

// What kind of thing was unlocked stands above its name.
function createFunctionType(functionType: string): HTMLElement {
  const type = document.createElement("div");
  type.className = "level-panel-type";
  type.textContent = functionType;
  return type;
}

// Every tag of the building, by its icon, as in the toolbar, and its name, set apart from the next.
function createTagList(building: BuildingDefinition): HTMLElement {
  const tagList = document.createElement("span");
  tagList.className = "level-panel-tags";
  for (const buildingTag of building.properties.tags ?? []) {
    const tag = document.createElement("span");
    tag.className = "level-panel-tag";
    tag.innerHTML = buildingTagIcon(buildingTag);
    const tagName = document.createElement("span");
    tagName.className = "level-panel-tag-name";
    tagName.textContent = capitalized(buildingTag);
    tag.appendChild(tagName);
    tagList.appendChild(tag);
  }
  return tagList;
}

// Every resource the building makes, whichever of its functions makes it, told once each by its
// picture and its name, which wrap onto the next line together.
function createOutputList(building: BuildingDefinition): HTMLElement {
  const outputList = document.createElement("div");
  outputList.className = "level-panel-outputs";
  const outputNames = new Set(building.buildingFunctions.flatMap(buildingFunction =>
    buildingFunction.outputs.map(output => output.name)));
  for (const outputName of outputNames) {
    const output = document.createElement("span");
    output.className = "level-panel-output";
    output.textContent = `${getResourceIcon(outputName) ?? ""} ${outputName}`.trim();
    outputList.appendChild(output);
  }
  return outputList;
}

function createCloseButtons(overlay: HTMLElement): HTMLElement {
  const buttons = document.createElement("div");
  buttons.className = "dialog-buttons";

  const closeButton = document.createElement("button");
  closeButton.id = "level-panel-close-button";
  closeButton.className = "dialog-button dialog-button-plain";
  closeButton.textContent = "Close";
  closeButton.addEventListener("click", () => overlay.remove());
  buttons.appendChild(closeButton);

  return buttons;
}
