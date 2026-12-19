import { describe, it, expect } from "vitest";
import { buildingsUnlockedOnLevel, isUnlockedFor, levelNeededFor } from "./levelNeeded";
import { BuildingDefinition } from "./parseBuildingDefinitions";

function buildingNeeding(levelNeeded?: number, name = "Mine"): BuildingDefinition {
  return { name, renderingCodes: [], buildingFunctions: [], properties: { levelNeeded } };
}

describe("levelNeededFor", () => {
  it("gives the level a building needs, and the first where its definition names none", () => {
    expect([levelNeededFor(buildingNeeding(7)), levelNeededFor(buildingNeeding(undefined))]).toEqual([7, 1]);
  });
});

describe("isUnlockedFor", () => {
  // The mine needs level 5; the player is on levels 4, 5 and 6.
  it("unlocks a building once the player is on the level it needs", () => {
    expect([4, 5, 6].map(playerLevel => isUnlockedFor(buildingNeeding(5), playerLevel)))
      .toEqual([false, true, true]);
  });

  it("unlocks a building needing no level for a player on the first level", () => {
    expect(isUnlockedFor(buildingNeeding(undefined), 1)).toEqual(true);
  });
});

describe("buildingsUnlockedOnLevel", () => {
  const buildings = [buildingNeeding(undefined, "Hut"), buildingNeeding(2, "Mill"), buildingNeeding(3, "Mine"), buildingNeeding(2, "Well")];

  it("gives the buildings needing the level, and no lower one", () => {
    expect(buildingsUnlockedOnLevel(buildings, 2).map(building => building.name)).toEqual(["Mill", "Well"]);
  });

  it("gives the buildings needing no level as unlocked on the first level", () => {
    expect(buildingsUnlockedOnLevel(buildings, 1).map(building => building.name)).toEqual(["Hut"]);
  });
});
