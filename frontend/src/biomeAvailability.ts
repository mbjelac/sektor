import { Mandate } from "./mandates/mandates.api";
import { mandateCounts } from "./mandates/mandateCounts";

// A player new to the planet may claim sektors only of the biome types easiest to build on, and
// completing mandates opens the harder ones. A biome type not named here is open from the start.
export const MANDATES_REQUIRED_BY_BIOME: Record<string, number> = {
  "🌾 Grassland": 0,
  "🌿 Savanna": 0,
  "🌳 Forest": 2,
  "🌴 Jungle": 2,
  "🌊 Marine": 4,
  "🌱 Tundra": 6,
  "🌲 Taiga": 6,
  "🏜 Desert": 8,
};

// How many more mandates the player has to complete before they may claim a sektor of the biome
// type, nothing once it is open to them. Completion is live, so a player whose completed mandate is
// no longer completed may find a biome type closed to them again.
export function mandatesMissingForBiome(biome: string, mandates: Mandate[], playerName: string | null): number {
  const completedMandateCount = mandateCounts(mandates, playerName).complete;
  return Math.max(0, (MANDATES_REQUIRED_BY_BIOME[biome] ?? 0) - completedMandateCount);
}

// The biome types a player opened by going from one number of completed mandates to another, easiest
// first. A player whose number went down opened none.
export function biomesUnlockedBetween(previousCompletedMandateCount: number, completedMandateCount: number): string[] {
  return Object.entries(MANDATES_REQUIRED_BY_BIOME)
    .filter(([, mandatesRequired]) => previousCompletedMandateCount < mandatesRequired && mandatesRequired <= completedMandateCount)
    .map(([biome]) => biome);
}
