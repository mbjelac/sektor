import { BuildingFunction } from "./buildings/parseBuildingDefinitions";
import { pollutedLocationProperties } from "./pollution";
import { propertyMaximum } from "../../../shared/modifierLimits";

// How good a building's location is for what it makes, from 0 to 1, for its drawing to show: the
// first location property any of its functions produces by, once pollution has spoiled what it
// spoils, as a part of the most any location can have of it. A building producing by no location
// property is drawn as on the best location there is.
export function locationQualityModifier(buildingFunctions: BuildingFunction[], locationProperties: { [propertyName: string]: number }): number {
  const locationProperty = firstLocationPropertyProducedBy(buildingFunctions);
  if (locationProperty === undefined) return 1;
  const propertyValue = pollutedLocationProperties(locationProperties)[locationProperty] ?? 0;
  return Math.min(1, Math.max(0, propertyValue / propertyMaximum(locationProperty)));
}

function firstLocationPropertyProducedBy(buildingFunctions: BuildingFunction[]): string | undefined {
  return buildingFunctions
    .flatMap(buildingFunction => buildingFunction.outputs)
    .find(output => output.locationProperty !== undefined)
    ?.locationProperty;
}
