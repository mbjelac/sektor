import { describe, it, expect } from "vitest";
import { Building, Sektor, Location } from "./Sektor";
import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";
import { TEST_HUB, TEST_HUB_DEFINITION } from "./testImportExportHub";

// Calm and Hapiness are local: they never leave the sektor. Everything else can.
const LOCAL_RESOURCES = ["Calm", "Hapiness", "ImportExport"];

const testDefinitions: BuildingDefinition[] = [
  {
    name: "Well",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{ inputs: [], outputs: [{ name: "Water", value: 2 }] }],
    properties: {},
  },
  {
    name: "Mill",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{ inputs: [{ name: "Wheat", value: 3 }], outputs: [{ name: "Flour", value: 1 }] }],
    properties: {},
  },
  {
    name: "Shrine",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{ inputs: [{ name: "Calm", value: 1 }], outputs: [{ name: "Hapiness", value: 1 }] }],
    properties: {},
  },
  {
    name: "Garden",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{ inputs: [], outputs: [{ name: "Calm", value: 1 }] }],
    properties: {},
  },
  {
    name: "Workshop",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{ inputs: [], outputs: [{ name: "Tools", value: 1 }], pool: true }],
    properties: { poolSize: 2 },
  },
  {
    name: "Monument",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [],
    buildingSize: 2,
    properties: {},
  },
  TEST_HUB_DEFINITION,
];

function emptyLocations(count: number): Location[][] {
  return Array.from({ length: count }, () => [{ properties: {} }]);
}

function sektorWith(buildings: Building[]): Sektor {
  const sektor = new Sektor(emptyLocations(5), testDefinitions, LOCAL_RESOURCES);
  sektor.loadState({ buildings });
  return sektor;
}

describe("operational building count", () => {
  it("counts every building taking in or giving out what can leave the sektor", () => {
    const sektor = sektorWith([
      TEST_HUB,
      { type: "Well", location: { x: 0, y: 0 } },
      { type: "Mill", location: { x: 1, y: 0 } },
    ]);

    expect(sektor.findOperationalBuildingCount()).toEqual(2);
  });

  // The Shrine runs on the Garden's Calm, but both only make what stays in the sektor.
  it("does not count buildings doing nothing but local work", () => {
    const sektor = sektorWith([
      { type: "Garden", location: { x: 0, y: 0 } },
      { type: "Shrine", location: { x: 1, y: 0 } },
    ]);

    expect(sektor.findOperationalBuildingCount()).toEqual(0);
  });

  it("does not count a building disabled for want of a hub", () => {
    const sektor = sektorWith([
      { type: "Mill", location: { x: 0, y: 0 } },
    ]);

    expect(sektor.findOperationalBuildingCount()).toEqual(0);
  });

  it("does not count a starved building", () => {
    const sektor = sektorWith([
      { type: "Shrine", location: { x: 0, y: 0 } },
    ]);

    expect(sektor.findOperationalBuildingCount()).toEqual(0);
  });

  it("counts a building drawing on its pool only once its function is done", () => {
    const sektor = sektorWith([
      { type: "Workshop", location: { x: 0, y: 0 } },
      { type: "Workshop", location: { x: 1, y: 0 }, functionMultipliers: [1] },
    ]);

    expect(sektor.findOperationalBuildingCount()).toEqual(1);
  });

  it("does not count a building for what went into building it", () => {
    const sektor = sektorWith([
      TEST_HUB,
      { type: "Monument", location: { x: 0, y: 0 } },
    ]);

    expect(sektor.findOperationalBuildingCount()).toEqual(0);
  });
});

describe("tradable throughput", () => {
  it("adds up everything taken in and given out which can leave the sektor, what went into building included", () => {
    const sektor = sektorWith([
      TEST_HUB,
      { type: "Well", location: { x: 0, y: 0 } },
      { type: "Mill", location: { x: 1, y: 0 } },
      { type: "Monument", location: { x: 2, y: 0 } },
    ]);

    expect(sektor.findTradableThroughput()).toEqual(8);
  });

  it("leaves out what stays in the sektor", () => {
    const sektor = sektorWith([
      { type: "Garden", location: { x: 0, y: 0 } },
      { type: "Shrine", location: { x: 1, y: 0 } },
    ]);

    expect(sektor.findTradableThroughput()).toEqual(0);
  });

  it("counts a building disabled for want of a hub as running", () => {
    const sektor = sektorWith([
      { type: "Mill", location: { x: 0, y: 0 } },
    ]);

    expect(sektor.findTradableThroughput()).toEqual(4);
  });
});
