import biomesJson from "./assets/biomes.json";
import testBiomesJson from "./assets/biomes.test.json";
import { BiomeDefinition } from "./biomeDefinition";
import { biomesUnlockedBetween, isBiomeOpen, isSektorShown } from "./biomeAvailability";
import { isTestMode } from "./testMode";

const biomeDefinitions: BiomeDefinition[] = isTestMode ? testBiomesJson : biomesJson;

export function isBiomeOpenOnLevel(biome: string, playerLevel: number): boolean {
  return isBiomeOpen(biomeDefinitions, biome, playerLevel);
}

export function isSektorShownOnLevel(owner: string | null, biome: string | null, playerLevel: number): boolean {
  return isSektorShown(biomeDefinitions, owner, biome, playerLevel);
}

export function biomesUnlockedBetweenLevels(previousLevel: number, level: number): BiomeDefinition[] {
  return biomesUnlockedBetween(biomeDefinitions, previousLevel, level);
}
