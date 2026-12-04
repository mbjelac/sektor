// A biome type, as the planet names it by its picture and its name, and the level a player has to be
// on before they may claim a sektor of it.
export interface BiomeDefinition {
  biome: string;
  minLevel: number;
}

// Every line tells a biome type by its picture, its name, and last the level it needs.
export function parseBiomes(lines: string[]): BiomeDefinition[] {
  const biomeDefinitions: BiomeDefinition[] = [];

  for (const line of lines) {
    const parts = line.trim().split(" ");
    if (parts.length < 3) continue;
    biomeDefinitions.push({
      biome: parts.slice(0, -1).join(" "),
      minLevel: Number(parts[parts.length - 1]),
    });
  }

  return biomeDefinitions;
}
