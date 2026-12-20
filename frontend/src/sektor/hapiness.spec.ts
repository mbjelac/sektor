import { describe, it, expect } from "vitest";
import { Building, Sektor } from "./Sektor";
import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";

// The local resources of these tests, neither of which can be brought in or sent out: a habitat has
// to be given its Cheer by something standing in the same sektor, and the Hapiness it makes of it
// stays there too.
const LOCAL_RESOURCES = ["Cheer", "Bread", "Hapiness"];

const testDefinitions: BuildingDefinition[] = [
  {
    name: "Habitat",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Cheer", value: 2 }],
      outputs: [{ name: "Hapiness", value: 5 }],
    }],
    properties: {},
  },
  {
    name: "CheerWorks",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: "Cheer", value: 4 }],
    }],
    properties: {},
  },
  {
    name: "SmallCheerWorks",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: "Cheer", value: 2 }],
    }],
    properties: {},
  },
  {
    name: "Almshouse",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Bread", value: 1 }],
      outputs: [{ name: "Hapiness", value: 2 }],
    }],
    properties: {},
  },
  {
    name: "CheerWorkshop",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Cheer", value: 3 }],
      outputs: [{ name: "Work", value: 1 }],
    }],
    properties: {},
  },
  {
    name: "Well",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: "Water", value: 1 }],
    }],
    properties: {},
  },
];

const SEKTOR_SIZE = 5;

function sektorWithBuildings(buildings: Building[]): Sektor {
  const sektor = new Sektor(
    Array.from({ length: SEKTOR_SIZE }, () => Array.from({ length: SEKTOR_SIZE }, () => ({ properties: {} }))),
    testDefinitions,
    LOCAL_RESOURCES,
  );
  sektor.loadState({ buildings });
  return sektor;
}

describe("hapiness", () => {
  it("stands at nothing in a sektor with nothing making it", () => {
    const sektor = sektorWithBuildings([{ type: "Well", location: { x: 0, y: 0 } }]);

    expect(sektor.getSektorState().hapiness).toEqual(0);
  });

  it("stands at nothing in a sektor with nothing in it at all", () => {
    expect(sektorWithBuildings([]).getSektorState().hapiness).toEqual(0);
  });

  it("adds up what every habitat makes while each is given all the Cheer it asks for", () => {
    const sektor = sektorWithBuildings([
      { type: "CheerWorks", location: { x: 0, y: 0 } },
      { type: "Habitat", location: { x: 1, y: 0 } },
      { type: "Habitat", location: { x: 2, y: 0 } },
    ]);

    expect(sektor.getSektorState().hapiness).toEqual(10);
  });

  // The works makes two Cheer where four are asked for, so one habitat goes without and makes
  // nothing of its people at all.
  it("counts nothing from a habitat left without the Cheer it asks for", () => {
    const sektor = sektorWithBuildings([
      { type: "Habitat", location: { x: 0, y: 0 } },
      { type: "Habitat", location: { x: 1, y: 0 } },
    ]);

    expect(sektor.getSektorState().hapiness).toEqual(0);
  });

  it("counts only what the habitats given their Cheer make", () => {
    const sektor = sektorWithBuildings([
      { type: "SmallCheerWorks", location: { x: 0, y: 0 } },
      { type: "Habitat", location: { x: 1, y: 0 } },
      { type: "Habitat", location: { x: 2, y: 0 } },
    ]);

    expect(sektor.getSektorState().hapiness).toEqual(5);
  });

  // Hapiness is local, so none of it leaves the sektor however much of it is made: it is counted
  // where it is made and nowhere else.
  it("sends none of it out of the sektor", () => {
    const sektor = sektorWithBuildings([
      { type: "CheerWorks", location: { x: 0, y: 0 } },
      { type: "Habitat", location: { x: 1, y: 0 } },
    ]);

    const sektorState = sektor.getSektorState();

    expect({ hapiness: sektorState.hapiness, exports: sektorState.exports.map(throughput => throughput.name) })
      .toEqual({ hapiness: 5, exports: [] });
  });
});

describe("possible hapiness", () => {
  it("stands at nothing in a sektor with no habitat", () => {
    const sektor = sektorWithBuildings([{ type: "Well", location: { x: 0, y: 0 } }]);

    expect(sektor.getSektorState().possibleHapiness).toEqual(0);
  });

  it("adds up what every habitat would make, given all it asks for or not", () => {
    const sektor = sektorWithBuildings([
      { type: "SmallCheerWorks", location: { x: 0, y: 0 } },
      { type: "Habitat", location: { x: 1, y: 0 } },
      { type: "Habitat", location: { x: 2, y: 0 } },
      { type: "Almshouse", location: { x: 3, y: 0 } },
    ]);

    expect(sektor.getSektorState().possibleHapiness).toEqual(12);
  });
});

describe("building shortages", () => {
  // The workshop goes without Cheer and the almshouse, a habitat, without Bread, which is not named.
  it("names what a building which is no habitat goes without, and nothing a habitat goes without", () => {
    const sektor = sektorWithBuildings([
      { type: "CheerWorkshop", location: { x: 0, y: 0 } },
      { type: "Almshouse", location: { x: 2, y: 0 } },
    ]);

    expect(sektor.getSektorState().buildingShortages).toEqual(["Cheer"]);
  });

  it("names nothing while every building is given all it asks for", () => {
    const sektor = sektorWithBuildings([
      { type: "CheerWorks", location: { x: 0, y: 0 } },
      { type: "CheerWorkshop", location: { x: 1, y: 0 } },
    ]);

    expect(sektor.getSektorState().buildingShortages).toEqual([]);
  });
});

describe("buildings going without", () => {
  // The SmallCheerWorks gives Cheer enough for the habitat beside it only; the habitat farther away
  // goes without too, but only the workshop is told of.
  it("tells where the buildings which are no habitats going without the resource stand", () => {
    const sektor = sektorWithBuildings([
      { type: "SmallCheerWorks", location: { x: 0, y: 0 } },
      { type: "Habitat", location: { x: 1, y: 0 } },
      { type: "Habitat", location: { x: 4, y: 0 } },
      { type: "CheerWorkshop", location: { x: 5, y: 0 } },
    ]);

    expect({
      withoutCheer: sektor.findBuildingsGoingWithout("Cheer"),
      withoutBread: sektor.findBuildingsGoingWithout("Bread"),
    }).toEqual({
      withoutCheer: [{ x: 5, y: 0 }],
      withoutBread: [],
    });
  });
});

describe("hapiness shortages", () => {
  // A habitat makes 5 Hapiness of 2 Cheer, an almshouse 2 of 1 Bread.
  it("tells what the habitats are going without and how much Hapiness a unit more of it would make", () => {
    const sektor = sektorWithBuildings([
      { type: "Habitat", location: { x: 0, y: 0 } },
      { type: "Almshouse", location: { x: 1, y: 0 } },
    ]);

    expect(sektor.findHapinessShortages()).toEqual([
      { resourceName: "Bread", hapinessPerUnit: 2 },
      { resourceName: "Cheer", hapinessPerUnit: 2.5 },
    ]);
  });

  it("tells nothing while every habitat is given all it asks for", () => {
    const sektor = sektorWithBuildings([
      { type: "CheerWorks", location: { x: 0, y: 0 } },
      { type: "Habitat", location: { x: 1, y: 0 } },
    ]);

    expect(sektor.findHapinessShortages()).toEqual([]);
  });

  it("tells nothing of what a building which is no habitat goes without", () => {
    const sektor = sektorWithBuildings([{ type: "CheerWorkshop", location: { x: 0, y: 0 } }]);

    expect(sektor.findHapinessShortages()).toEqual([]);
  });
});
