import { describe, it, expect } from "vitest";
import { Sektor } from "./Sektor";
import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";

const testDefinitions: BuildingDefinition[] = [
  {
    name: "Farm",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: "Wheat", value: 4 }],
    }],
    properties: {},
  },
  {
    name: "Mill",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Wheat", value: 4 }],
      outputs: [{ name: "Flour", value: 3 }],
    }],
    properties: {},
  },
  {
    name: "SolarFarm",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: "Energy", locationProperty: "insolation" }],
    }],
    properties: {},
  },
  {
    name: "Clinic",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Wheat", value: 1 }, { name: "Care", value: 2 }],
      outputs: [{ name: "Health", value: 1 }],
    }],
    properties: {},
  },
  {
    name: "Bakery",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Wheat", value: 2 }, { name: "Sugar", value: 1 }],
      outputs: [{ name: "Cake", value: 1 }],
    }],
    properties: {},
  },
  {
    name: "Tower",
    renderingCodes: ["box s(1,1,1)"],
    buildingSize: 5,
    buildingFunctions: [{
      inputs: [{ name: "Glass", value: 2 }],
      outputs: [{ name: "View", value: 1 }],
    }],
    properties: {},
  },
];

const farmLocation = { x: 0, y: 0 };
const otherLocation = { x: 0, y: 1 };

function createSektor(): Sektor {
  return new Sektor([[{ properties: { insolation: 0 } }, { properties: { insolation: 0 } }]], testDefinitions, ["Care"]);
}

describe("getBuildingResourceAmounts", () => {
  it("tells what every building takes in and gives out of the resource", () => {
    const sektor = createSektor();
    sektor.createBuilding({ type: "Farm", location: farmLocation });
    sektor.createBuilding({ type: "Mill", location: otherLocation });

    expect(sektor.getBuildingResourceAmounts("Wheat")).toEqual([
      { location: farmLocation, inputAmount: 0, outputAmount: 4, constructionAmount: 0, potentialConsumer: false, potentialProducer: false },
      { location: otherLocation, inputAmount: 4, outputAmount: 0, constructionAmount: 0, potentialConsumer: false, potentialProducer: false },
    ]);
  });

  it("tells nothing given out by an output of a location with none of the property it is named after", () => {
    const sektor = createSektor();
    sektor.createBuilding({ type: "SolarFarm", location: farmLocation });

    expect(sektor.getBuildingResourceAmounts("Energy")).toEqual([
      { location: farmLocation, inputAmount: 0, outputAmount: 0, constructionAmount: 0, potentialConsumer: false, potentialProducer: false },
    ]);
  });

  it("tells nothing taken in by a function starved of a local resource, but that it would take it in", () => {
    const sektor = createSektor();
    sektor.createBuilding({ type: "Farm", location: farmLocation });
    sektor.createBuilding({ type: "Clinic", location: otherLocation });

    expect(sektor.getBuildingResourceAmounts("Wheat")).toEqual([
      { location: farmLocation, inputAmount: 0, outputAmount: 4, constructionAmount: 0, potentialConsumer: false, potentialProducer: false },
      { location: otherLocation, inputAmount: 0, outputAmount: 0, constructionAmount: 0, potentialConsumer: true, potentialProducer: false },
    ]);
  });

  it("tells nothing given out by a function starved of a local resource, but that it would give it out", () => {
    const sektor = createSektor();
    sektor.createBuilding({ type: "Farm", location: farmLocation });
    sektor.createBuilding({ type: "Clinic", location: otherLocation });

    expect(sektor.getBuildingResourceAmounts("Health")).toEqual([
      { location: farmLocation, inputAmount: 0, outputAmount: 0, constructionAmount: 0, potentialConsumer: false, potentialProducer: false },
      { location: otherLocation, inputAmount: 0, outputAmount: 0, constructionAmount: 0, potentialConsumer: false, potentialProducer: true },
    ]);
  });

  it("tells nothing taken in by a building disabled for want of imports, but that it would take it in", () => {
    const sektor = createSektor();
    sektor.createBuilding({ type: "Farm", location: farmLocation });
    sektor.createBuilding({ type: "Bakery", location: otherLocation });

    expect(sektor.getBuildingResourceAmounts("Wheat")).toEqual([
      { location: farmLocation, inputAmount: 0, outputAmount: 4, constructionAmount: 0, potentialConsumer: false, potentialProducer: false },
      { location: otherLocation, inputAmount: 0, outputAmount: 0, constructionAmount: 0, potentialConsumer: true, potentialProducer: false },
    ]);
  });

  it("tells how much Construction a building takes in for its size, even a building disabled for want of imports", () => {
    const sektor = createSektor();
    sektor.createBuilding({ type: "Tower", location: farmLocation });

    expect(sektor.getBuildingResourceAmounts("Construction")).toEqual([
      { location: farmLocation, inputAmount: 0, outputAmount: 0, constructionAmount: 5, potentialConsumer: false, potentialProducer: false },
    ]);
  });
});
