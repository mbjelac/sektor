import { BuildingDefinition } from "./parseBuildingDefinitions";
import { buildingDefinitions } from "./buildings";
import { isUnlockedFor } from "./levelNeeded";
import { levelOf } from "../../score/reachLevel";

// The buildings a player can put up: those the level they are on unlocks.
export function getAvailableBuildings(playerName: string | null): BuildingDefinition[] {
  const playerLevel = levelOf(playerName);
  return buildingDefinitions.filter(building => isUnlockedFor(building, playerLevel));
}
