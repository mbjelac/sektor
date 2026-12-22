
import { getResourceIcon } from "../resources";
import { BuildingFunction, BuildingFunctionOutput, ResourceThroughput } from "./buildings/parseBuildingDefinitions";
import { formatNumber } from "../formatNumber";
import { propertyDefinitions } from "../properties";
import { isOutputAffectedByPollution } from "./pollution";
import { pointAtResourceWhileHovered } from "../resourceHover.ui";
import { CONSTRUCTION_RESOURCE } from "./Sektor";
import { poolTakenIcon, poolUnusedIcon, poolUsedIcon, xMarkIcon } from "../icons";

// Whether a function which can be collapsed to its header row is expanded, and what to do when the
// player expands or collapses it.
export interface FunctionCollapsing {
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}

// How many times over a function drawing on its building's pool is done, how much of the pool no
// function draws on yet, how big the whole pool is, and what to do when the player sets another
// multiplier. A function which is only being looked at,
// not played, is shown its pool without being able to change it.
export interface FunctionPool {
  multiplier: number;
  unusedPool: number;
  poolSize: number;
  onSetMultiplier?: (multiplier: number) => void;
}

// A function without a name shown as part of the named function before it: what it consumes and
// produces, and whether it is starved, and of what.
export interface GroupedFunction {
  buildingFunction: BuildingFunction;
  outputAmounts?: ResourceThroughput[];
  starved?: boolean;
  missingInputs?: string[];
}

// Every function of a building consumes and produces in the same two columns, so they are
// labelled once for all of them, above the first function.
export function createColumnHeaders(): HTMLElement {
  const columnHeaders = document.createElement("div");
  columnHeaders.className = "bf-column-headers";

  for (const columnName of ["Inputs", "Outputs"]) {
    const columnHeader = document.createElement("div");
    columnHeader.textContent = columnName;
    columnHeaders.appendChild(columnHeader);
  }

  return columnHeaders;
}

// A building which is not on the map yet stands on no location, so it is shown without output
// amounts, which only a location it stands on can decide, and without the pollution of one.
// A function starved of a local resource, or of a building disabled for want of imports, consumes
// and produces nothing, so it is grayed out, marked as starved, and its amounts are shown as what
// it would consume and produce. Pointing at the mark tells which of the two stopped it. Every input a
// stopped function cannot get is warned of after its amount, whichever of the two stopped it.
// A function of a building on the map can have its resources pointed at, which marks where in the
// sektor each is consumed and produced, as pointing at it in the imports and exports panel does.
// A function drawing on the pool of a building on the map is shown how much of the pool it draws on.
// A function drawing on the pool of a building not on the map yet is shown how big the whole pool is.
// A function of a building on the map which runs is marked as working where a starved one is marked
// as starved, so every function tells whether it runs. A function drawing on the pool which is done
// no times over neither runs nor is starved, so it is marked as inactive.
// The functions grouped under a function are shown under what it consumes and produces, each grayed
// out on its own when stopped, and the function is marked as starved when any of them is.
export function createFunctionDisplay({ buildingFunction, outputAmounts, pollution, pool, poolSizePreview, starved, missingInputs, disabled, pointAtResources, collapsible, markRunning, groupedFunctions }: {
  buildingFunction: BuildingFunction,
  outputAmounts?: ResourceThroughput[],
  pollution?: number,
  pool?: FunctionPool,
  poolSizePreview?: number,
  starved?: boolean,
  missingInputs?: string[],
  disabled?: boolean,
  pointAtResources?: boolean,
  collapsible?: FunctionCollapsing,
  markRunning?: boolean,
  groupedFunctions?: GroupedFunction[],
}): HTMLElement {
  const functionBlock = document.createElement("div");
  functionBlock.className = "bf-function-block";

  // A collapsible function shows only its header row until it is expanded, so the header row is
  // there even for a function without a name, as high as if it had one.
  if (collapsible) {
    functionBlock.classList.add("bf-function-collapsible");
    functionBlock.classList.toggle("bf-function-collapsed", !collapsible.expanded);
  }

  const groupStarved = (starved ?? false) || (groupedFunctions ?? []).some(groupedFunction => groupedFunction.starved);
  const runningMark = findRunningMark(groupStarved, disabled ?? false, pool, markRunning ?? false);

  if (buildingFunction.name || runningMark || pool || poolSizePreview || collapsible) {
    const functionHeader = createFunctionHeader(buildingFunction.name, runningMark, pool, poolSizePreview, collapsible !== undefined);
    if (collapsible) toggleOnHeaderClick(functionBlock, functionHeader, collapsible);
    functionBlock.appendChild(functionHeader);
  }

  // A function drawing on the pool which is done no times over does nothing, so it is grayed out
  // like a stopped one, without being marked as starved.
  functionBlock.appendChild(createInputsAndOutputs(
    { buildingFunction, outputAmounts, starved, missingInputs },
    pollution ?? 0,
    pool?.multiplier ?? 1,
    (disabled ?? false) || pool?.multiplier === 0,
    pointAtResources ?? false,
  ));
  for (const groupedFunction of groupedFunctions ?? []) {
    functionBlock.appendChild(createInputsAndOutputs(groupedFunction, pollution ?? 0, 1, disabled ?? false, pointAtResources ?? false));
  }

  return functionBlock;
}

// Everything in the header row but the pool expands a collapsed function and collapses an expanded
// one, as the pool is clicked to have the function done another number of times over.
function toggleOnHeaderClick(functionBlock: HTMLElement, functionHeader: HTMLElement, collapsible: FunctionCollapsing) {
  functionHeader.addEventListener("click", event => {
    if ((event.target as Element).closest(".bf-pool")) return;
    const expanded = !functionBlock.classList.toggle("bf-function-collapsed");
    collapsible.onExpandedChange(expanded);
  });
}

// A stopped function consumes and produces nothing, so it is grayed out.
function createInputsAndOutputs({ buildingFunction, outputAmounts, starved, missingInputs }: GroupedFunction, pollution: number, multiplier: number, inactive: boolean, pointAtResources: boolean): HTMLElement {
  const functionDisplay = document.createElement("div");
  functionDisplay.className = "bf-function";
  if (inactive || (starved ?? false)) functionDisplay.classList.add("bf-function-inactive");

  functionDisplay.appendChild(createInputsTable(buildingFunction.inputs, multiplier, pointAtResources, missingInputs ?? []));
  functionDisplay.appendChild(createOutputColumn(buildingFunction.outputs, outputAmounts, pollution, multiplier, pointAtResources));

  return functionDisplay;
}

// The Construction a building takes in for its size is shown below its functions, set off from them
// like a function from another, but without a name. It is taken in, so it stands in the inputs
// column, lined up with the inputs of the functions above.
export function createConstructionDisplay(buildingSize: number): HTMLElement {
  const constructionBlock = document.createElement("div");
  constructionBlock.className = "bf-function-block bf-construction-block";

  const constructionDisplay = document.createElement("div");
  constructionDisplay.className = "bf-construction";
  constructionDisplay.appendChild(createInputsTable([{ name: CONSTRUCTION_RESOURCE, value: buildingSize }], 1, false, []));
  constructionBlock.appendChild(constructionDisplay);

  return constructionBlock;
}

// How a function is marked as running or not: its class, its text, and what it tells when pointed at.
interface RunningMark {
  className: string;
  text: string;
  title?: string;
}

// A function done no times over is marked inactive whatever it would be starved of, as the player
// has stopped it. Otherwise a function is marked as starved, and why, even where it is not marked as
// running otherwise, as a building not on the map is never starved. A disabled building runs none of
// its functions, so they are not starved of local resources on top of it, and a function is stopped
// by one of the two only.
function findRunningMark(starved: boolean, disabled: boolean, pool: FunctionPool | undefined, markRunning: boolean): RunningMark | undefined {
  if (markRunning && pool?.multiplier === 0) return { className: "bf-function-paused", text: "⏸️ Inactive" };
  if (disabled) return { className: "bf-function-warning", text: "⚠️ Starved", title: "Exceeded import capacity" };
  if (starved) return { className: "bf-function-warning", text: "⚠️ Starved", title: "Not enough local resources" };
  if (!markRunning) return undefined;
  return { className: "bf-function-working", text: "✅ Working" };
}

// The name of the function goes on the left of the header row and its pool on the right, and whether
// it runs is marked right after its name, a starved function telling why it is starved when pointed at.
function createFunctionHeader(name: string | undefined, runningMark: RunningMark | undefined, pool: FunctionPool | undefined, poolSizePreview: number | undefined, keepNameRow: boolean): HTMLElement {
  const functionHeader = document.createElement("div");
  functionHeader.className = "bf-function-header";

  if (name || keepNameRow) {
    const functionName = document.createElement("div");
    functionName.className = "bf-function-name";
    functionName.textContent = name || " ";
    functionHeader.appendChild(functionName);
  }

  if (runningMark) {
    const runningMarkElement = document.createElement("span");
    runningMarkElement.className = runningMark.className;
    runningMarkElement.textContent = runningMark.text;
    if (runningMark.title) runningMarkElement.dataset.title = runningMark.title;
    functionHeader.appendChild(runningMarkElement);
  }

  if (pool) {
    functionHeader.appendChild(createPoolWidget(pool));
  } else if (poolSizePreview) {
    functionHeader.appendChild(createPoolSizePreview(poolSizePreview));
  }

  return functionHeader;
}

// A circle for every time over the function is done, filled, then an empty one for every share of
// the pool no function draws on yet, so every function of the building shows the same empty ones.
// Clicking a circle has the function done as many times over as the circle's place in the row, and
// a function done at all can be stopped altogether by the cross before the circles.
// Every function of the building leaves room for the cross and for a circle for every share of the
// whole pool, so their first circles stand one under another and stay where they are however the
// pool is shared. The shares the other functions draw on are marked by a gray dot after the circles,
// as wide as a circle, so the player sees the circles they had before are taken, not gone.
function createPoolWidget({ multiplier, unusedPool, poolSize, onSetMultiplier }: FunctionPool): HTMLElement {
  const poolWidget = document.createElement("div");
  poolWidget.className = "bf-pool";

  if (multiplier > 0) {
    poolWidget.appendChild(createPoolButton("bf-pool-clear", xMarkIcon, onSetMultiplier && (() => onSetMultiplier(0))));
  } else {
    const clearSpace = document.createElement("div");
    clearSpace.className = "bf-pool-clear-space";
    poolWidget.appendChild(clearSpace);
  }

  const circles = document.createElement("div");
  circles.className = "bf-pool-circles";
  circles.style.setProperty("--pool-circle-slots", String(poolSize));
  for (let circleIndex = 0; circleIndex < multiplier + unusedPool; circleIndex++) {
    const used = circleIndex < multiplier;
    circles.appendChild(createPoolButton(
      used ? "bf-pool-used" : "bf-pool-unused",
      used ? poolUsedIcon : poolUnusedIcon,
      onSetMultiplier && (() => onSetMultiplier(circleIndex + 1)),
    ));
  }
  for (let takenIndex = multiplier + unusedPool; takenIndex < poolSize; takenIndex++) {
    const taken = document.createElement("span");
    taken.className = "bf-pool-taken";
    taken.innerHTML = poolTakenIcon;
    circles.appendChild(taken);
  }
  poolWidget.appendChild(circles);

  return poolWidget;
}

// A building not on the map yet is shown an empty circle for every share of its whole pool, which
// cannot be clicked.
function createPoolSizePreview(poolSize: number): HTMLElement {
  const poolWidget = document.createElement("div");
  poolWidget.className = "bf-pool";

  const circles = document.createElement("div");
  circles.className = "bf-pool-circles";
  circles.style.setProperty("--pool-circle-slots", String(poolSize));
  for (let circleIndex = 0; circleIndex < poolSize; circleIndex++) {
    const circle = document.createElement("span");
    circle.className = "bf-pool-preview";
    circle.innerHTML = poolUnusedIcon;
    circles.appendChild(circle);
  }
  poolWidget.appendChild(circles);

  return poolWidget;
}

function createPoolButton(className: string, icon: string, onClick: (() => void) | undefined): HTMLElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `bf-pool-button ${className}`;
  button.innerHTML = icon;
  if (onClick) {
    button.addEventListener("click", onClick);
  } else {
    button.disabled = true;
  }
  return button;
}

function createInputsTable(inputs: ResourceThroughput[], multiplier: number, pointAtResources: boolean, missingInputs: string[]): HTMLElement {
  const table = document.createElement("div");
  table.className = "bf-inputs-table";

  for (const input of inputs) {
    const row = document.createElement("div");
    row.className = "bf-inputs-row";
    if (pointAtResources) makeResourceRowPointable(row, input.name);

    const icon = getResourceIcon(input.name);
    const resourceCell = document.createElement("div");
    resourceCell.className = "bf-inputs-cell";
    resourceCell.textContent = `${input.name} ${icon ?? ""}`;
    row.appendChild(resourceCell);

    const amountCell = document.createElement("div");
    amountCell.className = "bf-inputs-cell bf-inputs-amount";
    amountCell.textContent = multipliedAmountText(input.value, multiplier);
    if (missingInputs.includes(input.name)) amountCell.appendChild(createMissingInputWarning());
    row.appendChild(amountCell);

    table.appendChild(row);
  }

  return table;
}

function createMissingInputWarning(): HTMLElement {
  const warning = document.createElement("span");
  warning.className = "bf-missing-input";
  warning.textContent = " ⚠️";
  warning.dataset.title = "Missing";
  return warning;
}

function createOutputColumn(outputs: BuildingFunctionOutput[], outputAmounts: ResourceThroughput[] | undefined, pollution: number, multiplier: number, pointAtResources: boolean): HTMLElement {
  const table = document.createElement("div");
  table.className = "bf-outputs-table";

  for (const output of outputs) {
    const row = document.createElement("div");
    row.className = "bf-outputs-row";
    if (pointAtResources) makeResourceRowPointable(row, output.name);

    const resourceCell = document.createElement("div");
    resourceCell.className = "bf-outputs-cell";
    const icon = getResourceIcon(output.name);
    resourceCell.textContent = `${output.name} ${icon ?? ""}`;
    row.appendChild(resourceCell);

    const amountCell = document.createElement("div");
    amountCell.className = "bf-outputs-cell bf-outputs-amount";
    amountCell.textContent = outputAmountText(output, outputAmounts, pollution, multiplier);
    row.appendChild(amountCell);

    table.appendChild(row);

    if (output.locationProperty !== undefined) {
      table.appendChild(createOutputPropertyRow(output.locationProperty, output.locationPropertyDivisor));
    }
  }

  return table;
}

function makeResourceRowPointable(row: HTMLElement, resourceName: string) {
  row.classList.add("bf-resource-row-pointable");
  pointAtResourceWhileHovered(row, resourceName, true);
}

// An output pollution has cut down is shown as what is left of it beside what the building makes
// on clean ground, with a warning, so the player sees what the pollution costs them.
function outputAmountText(output: BuildingFunctionOutput, outputAmounts: ResourceThroughput[] | undefined, pollution: number, multiplier: number): string {
  const outputAmount = findOutputAmount(output, outputAmounts);
  if (outputAmount === undefined) return "";
  const amountText = multipliedAmountText(outputAmount, multiplier);
  if (!isOutputAffectedByPollution(output, pollution)) return amountText;
  return `${amountText} / ${formatNumber(output.value ?? 0)} ⚠️`;
}

// The amount of an output named after a location property is the property's value on the
// building's location, so an output is left without an amount until the building stands
// somewhere.
function findOutputAmount(output: BuildingFunctionOutput, outputAmounts?: ResourceThroughput[]): number | undefined {
  const placedAmount = outputAmounts?.find(outputAmount => outputAmount.name === output.name);
  return placedAmount ? placedAmount.value : output.value;
}

// A function done several times over consumes and produces as much over, which is shown beside the
// amount it is written with, so the player sees both what it does and what one of it does.
function multipliedAmountText(amount: number, multiplier: number): string {
  if (multiplier <= 1) return formatNumber(amount);
  return `${formatNumber(amount * multiplier)} (${formatNumber(amount)})`;
}

// The location property an output is named after is shown under that output, indented, so it
// reads as belonging to the output above it. An output producing only a fraction of the property
// has that fraction marked after the property.
function createOutputPropertyRow(locationProperty: string, locationPropertyDivisor: number | undefined): HTMLElement {
  const propertyRow = document.createElement("div");
  propertyRow.className = "bf-output-property";

  const propertyName = document.createElement("span");
  propertyName.textContent = locationProperty;
  propertyRow.appendChild(propertyName);

  const propertyDefinition = propertyDefinitions.find(definition => definition.name === locationProperty);
  if (propertyDefinition) {
    const swatch = document.createElement("span");
    swatch.className = "bf-output-property-swatch";
    swatch.style.backgroundColor = propertyDefinition.color;
    propertyRow.appendChild(swatch);
  }

  if (locationPropertyDivisor !== undefined) {
    const fraction = document.createElement("span");
    fraction.className = "bf-output-property-fraction";
    fraction.textContent = `/${locationPropertyDivisor}`;
    propertyRow.appendChild(fraction);
  }

  return propertyRow;
}
