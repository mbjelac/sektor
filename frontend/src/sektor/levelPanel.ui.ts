import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";
import { buildingTagIcon, capitalized, getBuildingThumbnailSource } from "./buildingToolbar.ui";
import { getResourceIcon } from "../resources";

// A player reaching a level on the map is shown the level, and what it unlocked: every building just
// unlocked, as it stands in the toolbar, by name, by what it is about and by what it makes, and after
// them every biome type just unlocked. The list scrolls between the title and the button, which stay
// where they are. A level reached while the one before is still shown takes its place.
export function showLevelPanel(level: number, unlockedBuildings: BuildingDefinition[], unlockedBiomes: string[]) {
  document.getElementById("level-panel-overlay")?.remove();

  const overlay = document.createElement("div");
  overlay.id = "level-panel-overlay";
  overlay.className = "dialog-overlay";

  const dialog = document.createElement("div");
  dialog.id = "level-panel";
  dialog.className = "dialog";
  overlay.appendChild(dialog);

  const title = document.createElement("div");
  title.className = "dialog-title";
  title.textContent = `Level ${level}`;
  dialog.appendChild(title);

  const list = document.createElement("div");
  list.className = "level-panel-list";
  for (const building of unlockedBuildings) list.appendChild(createUnlockedBuildingItem(building));
  for (const biome of unlockedBiomes) list.appendChild(createUnlockedBiomeItem(biome));
  dialog.appendChild(list);

  dialog.appendChild(createCloseButtons(overlay));

  document.body.appendChild(overlay);
}

function createUnlockedBuildingItem(building: BuildingDefinition): HTMLElement {
  const item = document.createElement("div");
  item.className = "level-panel-item";
  item.dataset.buildingName = building.name;

  const image = document.createElement("img");
  image.className = "level-panel-image";
  image.src = getBuildingThumbnailSource(building.name) ?? "";
  item.appendChild(image);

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

// A biome type is told by its picture and its name.
function createUnlockedBiomeItem(biome: string): HTMLElement {
  const [icon, ...words] = biome.split(" ");
  const item = document.createElement("div");
  item.className = "level-panel-item";
  item.dataset.biomeName = words.join(" ");

  const image = document.createElement("div");
  image.className = "level-panel-image level-panel-biome-icon";
  image.textContent = icon;
  item.appendChild(image);

  const text = document.createElement("div");
  text.className = "level-panel-text";
  text.appendChild(createFunctionType("Biome"));

  const name = document.createElement("span");
  name.className = "level-panel-name";
  name.textContent = words.join(" ");
  text.appendChild(name);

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
