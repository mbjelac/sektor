import p5 from "p5";
import { parseCommands } from "../../../../shared/parseCommands";
import { BakedBodies, bakeCommands, drawBakedBodies } from "../../../../shared/bakeCommands";
import { drawFloor, drawFloorWireframe } from "../../../../shared/drawFloor";
import { BLOCK_SIZE } from "../../../../shared/constants";
import { poolUnusedIcon, poolUsedIcon, trashIcon } from "../../icons";
import { createFunctionDisplay } from "../buildingFunctionDisplay.ui";
import { BuildingFunctionState, BuildingLocation } from "../Sektor";
import { POLLUTION_PROPERTY, isAffectedByPollution, pollutedLocationProperties } from "../pollution";
import { propertyDefinitions } from "../../properties";
import { formatNumber } from "../../formatNumber";
import { groupFunctionIndexes } from "./functionGroups";

let panelEl: HTMLElement | null = null;
let panelLocation: BuildingLocation | null = null;
// The functions the player has expanded in the panel, by their index, kept while the panel shown is of
// the same location.
let expandedFunctionIndexes = new Set<number>();
let previewP5: p5 | null = null;
// The canvas the preview is drawn on, kept from when it was made so that it can be moved over to
// whichever panel is opened next.
let previewCanvas: HTMLElement | null = null;
let previewContainer: HTMLElement | null = null;
// A floor which is not a plain block of ground — the bed of a river — is drawn by whoever opened the
// panel, in place of the block, as only they know what it is. So is the water a marine building
// stands in, which is laid over the building, so that what reaches under it is seen through it.
let currentDraw: {
  code: string;
  modifier: number;
  floorColor: [number, number, number];
  showFloor: boolean;
  drawFloorInstead?: (p: p5) => void;
  drawOverBuilding?: (p: p5) => void;
} | null = null;

function ensurePreviewP5(parent: HTMLElement) {
  if (previewP5) {
    // Re-parent the existing canvas
    parent.appendChild(previewCanvas!.parentElement ?? previewCanvas!);
    return;
  }

  const size = 120;
  previewP5 = new p5((p: p5) => {
    p.setup = () => {
      const canvas = p.createCanvas(size, size, p.WEBGL);
      canvas.parent(parent);
      previewCanvas = canvas.elt;
      const viewSize = size / 0.7;
      p.ortho(-viewSize / 2, viewSize / 2, -viewSize / 2, viewSize / 2);

      const camDist = 800;
      const camAngleY = Math.PI / 4;
      const camAngleX = Math.PI / 6;
      const camX = camDist * Math.sin(camAngleY) * Math.cos(camAngleX);
      const camY = -camDist * Math.sin(camAngleX);
      const camZ = camDist * Math.cos(camAngleY) * Math.cos(camAngleX);
      p.camera(camX, camY, camZ, 0, 0, 0, 0, 1, 0);
      p.noLoop();
    };

    p.draw = () => {
      if (!currentDraw) return;
      p.clear();
      p.ambientLight(60);
      p.pointLight(255, 255, 255, 2 * BLOCK_SIZE, -3 * BLOCK_SIZE, -2 * BLOCK_SIZE);
      p.noStroke();

      p.translate(0, BLOCK_SIZE * 0.3, 0);
      if (currentDraw.drawFloorInstead) {
        currentDraw.drawFloorInstead(p);
      } else if (currentDraw.showFloor) {
        drawFloor(p, BLOCK_SIZE, currentDraw.floorColor);
      } else {
        drawFloorWireframe(p, BLOCK_SIZE);
      }
      drawBakedBodies(p, bakedPreviewBodies(p, currentDraw.code, currentDraw.modifier), 0);
      currentDraw.drawOverBuilding?.(p);
    };
  });
}

// The preview is redrawn every time a building is built or the panel refreshed, and drawing a
// building body by body took long enough, for the biggest of them, to stall the page. Every
// building is therefore baked once on the preview's own canvas, which its geometries belong to,
// and drawn from the bake from then on, once for every modifier it is drawn with.
const bakedPreviews = new Map<string, BakedBodies>();

function bakedPreviewBodies(p: p5, code: string, modifier: number): BakedBodies {
  const bakeKey = `${modifier} ${code}`;
  const alreadyBaked = bakedPreviews.get(bakeKey);
  if (alreadyBaked) return alreadyBaked;
  const bakedBodies = bakeCommands(p, parseCommands(code, modifier));
  bakedPreviews.set(bakeKey, bakedBodies);
  return bakedBodies;
}

export function showBuildingPanel({ name, code, modifier, buildingFunctions, unusedPool, disabled, outputDecreasedByPollution, locationProperties, floorColor, showFloor, drawFloorInstead, drawOverBuilding, location, onDestroy, onSetFunctionMultiplier }: {
  name: string,
  code: string,
  // How good the location is for what the building makes, which its drawing shows.
  modifier?: number,
  buildingFunctions: BuildingFunctionState[],
  unusedPool?: number,
  disabled?: boolean,
  outputDecreasedByPollution?: boolean,
  locationProperties?: { [_: string]: number },
  floorColor: [number, number, number],
  showFloor?: boolean,
  drawFloorInstead?: (p: p5) => void,
  drawOverBuilding?: (p: p5) => void,
  location: BuildingLocation,
  onDestroy?: () => void,
  onSetFunctionMultiplier?: (functionIndex: number, multiplier: number) => void,
}) {
  // Reopening the panel of a location would put back a panel scrolled to its top with every function
  // collapsed, so the scroll position and the functions expanded are carried over to the panel of the
  // same location.
  const sameLocation = panelEl !== null && panelLocation?.x === location.x && panelLocation?.y === location.y;
  const scrollTop = sameLocation ? panelEl!.scrollTop : 0;
  if (!sameLocation) expandedFunctionIndexes = new Set();

  hideBuildingPanel();

  panelEl = document.createElement("div");
  panelEl.id = "building-panel";

  // The building's name, where it stands and the button which takes it down make up the top of the
  // panel, which stays in sight however far the panel is scrolled.
  const topRow = document.createElement("div");
  topRow.className = "bf-top-row";

  const locationEl = document.createElement("div");
  locationEl.className = "bf-location";
  locationEl.textContent = `Loc: ${location.x}-${location.y}`;
  topRow.appendChild(locationEl);

  const nameEl = document.createElement("div");
  nameEl.className = "bf-name";
  nameEl.textContent = name;
  topRow.appendChild(nameEl);

  if (onDestroy) {
    const destroyButton = document.createElement("button");
    destroyButton.className = "bf-destroy";
    destroyButton.innerHTML = trashIcon;
    destroyButton.addEventListener("click", onDestroy);
    topRow.appendChild(destroyButton);
  }

  panelEl.appendChild(topRow);

  previewContainer = document.createElement("div");
  previewContainer.className = "bf-preview";
  panelEl.appendChild(previewContainer);

  // A building whose functions draw on a pool shows under its picture how much of the pool they draw
  // on between them, out of all of it.
  const poolFunctionStates = buildingFunctions.filter(buildingFunctionState => buildingFunctionState.multiplier !== undefined);
  const usedPool = poolFunctionStates.reduce((total, buildingFunctionState) => total + buildingFunctionState.multiplier!, 0);
  const poolSize = usedPool + (unusedPool ?? 0);
  if (poolFunctionStates.length > 0) {
    panelEl.appendChild(createUsedPoolRow(usedPool, poolSize));
  }

  // The unnamed functions grouped under a named one are shown as part of it, so the panel shows a
  // block for every group, by the index of the function it is shown under.
  const functionGroups = groupFunctionIndexes(buildingFunctions.map(buildingFunctionState => ({
    name: buildingFunctionState.buildingFunction.name,
    multiplier: buildingFunctionState.multiplier,
  })));

  // The one function of a building is in plain sight however much it consumes and produces, so only
  // the functions of a building with several of them can be collapsed to their header rows.
  const functionsCollapsible = functionGroups.length > 1;

  // The functions are laid out together, so that whether each is working, starved or inactive is
  // marked one under another, past the longest name of them.
  const functionsSection = document.createElement("div");
  functionsSection.className = "bp-functions";
  // The one function of a building, without a name, has nothing to be marked past, so it is marked at
  // the left edge of the panel.
  if (buildingFunctions.length === 1 && !buildingFunctions[0].buildingFunction.name) {
    functionsSection.classList.add("bp-functions-unnamed");
  }

  for (const [functionIndex, ...groupedFunctionIndexes] of functionGroups) {
    const buildingFunctionState = buildingFunctions[functionIndex];
    const functionBlock = createFunctionDisplay({
      buildingFunction: buildingFunctionState.buildingFunction,
      outputAmounts: buildingFunctionState.outputAmounts,
      pollution: locationProperties?.[POLLUTION_PROPERTY],
      pool: buildingFunctionState.multiplier === undefined
        ? undefined
        : {
          multiplier: buildingFunctionState.multiplier,
          unusedPool: unusedPool ?? 0,
          poolSize,
          onSetMultiplier: onSetFunctionMultiplier && (multiplier => onSetFunctionMultiplier(functionIndex, multiplier)),
        },
      starved: buildingFunctionState.starved,
      missingInputs: buildingFunctionState.missingInputs,
      disabled,
      pointAtResources: true,
      markRunning: true,
      collapsible: functionsCollapsible
        ? {
          expanded: expandedFunctionIndexes.has(functionIndex),
          onExpandedChange: expanded => setFunctionExpanded(functionIndex, expanded),
        }
        : undefined,
      groupedFunctions: groupedFunctionIndexes.map(groupedFunctionIndex => buildingFunctions[groupedFunctionIndex]),
    });
    functionBlock.dataset.functionIndex = String(functionIndex);
    functionsSection.appendChild(functionBlock);
  }

  if (buildingFunctions.length > 0) {
    panelEl.appendChild(functionsSection);
  }

  // However many of its outputs pollution has decreased, the building is warned of it once, under
  // everything it consumes and produces.
  if (outputDecreasedByPollution) {
    const pollutionWarning = document.createElement("div");
    pollutionWarning.className = "bp-pollution-warning";
    pollutionWarning.textContent = "⚠️ Output decreased due to pollution!";
    panelEl.appendChild(pollutionWarning);
  }

  if (locationProperties) {
    const propertiesSection = document.createElement("div");
    propertiesSection.className = "bp-properties";

    const propertiesHeader = document.createElement("div");
    propertiesHeader.className = "bp-properties-header";
    propertiesHeader.textContent = "Geography";
    propertiesSection.appendChild(propertiesHeader);

    // The properties are listed in the order properties.md describes them, split evenly between
    // two columns, the first taking the odd one out.
    const propertyEntries = Object.entries(locationProperties).sort(
      ([firstPropertyName], [secondPropertyName]) =>
        propertyOrder(firstPropertyName) - propertyOrder(secondPropertyName),
    );
    const firstColumnSize = Math.ceil(propertyEntries.length / 2);
    const propertyColumns = [
      propertyEntries.slice(0, firstColumnSize),
      propertyEntries.slice(firstColumnSize),
    ];
    for (const columnEntries of propertyColumns) {
      const column = document.createElement("div");
      column.className = "bp-properties-column";
      for (const [propertyName, propertyValue] of columnEntries) {
        column.appendChild(createPropertyRow(propertyName, propertyValue, locationProperties));
      }
      propertiesSection.appendChild(column);
    }
    panelEl.appendChild(propertiesSection);
  }

  // The panel is the first of the right panels, above the sektor state panel.
  document.getElementById("right-panels")!.prepend(panelEl);

  // Set draw data and render
  currentDraw = { code, modifier: modifier ?? 1, floorColor, showFloor: showFloor !== false, drawFloorInstead, drawOverBuilding };
  ensurePreviewP5(previewContainer);
  redrawPreview();

  panelLocation = location;
  panelEl.scrollTop = scrollTop;
}

function setFunctionExpanded(functionIndex: number, expanded: boolean) {
  if (expanded) {
    expandedFunctionIndexes.add(functionIndex);
  } else {
    expandedFunctionIndexes.delete(functionIndex);
  }
}

// The capacity is a circle for every share of the pool, those the functions draw on filled, standing
// right above the circles of the functions' pools.
function createUsedPoolRow(usedPool: number, poolSize: number): HTMLElement {
  const usedPoolRow = document.createElement("div");
  usedPoolRow.className = "bp-used-pool";

  const label = document.createElement("span");
  label.textContent = "Capacity:";
  usedPoolRow.appendChild(label);

  const circles = document.createElement("div");
  circles.className = "bf-pool-circles";
  circles.style.setProperty("--pool-circle-slots", String(poolSize));
  for (let circleIndex = 0; circleIndex < poolSize; circleIndex++) {
    const circle = document.createElement("span");
    const used = circleIndex < usedPool;
    circle.className = used ? "bp-used-pool-used" : "bp-used-pool-unused";
    circle.innerHTML = used ? poolUsedIcon : poolUnusedIcon;
    circles.appendChild(circle);
  }
  usedPoolRow.appendChild(circles);

  return usedPoolRow;
}

// A property not described in properties.md comes after all those that are.
function propertyOrder(propertyName: string): number {
  const propertyIndex = propertyDefinitions.findIndex(definition => definition.name === propertyName);
  return propertyIndex === -1 ? propertyDefinitions.length : propertyIndex;
}

function createPropertyRow(propertyName: string, propertyValue: number, locationProperties: { [_: string]: number }): HTMLElement {
  const row = document.createElement("div");
  row.className = "bp-property-row";

  const nameCell = document.createElement("span");
  nameCell.className = "bp-property-name";
  nameCell.textContent = propertyName;
  row.appendChild(nameCell);

  // The swatch says which property the row is about, so it is the property's own color,
  // the same on every location, and not the shade the location's value is drawn in.
  const swatch = document.createElement("span");
  swatch.className = "bp-property-swatch";
  const propertyDefinition = propertyDefinitions.find(definition => definition.name === propertyName);
  if (propertyDefinition) {
    swatch.style.backgroundColor = propertyDefinition.color;
  }
  row.appendChild(swatch);

  const valueCell = document.createElement("span");
  valueCell.className = "bp-property-value";
  valueCell.textContent = propertyValueText(propertyName, propertyValue, locationProperties);
  row.appendChild(valueCell);

  return row;
}

// Pollution is how much of a location is fouled rather than how much it holds, so it is a
// percentage. A property pollution has spoiled is shown as what is left of it beside what the
// ground held before, with a warning, so the player sees what the pollution costs them.
function propertyValueText(propertyName: string, propertyValue: number, locationProperties: { [_: string]: number }): string {
  if (propertyName === POLLUTION_PROPERTY) return `${formatNumber(propertyValue)} %`;
  if (isAffectedByPollution(propertyName, locationProperties[POLLUTION_PROPERTY] ?? 0)) {
    const pollutedValue = pollutedLocationProperties(locationProperties)[propertyName];
    return `${formatNumber(pollutedValue)} / ${formatNumber(propertyValue)} ⚠️`;
  }
  return formatNumber(propertyValue);
}

// p5 waits between clearing the picture and drawing it, so two redraws asked for at once — the panel
// of the building selected so far refreshed, then the panel of a building just put up opened — both
// clear before either draws, and the second draws over the first: moved down twice and lit twice.
// A redraw asked for while another is under way therefore waits for it, and as every redraw draws
// what the panel shows by then, one redraw afterwards stands for all asked for in the meantime.
let previewRedraw: Promise<void> | null = null;
let previewRedrawWanted = false;

function redrawPreview() {
  previewRedrawWanted = true;
  if (previewRedraw) return;
  previewRedraw = redrawPreviewWhileWanted();
}

async function redrawPreviewWhileWanted() {
  while (previewRedrawWanted) {
    previewRedrawWanted = false;
    await previewP5!.redraw();
  }
  previewRedraw = null;
}

export function hideBuildingPanel() {
  if (panelEl) {
    panelEl.remove();
    panelEl = null;
  }
  panelLocation = null;
  currentDraw = null;
}
