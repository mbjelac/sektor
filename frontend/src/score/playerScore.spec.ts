import { describe, it, expect } from "vitest";
import { playerScore, ScoredSektor, ScoreParameters, TradableResources } from "./playerScore";

const tradableResources: TradableResources = {
  positiveResourceNames: ["Gold"],
  negativeResourceNames: ["Slag"],
};

const scoreParameters: ScoreParameters = {
  operationalBuildingPoints: 10,
  hapinessPoints: 2,
};

function sektorOf(owner: string | null, sektor: Partial<ScoredSektor>): ScoredSektor {
  return { owner, imports: [], exports: [], tradableThroughput: 0, operationalBuildingCount: 0, hapiness: 0, ...sektor };
}

function scoreOfAda(sektors: ScoredSektor[]): number {
  return playerScore("Ada", sektors, tradableResources, scoreParameters);
}

describe("playerScore", () => {
  it("is nothing for a player without sektors", () => {
    expect(scoreOfAda([])).toEqual(0);
  });

  it("earns fully for every building at work in sektors bringing in and sending out nothing", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 3, tradableThroughput: 10 }),
    ])).toEqual(30);
  });

  it("adds up buildings at work in all the player's sektors", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 3, tradableThroughput: 10 }),
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 10 }),
    ])).toEqual(50);
  });

  it("does not count buildings of other players", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 1, tradableThroughput: 10 }),
      sektorOf("Bob", { operationalBuildingCount: 4, tradableThroughput: 10 }),
    ])).toEqual(10);
  });

  it("earns nothing for buildings in sektors taking in and giving out nothing which can leave them", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 3 }),
    ])).toEqual(0);
  });

  it("earns fully for exports covering another player's imports", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 20, exports: [{ name: "Gold", value: 10 }] }),
      sektorOf("Bob", { imports: [{ name: "Gold", value: 10 }] }),
    ])).toEqual(20);
  });

  // 5 of the 20 Ada takes in and gives out goes off the planet, so Ada is three quarters efficient.
  it("earns less for exports nobody on the planet needs", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 20, exports: [{ name: "Gold", value: 5 }] }),
    ])).toEqual(15);
  });

  it("earns less for imports nobody on the planet supplies", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 20, imports: [{ name: "Gold", value: 5 }] }),
    ])).toEqual(15);
  });

  it("earns fully for imports another player's exports supply", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 20, imports: [{ name: "Gold", value: 5 }] }),
      sektorOf("Bob", { exports: [{ name: "Gold", value: 5 }] }),
    ])).toEqual(20);
  });

  // Ada sends out 18 of the 24 Gold sent out, so covers 9 of the 12 Bob needs: 9 of the 36 Ada
  // moves go off the planet.
  it("shares imports out among exporters by how much each exports", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 4, tradableThroughput: 36, exports: [{ name: "Gold", value: 18 }] }),
      sektorOf("Cy", { exports: [{ name: "Gold", value: 6 }] }),
      sektorOf("Bob", { imports: [{ name: "Gold", value: 12 }] }),
    ])).toEqual(30);
  });

  it("counts imports of a sektor nobody owns as needed", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 20, exports: [{ name: "Gold", value: 10 }] }),
      sektorOf(null, { imports: [{ name: "Gold", value: 10 }] }),
    ])).toEqual(20);
  });

  it("sets the player's sektors against each other", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 1, tradableThroughput: 10, exports: [{ name: "Gold", value: 5 }] }),
      sektorOf("Ada", { operationalBuildingCount: 1, tradableThroughput: 10, imports: [{ name: "Gold", value: 5 }] }),
    ])).toEqual(20);
  });

  it("earns less for waste nobody on the planet takes in", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 20, exports: [{ name: "Slag", value: 5 }] }),
    ])).toEqual(15);
  });

  it("earns fully for waste another player takes in", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 20, exports: [{ name: "Slag", value: 5 }] }),
      sektorOf("Bob", { imports: [{ name: "Slag", value: 5 }] }),
    ])).toEqual(20);
  });

  it("earns fully for taking in waste another player sends out", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 2, tradableThroughput: 20, imports: [{ name: "Slag", value: 5 }] }),
      sektorOf("Bob", { exports: [{ name: "Slag", value: 5 }] }),
    ])).toEqual(20);
  });

  it("earns for Hapiness, however efficient the player's sektors are", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 3, tradableThroughput: 20, imports: [{ name: "Gold", value: 20 }], hapiness: 7 }),
    ])).toEqual(14);
  });

  it("earns nothing for buildings, never less, where more goes off and comes from off the planet than the sektors move", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 3, tradableThroughput: 10, imports: [{ name: "Gold", value: 30 }] }),
    ])).toEqual(0);
  });

  // Ada is two thirds efficient: the one building earns 6.67 points, rounded to 7.
  it("is rounded to a whole number", () => {
    expect(scoreOfAda([
      sektorOf("Ada", { operationalBuildingCount: 1, tradableThroughput: 3, exports: [{ name: "Gold", value: 1 }] }),
    ])).toEqual(7);
  });
});
