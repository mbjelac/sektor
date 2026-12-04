import { BuildingDefinition } from "./parseBuildingDefinitions";

// A building is unlocked for a player once they are on the level it needs, or a higher one.
export function isUnlockedFor(building: BuildingDefinition, playerLevel: number): boolean {
  return playerLevel >= levelNeededFor(building);
}

// A building whose definition names no level needed is there from the start, on the first level.
export function levelNeededFor(building: BuildingDefinition): number {
  return building.properties.levelNeeded ?? 1;
}
