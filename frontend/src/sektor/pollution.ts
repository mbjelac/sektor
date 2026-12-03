import { BuildingFunctionOutput } from "./buildings/parseBuildingDefinitions";

// The location property telling how fouled the ground of a location is, as a percentage.
export const POLLUTION_PROPERTY = "pollution";
// Ground cannot be fouled more than all the way.
export const MOST_POLLUTION = 100;
// How much more polluted a location is for every square nearer a polluting building it lies.
export const POLLUTION_STEP = 20;

// What fouled ground spoils: whatever is drawn out of the ground itself, and the sea washing up
// against it. Wind, sunlight and what lies deep in the rock are none the worse for it.
const POLLUTION_AFFECTED_PROPERTIES = ["soil", "groundwater", "seawater"];

// The properties of a location as they are once its pollution has spoiled them: ground fouled by
// some percentage keeps only the rest of what it held of every property pollution spoils.
export function pollutedLocationProperties(locationProperties: { [propertyName: string]: number }): { [propertyName: string]: number } {
  const pollution = locationProperties[POLLUTION_PROPERTY] ?? 0;
  return Object.fromEntries(Object.entries(locationProperties).map(([propertyName, propertyValue]) => [
    propertyName,
    isAffectedByPollution(propertyName, pollution)
      ? Math.round(propertyValue * (MOST_POLLUTION - pollution) / MOST_POLLUTION)
      : propertyValue,
  ]));
}

// A property pollution spoils is only affected at a location which is fouled at all.
export function isAffectedByPollution(propertyName: string, pollution: number): boolean {
  return pollution > 0 && POLLUTION_AFFECTED_PROPERTIES.includes(propertyName);
}

// An output marked as affected by pollution is only affected on a location which is fouled at all.
export function isOutputAffectedByPollution(output: BuildingFunctionOutput, pollution: number): boolean {
  return pollution > 0 && output.affectedByPollution === true;
}

// An output pollution affects is made only in the part of its amount the clean part of the ground
// comes to, as a property pollution spoils is: what the fouled percentage takes away is lost.
export function pollutedOutputAmount(amount: number, pollution: number): number {
  return Math.round(amount * (MOST_POLLUTION - pollution) / MOST_POLLUTION);
}

// All the pollution a building polluting so far around it puts on the ground: the squares at every
// distance within its area, four more of them for every square further out, each fouled by one step
// less than those a square nearer. The edge of the sektor and the most a square can be fouled are
// left out of it, so it is the most the building can foul.
export function pollutionFootprint(pollutionArea: number): number {
  let footprint = 0;
  for (let distance = 1; distance <= pollutionArea; distance++) {
    footprint += 4 * distance * (pollutionArea - distance + 1) * POLLUTION_STEP;
  }
  return footprint;
}

// Sektors are polluted between them by all of their pollution added up.
export function totalPollution(sektorPollutions: number[]): number {
  return sektorPollutions.reduce((total, sektorPollution) => total + sektorPollution, 0);
}
