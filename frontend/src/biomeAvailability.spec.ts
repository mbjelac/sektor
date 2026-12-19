import { describe, it, expect } from "vitest";
import { biomesUnlockedBetween, isBiomeOpen, isSektorShown } from "./biomeAvailability";
import { BiomeDefinition } from "./biomeDefinition";

const biomeDefinitions: BiomeDefinition[] = [
  { name: "Dunes", icon: "🌵", levelNeeded: 1, description: "Sandy." },
  { name: "Woods", icon: "🍄", levelNeeded: 2, description: "Shady." },
  { name: "Ice", icon: "🧊", levelNeeded: 2, description: "Cold." },
  { name: "Lava", icon: "🌋", levelNeeded: 4, description: "Hot." },
];

describe("isBiomeOpen", () => {
  // Ada is on level 2.
  it("opens a biome type to a player on the level it needs or higher, and one not defined from the start", () => {
    expect(["🌵 Dunes", "🍄 Woods", "🌋 Lava", "🐚 Shore"].map(biome => isBiomeOpen(biomeDefinitions, biome, 2)))
      .toEqual([true, true, false, true]);
  });
});

describe("isSektorShown", () => {
  // Ada is on level 2, short of the lava biome type.
  it("hides only a sektor nobody owns of a biome type closed to the player", () => {
    expect([
      { owner: null, biome: "🍄 Woods" },
      { owner: null, biome: "🌋 Lava" },
      { owner: "Bob", biome: "🌋 Lava" },
      { owner: null, biome: null },
    ].map(({ owner, biome }) => isSektorShown(biomeDefinitions, owner, biome, 2)))
      .toEqual([true, false, true, true]);
  });
});

describe("biomesUnlockedBetween", () => {
  // From level 1 to 2, then from 2 to 4, from 2 to 3, and from 4 down to 1.
  it("names the biome types opened by the levels reached, in the order they are defined", () => {
    expect([[1, 2], [2, 4], [2, 3], [4, 1]].map(([previousLevel, level]) =>
      biomesUnlockedBetween(biomeDefinitions, previousLevel, level).map(biomeDefinition => biomeDefinition.name),
    )).toEqual([
      ["Woods", "Ice"],
      ["Lava"],
      [],
      [],
    ]);
  });
});
