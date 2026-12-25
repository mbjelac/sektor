import { describe, it, expect } from "vitest";
import { ScoredSektor, ScoreParameters, TradableResources } from "./playerScore";
import { AvailableResources, directionWording, scoreDirections, ScoreDirection } from "./scoreDirections";
import { HapinessShortage } from "../sektor/Sektor";

const tradableResources: TradableResources = {
  positiveResourceNames: ["Gold", "Silver"],
  negativeResourceNames: ["Slag"],
};

const scoreParameters: ScoreParameters = {
  operationalBuildingPoints: 10,
  hapinessPoints: 2,
};

const everyResourceAvailable: AvailableResources = {
  outputResourceNames: ["Gold", "Silver", "Bread", "Cheer"],
  inputResourceNames: ["Slag"],
};

const noResourceAvailable: AvailableResources = {
  outputResourceNames: [],
  inputResourceNames: [],
};

function sektorOf(owner: string | null, sektor: Partial<ScoredSektor>): ScoredSektor {
  return { owner, imports: [], exports: [], tradableThroughput: 0, operationalBuildingCount: 0, hapiness: 0, ...sektor };
}

function directionsOfAda(
  sektors: ScoredSektor[],
  availableResources: AvailableResources = everyResourceAvailable,
  hapinessShortages: HapinessShortage[] = [],
): ScoreDirection[] {
  return scoreDirections("Ada", sektors, tradableResources, scoreParameters, availableResources, hapinessShortages);
}

// Ada's 2 buildings at work move 1 unit, the Silver brought in from off the planet, so Ada is not
// efficient at all. A unit more made or taken in which is not off the planet's makes Ada half
// efficient, worth 10 points, and one which also does away with the Silver wholly efficient, worth 20.
const inefficientAda = sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 1, imports: [{ name: "Silver", value: 1 }] });

describe("scoreDirections", () => {
  it("is claiming a sektor for a player without sektors", () => {
    expect(directionsOfAda([
      sektorOf("Bob", { imports: [{ name: "Gold", value: 4 }] }),
    ])).toEqual([{ kind: "claimSektor" }]);
  });

  it("ranks producing more of what the player brings in and of what the planet imports by the points it brings, most first", () => {
    expect(directionsOfAda([
      inefficientAda,
      sektorOf("Bob", { imports: [{ name: "Gold", value: 4 }] }),
    ])).toEqual([
      { kind: "produce", resourceName: "Silver", points: 20 },
      { kind: "produce", resourceName: "Gold", points: 10 },
    ]);
  });

  it("is no producing more of a resource no building available to the player makes, even one the player brings in", () => {
    expect(directionsOfAda([
      inefficientAda,
      sektorOf("Bob", { imports: [{ name: "Gold", value: 4 }] }),
    ], { outputResourceNames: ["Gold"], inputResourceNames: [] })).toEqual([
      { kind: "produce", resourceName: "Gold", points: 10 },
    ]);
  });

  it("is decreasing exports of a waste nobody on the planet takes in", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 1, exports: [{ name: "Slag", value: 1 }] }),
    ], noResourceAvailable)).toEqual([
      { kind: "trade", change: "Decrease", flow: "export", resourceName: "Slag", points: 20 },
    ]);
  });

  it("is no decreasing exports of a waste another player takes in", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 2, exports: [{ name: "Slag", value: 1 }] }),
      sektorOf("Bob", { imports: [{ name: "Slag", value: 1 }] }),
    ])).toEqual([]);
  });

  it("is increasing imports of a waste the planet exports", () => {
    expect(directionsOfAda([
      inefficientAda,
      sektorOf("Bob", { exports: [{ name: "Slag", value: 3 }] }),
    ])).toEqual([
      { kind: "produce", resourceName: "Silver", points: 20 },
      { kind: "trade", change: "Increase", flow: "import", resourceName: "Slag", points: 10 },
    ]);
  });

  it("is no increasing imports of a waste no building available to the player takes in", () => {
    expect(directionsOfAda([
      inefficientAda,
      sektorOf("Bob", { exports: [{ name: "Slag", value: 3 }] }),
    ], { outputResourceNames: ["Silver"], inputResourceNames: [] })).toEqual([
      { kind: "produce", resourceName: "Silver", points: 20 },
    ]);
  });

  it("is no trading where the player has no building at work", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { tradableThroughput: 1, imports: [{ name: "Silver", value: 1 }] }),
      sektorOf("Bob", { imports: [{ name: "Gold", value: 4 }] }),
    ])).toEqual([]);
  });

  it("is increasing what the habitats go without by the points the Hapiness it makes brings", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { hapiness: 1 }),
    ], everyResourceAvailable, [{ resourceName: "Cheer", hapinessPerUnit: 1 }])).toEqual([
      { kind: "hapinessInput", resourceName: "Cheer", points: 2 },
    ]);
  });

  it("is increasing only that of what the habitats go without which would make the most Hapiness", () => {
    expect(directionsOfAda([
      sektorOf("Ada", {}),
    ], everyResourceAvailable, [
      { resourceName: "Bread", hapinessPerUnit: 1 },
      { resourceName: "Cheer", hapinessPerUnit: 2 },
    ])).toEqual([
      { kind: "hapinessInput", resourceName: "Cheer", points: 4 },
    ]);
  });

  it("is no increasing what the habitats go without where no building available to the player makes it", () => {
    expect(directionsOfAda([
      sektorOf("Ada", {}),
    ], { outputResourceNames: ["Bread"], inputResourceNames: [] }, [
      { resourceName: "Bread", hapinessPerUnit: 1 },
      { resourceName: "Cheer", hapinessPerUnit: 2 },
    ])).toEqual([
      { kind: "hapinessInput", resourceName: "Bread", points: 2 },
    ]);
  });

  it("is nothing where no change brings points", () => {
    expect(directionsOfAda([
      sektorOf("Ada", {}),
    ])).toEqual([]);
  });
});

describe("directionWording", () => {
  it("says what every direction is, and names the resource it is about", () => {
    expect(([
      { kind: "claimSektor" },
      { kind: "produce", resourceName: "Gold", points: 1 },
      { kind: "trade", change: "Decrease", flow: "export", resourceName: "Slag", points: 1 },
      { kind: "hapinessInput", resourceName: "Cheer", points: 1 },
    ] as ScoreDirection[]).map(directionWording)).toEqual([
      { advice: "Claim a sektor.", resourceName: null },
      { advice: "Produce more", resourceName: "Gold" },
      { advice: "Decrease export of", resourceName: "Slag" },
      { advice: "Citizens request more", resourceName: "Cheer" },
    ]);
  });
});
