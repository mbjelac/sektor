import biomesMd from "./assets/biomes.md?raw";
import testBiomesMd from "./assets/biomes.test.md?raw";
import { parseBiomes } from "./parseBiomes";
import { biomesUnlockedBetween, isBiomeOpen, isSektorShown } from "./biomeAvailability";
import { isTestMode } from "./testMode";

const source = isTestMode ? testBiomesMd : biomesMd;

const biomeDefinitions = parseBiomes(source.split("\n"));

export function isBiomeOpenOnLevel(biome: string, playerLevel: number): boolean {
  return isBiomeOpen(biomeDefinitions, biome, playerLevel);
}

export function isSektorShownOnLevel(owner: string | null, biome: string | null, playerLevel: number): boolean {
  return isSektorShown(biomeDefinitions, owner, biome, playerLevel);
}

export function biomesUnlockedBetweenLevels(previousLevel: number, level: number): string[] {
  return biomesUnlockedBetween(biomeDefinitions, previousLevel, level);
}
