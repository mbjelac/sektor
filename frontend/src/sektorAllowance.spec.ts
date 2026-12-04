import { describe, it, expect } from "vitest";
import { allowedSektorCount, canClaimSektors, pointsToNextAllowance } from "./sektorAllowance";
import { LevelDefinition } from "./parseLevels";

// Level 2 allows no more sektors than level 1.
const levelDefinitions: LevelDefinition[] = [
  { level: 1, minimumScore: 0, sektorAllowance: 1 },
  { level: 2, minimumScore: 10, sektorAllowance: 1 },
  { level: 3, minimumScore: 30, sektorAllowance: 2 },
  { level: 4, minimumScore: 60, sektorAllowance: 3 },
];

describe("canClaimSektors", () => {
  // Ada owns 1 sektor on level 2, then 1 on level 3, then 2 on level 3, and Bea's sektors are not hers.
  it("lets the player claim only while they own fewer sektors than their level allows", () => {
    expect([
      canClaimSektors(levelDefinitions, ["Ada", "Bea"], "Ada", 2),
      canClaimSektors(levelDefinitions, ["Ada", null], "Ada", 3),
      canClaimSektors(levelDefinitions, ["Ada", "Ada"], "Ada", 3),
    ]).toEqual([false, true, false]);
  });
});

describe("allowedSektorCount", () => {
  it("allows what the level allows, what the highest level below allows for one not named, and one below every level", () => {
    expect([1, 2, 3, 4, 7, 0].map(playerLevel => allowedSektorCount(levelDefinitions, playerLevel)))
      .toEqual([1, 1, 2, 3, 3, 1]);
  });
});

describe("pointsToNextAllowance", () => {
  // On level 1 scoring 4, on level 2 scoring 12, on level 3 scoring 25, and on level 4 scoring 70.
  it("counts the points to the next level allowing more sektors, skipping levels allowing no more", () => {
    expect([[1, 4], [2, 12], [3, 25], [4, 70]].map(([playerLevel, playerScore]) =>
      pointsToNextAllowance(levelDefinitions, playerLevel, playerScore),
    )).toEqual([26, 18, 35, null]);
  });
});
