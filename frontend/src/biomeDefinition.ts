// A biome type, by its name and its picture, the level a player has to be on before they may claim a
// sektor of it, and a short description of what its sektors are like.
export interface BiomeDefinition {
  name: string;
  icon: string;
  levelNeeded: number;
  description: string;
}

// The planet names a biome type by its picture and its name together.
export function biomeLabel(biomeDefinition: BiomeDefinition): string {
  return `${biomeDefinition.icon} ${biomeDefinition.name}`;
}
