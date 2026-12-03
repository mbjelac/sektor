import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";
import { buildingTagIcon, capitalized, getBuildingThumbnailSource } from "./buildingToolbar.ui";
import { getResourceIcon } from "../resources";

// A player told that completing mandates on the map unlocked buildings and biome types may ask to see
// them: every building just unlocked, as it stands in the toolbar, by name, by what it is about and by
// what it makes, and after them every biome type just unlocked. The list scrolls between the title and
// the buttons, which stay where they are.
export function showFunctionsUnlockedDialog(unlockedBuildings: BuildingDefinition[], unlockedBiomes: string[], dismissNotification: () => void) {
  const overlay = document.createElement("div");
  overlay.id = "functions-unlocked-dialog-overlay";
  overlay.className = "dialog-overlay";

  const dialog = document.createElement("div");
  dialog.id = "functions-unlocked-dialog";
  dialog.className = "dialog";
  overlay.appendChild(dialog);

  const title = document.createElement("div");
  title.className = "dialog-title";
  title.textContent = "✨ Functions unlocked! ✨";
  dialog.appendChild(title);

  const list = document.createElement("div");
  list.className = "functions-unlocked-list";
  for (const building of unlockedBuildings) list.appendChild(createUnlockedBuildingItem(building));
  for (const biome of unlockedBiomes) list.appendChild(createUnlockedBiomeItem(biome));
  dialog.appendChild(list);

  dialog.appendChild(createCloseButtons(overlay, dismissNotification));

  document.body.appendChild(overlay);
}

function createUnlockedBuildingItem(building: BuildingDefinition): HTMLElement {
  const item = document.createElement("div");
  item.className = "functions-unlocked-item";
  item.dataset.buildingName = building.name;

  const image = document.createElement("img");
  image.className = "functions-unlocked-image";
  image.src = getBuildingThumbnailSource(building.name) ?? "";
  item.appendChild(image);

  const text = document.createElement("div");
  text.className = "functions-unlocked-text";
  text.appendChild(createFunctionType("Building"));

  const heading = document.createElement("div");
  heading.className = "functions-unlocked-heading";

  const name = document.createElement("span");
  name.className = "functions-unlocked-name";
  name.textContent = building.name;
  heading.appendChild(name);

  heading.appendChild(createTagList(building));

  text.appendChild(heading);

  const outputLabel = document.createElement("div");
  outputLabel.className = "functions-unlocked-outputs-label";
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
  item.className = "functions-unlocked-item";
  item.dataset.biomeName = words.join(" ");

  const image = document.createElement("div");
  image.className = "functions-unlocked-image functions-unlocked-biome-icon";
  image.textContent = icon;
  item.appendChild(image);

  const text = document.createElement("div");
  text.className = "functions-unlocked-text";
  text.appendChild(createFunctionType("Biome"));

  const name = document.createElement("span");
  name.className = "functions-unlocked-name";
  name.textContent = words.join(" ");
  text.appendChild(name);

  item.appendChild(text);
  return item;
}

// What kind of thing was unlocked stands above its name.
function createFunctionType(functionType: string): HTMLElement {
  const type = document.createElement("div");
  type.className = "functions-unlocked-type";
  type.textContent = functionType;
  return type;
}

// Every tag of the building, by its icon, as in the toolbar, and its name, set apart from the next.
function createTagList(building: BuildingDefinition): HTMLElement {
  const tagList = document.createElement("span");
  tagList.className = "functions-unlocked-tags";
  for (const buildingTag of building.properties.tags ?? []) {
    const tag = document.createElement("span");
    tag.className = "functions-unlocked-tag";
    tag.innerHTML = buildingTagIcon(buildingTag);
    const tagName = document.createElement("span");
    tagName.className = "functions-unlocked-tag-name";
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
  outputList.className = "functions-unlocked-outputs";
  const outputNames = new Set(building.buildingFunctions.flatMap(buildingFunction =>
    buildingFunction.outputs.map(output => output.name)));
  for (const outputName of outputNames) {
    const output = document.createElement("span");
    output.className = "functions-unlocked-output";
    output.textContent = `${getResourceIcon(outputName) ?? ""} ${outputName}`.trim();
    outputList.appendChild(output);
  }
  return outputList;
}

// Close puts the buildings away and leaves the notification telling of them, to be looked at again;
// Dismiss is for a player done with them, and closes the notification as well.
function createCloseButtons(overlay: HTMLElement, dismissNotification: () => void): HTMLElement {
  const buttons = document.createElement("div");
  buttons.className = "dialog-buttons";

  const dismissButton = document.createElement("button");
  dismissButton.id = "functions-unlocked-dismiss-button";
  dismissButton.className = "dialog-button dialog-button-plain";
  dismissButton.textContent = "Dismiss";
  dismissButton.addEventListener("click", () => {
    overlay.remove();
    dismissNotification();
  });
  buttons.appendChild(dismissButton);

  const closeButton = document.createElement("button");
  closeButton.id = "functions-unlocked-close-button";
  closeButton.className = "dialog-button dialog-button-plain";
  closeButton.textContent = "Close";
  closeButton.addEventListener("click", () => overlay.remove());
  buttons.appendChild(closeButton);

  return buttons;
}
