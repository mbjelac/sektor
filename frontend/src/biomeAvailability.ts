import { BiomeDefinition } from "./parseBiomes";

// A player may claim a sektor of a biome type once they are on the level it needs. A biome type not
// defined is open from the start.
export function isBiomeOpen(biomeDefinitions: BiomeDefinition[], biome: string, playerLevel: number): boolean {
  return playerLevel >= minLevelOf(biomeDefinitions, biome);
}

// A sektor nobody owns of a biome type the level the player is on does not open is not shown to them,
// as they cannot claim it. A sektor somebody owns is shown, whatever its biome type, and so is a
// sektor lying nowhere on the planet, which has no biome type.
export function isSektorShown(
  biomeDefinitions: BiomeDefinition[],
  owner: string | null,
  biome: string | null,
  playerLevel: number,
): boolean {
  if (owner) return true;
  if (biome === null) return true;
  return isBiomeOpen(biomeDefinitions, biome, playerLevel);
}

// The biome types a player opened by going from one level to another, in the order they are
// defined. A player going down opened none.
export function biomesUnlockedBetween(biomeDefinitions: BiomeDefinition[], previousLevel: number, level: number): string[] {
  return biomeDefinitions
    .filter(biomeDefinition => previousLevel < biomeDefinition.minLevel && biomeDefinition.minLevel <= level)
    .map(biomeDefinition => biomeDefinition.biome);
}

export function minLevelOf(biomeDefinitions: BiomeDefinition[], biome: string): number {
  return biomeDefinitions.find(biomeDefinition => biomeDefinition.biome === biome)?.minLevel ?? 1;
}
