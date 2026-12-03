import { describe, it, expect } from "vitest";
import { biomesUnlockedBetween, mandatesMissingForBiome } from "./biomeAvailability";
import { Mandate } from "./mandates/mandates.api";

function mandateOf(owner: string | null, completed: boolean): Mandate {
  return { number: 1, owner, criteria: [], completed };
}

function completedMandatesOf(owner: string, count: number): Mandate[] {
  return Array.from({ length: count }, () => mandateOf(owner, true));
}

describe("mandatesMissingForBiome", () => {
  // Ada completed 3 mandates.
  it("counts the mandates still to complete before a sektor of the biome type can be claimed", () => {
    expect(["🌾 Grassland", "🌳 Forest", "🌊 Marine", "🏜 Desert"].map(biome =>
      mandatesMissingForBiome(biome, completedMandatesOf("Ada", 3), "Ada"),
    )).toEqual([0, 0, 1, 5]);
  });

  it("counts only the player's completed mandates", () => {
    expect(mandatesMissingForBiome("🌊 Marine", [
      ...completedMandatesOf("Bea", 4),
      mandateOf("Ada", false),
      mandateOf("Ada", true),
    ], "Ada")).toEqual(3);
  });
});

describe("biomesUnlockedBetween", () => {
  // From 1 to 4 completed mandates, then from 5 to 6, from 6 to 7, and from 8 down to 1.
  it("names the biome types opened by the mandates completed, easiest first", () => {
    expect([[1, 4], [5, 6], [6, 7], [8, 1]].map(([previousCompletedMandateCount, completedMandateCount]) =>
      biomesUnlockedBetween(previousCompletedMandateCount, completedMandateCount),
    )).toEqual([
      ["🌳 Forest", "🌴 Jungle", "🌊 Marine"],
      ["🌱 Tundra", "🌲 Taiga"],
      [],
      [],
    ]);
  });
});
