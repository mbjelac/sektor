import { describe, it, expect } from "vitest";
import { playerScore, ScoredSektor, ScoreParameters, TradableResources } from "./playerScore";

const tradableResources: TradableResources = {
  positiveResourceNames: ["Gold", "Bricks"],
  negativeResourceNames: ["Slag"],
  freeImportResourceNames: ["Bricks"],
};

const scoreParameters: ScoreParameters = {
  coveredExportPoints: 1,
  uncoveredExportPoints: 0.5,
  importPenaltyPoints: 2,
  diminishingReturns: Math.sqrt,
  increasingReturns: amount => amount * amount,
};

function sektorOf(owner: string | null, sektor: Partial<ScoredSektor>): ScoredSektor {
  return { owner, imports: [], exports: [], ecosystemSupport: 0, population: 0, hapiness: 0, ...sektor };
}

function scoreOfAda(sektors: ScoredSektor[]): number {
  return playerScore("Ada", sektors, tradableResources, scoreParameters);
}

describe("playerScore", () => {
  it("is nothing for a player without sektors", () => {
    expect(scoreOfAda([])).toEqual(0);
  });

  it("earns fully for exports covering another player's imports", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { exports: [{ name: "Gold", value: 10 }] }),
      sektorOf("Bob", { imports: [{ name: "Gold", value: 10 }] }),
    ])).toEqual(10);
  });

  it("earns less, and less for every unit more, for exports nobody needs", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { exports: [{ name: "Gold", value: 16 }] }),
    ])).toEqual(2);
  });

  it("earns fully for the part of exports covering imports, and less for the rest", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { exports: [{ name: "Gold", value: 13 }] }),
      sektorOf("Bob", { imports: [{ name: "Gold", value: 4 }] }),
    ])).toEqual(6);
  });

  it("shares imports out among exporters by how much each exports", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { exports: [{ name: "Gold", value: 18 }] }),
      sektorOf("Cy", { exports: [{ name: "Gold", value: 6 }] }),
      sektorOf("Bob", { imports: [{ name: "Gold", value: 12 }] }),
    ])).toEqual(11);
  });

  it("counts imports of a sektor nobody owns as needed", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { exports: [{ name: "Gold", value: 10 }] }),
      sektorOf(null, { imports: [{ name: "Gold", value: 10 }] }),
    ])).toEqual(10);
  });

  it("costs more for every unit more imported", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { imports: [{ name: "Gold", value: 3 }] }),
    ])).toEqual(-18);
  });

  it("costs nothing for imports another player's exports supply", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { imports: [{ name: "Gold", value: 3 }] }),
      sektorOf("Bob", { exports: [{ name: "Gold", value: 3 }] }),
    ])).toEqual(0);
  });

  // Bob supplies 1 of the 4 Gold Ada imports, so the 3 left come from off the planet: 9 times 2.
  it("costs only for the part of imports nobody on the planet supplies", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { imports: [{ name: "Gold", value: 4 }] }),
      sektorOf("Bob", { exports: [{ name: "Gold", value: 1 }] }),
    ])).toEqual(-18);
  });

  // Bob's 6 Gold supply half of the 12 Ada and Cy import between them: Ada's 8 are covered by 4, and
  // the 4 left cost 16 times 2.
  it("shares other players' exports out among importers by how much each imports", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { imports: [{ name: "Gold", value: 8 }] }),
      sektorOf("Cy", { imports: [{ name: "Gold", value: 4 }] }),
      sektorOf("Bob", { exports: [{ name: "Gold", value: 6 }] }),
    ])).toEqual(-32);
  });

  // Ada's Alpha imports 5 Gold, which her Beta's 5 supply: she earns nothing for covering herself,
  // and pays nothing either.
  it("earns nothing and costs nothing for the player covering their own imports", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { imports: [{ name: "Gold", value: 5 }] }),
      sektorOf("Ada", { exports: [{ name: "Gold", value: 5 }] }),
      sektorOf("Bob", { imports: [{ name: "Gold", value: 5 }] }),
    ])).toEqual(0);
  });

  it("costs nothing for imports free to bring in", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { imports: [{ name: "Bricks", value: 3 }] }),
    ])).toEqual(0);
  });

  it("earns fully for exports covering another player's imports free to bring in", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { exports: [{ name: "Bricks", value: 4 }] }),
      sektorOf("Bob", { imports: [{ name: "Bricks", value: 4 }] }),
    ])).toEqual(4);
  });

  it("sets the player's sektors against each other", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { imports: [{ name: "Gold", value: 5 }] }),
      sektorOf("Ada", { exports: [{ name: "Gold", value: 5 }] }),
    ])).toEqual(0);
  });

  it("earns for waste taken in from another player", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { imports: [{ name: "Slag", value: 6 }] }),
      sektorOf("Bob", { exports: [{ name: "Slag", value: 6 }] }),
    ])).toEqual(6);
  });

  it("earns nothing for waste nobody sends out", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { imports: [{ name: "Slag", value: 6 }] }),
    ])).toEqual(0);
  });

  it("costs more for every unit more of waste sent out", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { exports: [{ name: "Slag", value: 2 }] }),
    ])).toEqual(-8);
  });

  it("earns less, and less for every one more, for happy people", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { population: 4, hapiness: 1 }),
      sektorOf("Ada", { population: 4, hapiness: 1 }),
    ])).toEqual(4);
  });

  it("earns less, and less for every unit more, for ecosystem support", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { ecosystemSupport: 25 }),
    ])).toEqual(5);
  });

  it("rounds only the whole score, not what goes into it", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { exports: [{ name: "Gold", value: 1 }], ecosystemSupport: 0.25 }),
    ])).toEqual(1);
  });

  it("ignores what other players' sektors house and support", () => {
    expect(scoreOfAda([
      sektorOf("Bob", { population: 4, hapiness: 4, ecosystemSupport: 25 }),
    ])).toEqual(0);
  });
});
