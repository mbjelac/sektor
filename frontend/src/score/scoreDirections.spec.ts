import { describe, it, expect } from "vitest";
import { ScoredSektor, ScoreParameters, TradableResources } from "./playerScore";
import { AvailableResources, directionWording, scoreDirections, ScoreDirection } from "./scoreDirections";
import { HapinessShortage } from "../sektor/Sektor";

const tradableResources: TradableResources = {
  positiveResourceNames: ["Gold"],
  negativeResourceNames: ["Slag"],
};

const scoreParameters: ScoreParameters = {
  coveredExportPoints: 1,
  uncoveredExportPoints: 0.5,
  importPenaltyPoints: 2,
  diminishingReturns: Math.sqrt,
  increasingReturns: amount => amount * amount,
};

const everyResourceAvailable: AvailableResources = {
  outputResourceNames: ["Gold"],
  inputResourceNames: ["Slag"],
};

const noResourceAvailable: AvailableResources = {
  outputResourceNames: [],
  inputResourceNames: [],
};

function sektorOf(owner: string | null, sektor: Partial<ScoredSektor>): ScoredSektor {
  return { owner, imports: [], exports: [], ecosystemSupport: 0, population: 0, hapiness: 0, ...sektor };
}

function directionsOfAda(
  sektors: ScoredSektor[],
  availableResources: AvailableResources = everyResourceAvailable,
  hapinessShortages: HapinessShortage[] = [],
): ScoreDirection[] {
  return scoreDirections("Ada", sektors, tradableResources, scoreParameters, availableResources, hapinessShortages);
}

describe("scoreDirections", () => {
  it("is claiming a sektor for a player without sektors", () => {
    expect(directionsOfAda([
      sektorOf("Bob", { imports: [{ name: "Gold", value: 4 }] }),
    ])).toEqual([{ kind: "claimSektor" }]);
  });

  it("is increasing exports of a resource the planet imports", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { exports: [{ name: "Gold", value: 1 }] }),
      sektorOf("Bob", { imports: [{ name: "Gold", value: 4 }] }),
    ])).toEqual([{ kind: "trade", change: "Increase", flow: "export", resourceName: "Gold", points: 1 }]);
  });

  it("is no increasing exports of a resource no building available to the player makes", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { exports: [{ name: "Gold", value: 1 }] }),
      sektorOf("Bob", { imports: [{ name: "Gold", value: 4 }] }),
    ], noResourceAvailable)).toEqual([]);
  });

  it("is decreasing imports of a resource the player imports, whatever buildings are available", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { imports: [{ name: "Gold", value: 3 }] }),
    ], noResourceAvailable)).toEqual([{ kind: "trade", change: "Decrease", flow: "import", resourceName: "Gold", points: 10 }]);
  });

  it("is decreasing exports of a waste the player exports, even if the planet imports it", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { exports: [{ name: "Slag", value: 2 }] }),
      sektorOf("Bob", { imports: [{ name: "Slag", value: 5 }] }),
    ], noResourceAvailable)).toEqual([{ kind: "trade", change: "Decrease", flow: "export", resourceName: "Slag", points: 6 }]);
  });

  it("is increasing imports of a waste the planet exports", () => {
    expect(directionsOfAda([
      sektorOf("Ada", {}),
      sektorOf("Bob", { exports: [{ name: "Slag", value: 3 }] }),
    ])).toEqual([{ kind: "trade", change: "Increase", flow: "import", resourceName: "Slag", points: 1 }]);
  });

  it("is no increasing imports of a waste no building available to the player takes in", () => {
    expect(directionsOfAda([
      sektorOf("Ada", {}),
      sektorOf("Bob", { exports: [{ name: "Slag", value: 3 }] }),
    ], noResourceAvailable)).toEqual([]);
  });

  it("ranks increasing population and what the habitats go without by the points they bring, most first", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { population: 4, hapiness: 1 }),
    ], everyResourceAvailable, [{ resourceName: "Cheer", hapinessPerUnit: 1 }])).toEqual([
      { kind: "hapinessInput", resourceName: "Cheer", points: Math.sqrt(8) - 2 },
      { kind: "population", points: Math.sqrt(5) - 2 },
    ]);
  });

  it("is increasing only that of what the habitats go without which would make the most Hapiness", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { population: 4 }),
    ], noResourceAvailable, [
      { resourceName: "Bread", hapinessPerUnit: 1 },
      { resourceName: "Cheer", hapinessPerUnit: 2 },
    ]).filter(direction => direction.kind === "hapinessInput")).toEqual([
      { kind: "hapinessInput", resourceName: "Cheer", points: Math.sqrt(8) },
    ]);
  });

  it("is no increasing hapiness where the habitats go without nothing", () => {
    expect(directionsOfAda([
      sektorOf("Ada", { population: 4, hapiness: 1 }),
    ])).toEqual([
      { kind: "population", points: Math.sqrt(5) - 2 },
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
      { kind: "trade", change: "Decrease", flow: "import", resourceName: "Gold", points: 1 },
      { kind: "population", points: 1 },
      { kind: "hapinessInput", resourceName: "Cheer", points: 1 },
    ] as ScoreDirection[]).map(directionWording)).toEqual([
      { advice: "Claim a sektor.", resourceName: null },
      { advice: "Decrease import of", resourceName: "Gold" },
      { advice: "Increase population", resourceName: null },
      { advice: "Citizens request more", resourceName: "Cheer" },
    ]);
  });
});
