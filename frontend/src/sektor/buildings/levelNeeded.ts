import { BuildingDefinition } from "./parseBuildingDefinitions";

// A building is unlocked for a player once they are on the level it needs, or a higher one.
export function isUnlockedFor(building: BuildingDefinition, playerLevel: number): boolean {
  return playerLevel >= levelNeededFor(building);
}

// The buildings a level unlocks are those needing it, and no lower level, in the order they are defined.
export function buildingsUnlockedOnLevel(buildings: BuildingDefinition[], level: number): BuildingDefinition[] {
  return buildings.filter(building => levelNeededFor(building) === level);
}

// A building whose definition names no level needed is there from the start, on the first level.
export function levelNeededFor(building: BuildingDefinition): number {
  return building.properties.levelNeeded ?? 1;
}
