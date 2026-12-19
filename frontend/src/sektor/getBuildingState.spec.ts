import { describe, it, expect } from "vitest";
import { IMPORT_EXPORT_RESOURCE, Sektor } from "./Sektor";
import { TEST_HUB, TEST_HUB_DEFINITION } from "./testImportExportHub";
import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";

const testDefinitions: BuildingDefinition[] = [
  {
    name: "Mill",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [
        { name: "Wheat", value: 4 },
        { name: "Energy", value: 2 },
      ],
      outputs: [
        { name: "Flour", value: 3 },
      ],
    }],
    properties: {},
  },
  {
    name: "Farm",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Water", value: 2 }],
      outputs: [{ name: "Wheat", locationProperty: "soil" }],
    }],
    properties: {},
  },
  {
    name: "Orchard",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Water", value: 1 }],
      outputs: [{ name: "Apples", locationProperty: "soil", locationPropertyDivisor: 4 }],
    }],
    properties: {},
  },
];

function createSektor(soil: number = 2): Sektor {
  const sektor = new Sektor([[{ properties: { soil } }]], [...testDefinitions, TEST_HUB_DEFINITION], [IMPORT_EXPORT_RESOURCE]);
  sektor.createBuilding(TEST_HUB);
  return sektor;
}

describe("getBuildingState", () => {
  it("returns null when no building at location", () => {
    const sektor = createSektor();

    expect(sektor.getBuildingState({ x: 0, y: 0 })).toEqual(null);
  });

  it("returns building function and outputs for a placed building", () => {
    const sektor = createSektor();
    sektor.createBuilding({ type: "Mill", location: { x: 0, y: 0 } });

    expect(sektor.getBuildingState({ x: 0, y: 0 })).toEqual({
      buildingFunctions: [{
        buildingFunction: {
          inputs: [
            { name: "Wheat", value: 4 },
            { name: "Energy", value: 2 },
          ],
          outputs: [
            { name: "Flour", value: 3 },
          ],
        },
        outputAmounts: [
          { name: "Flour", value: 3 },
        ],
        starved: false,
        missingInputs: [],
      }],
      disabled: false,
      unusedPool: 0,
    });
  });

  it("returns the location property value as the amount of an output named after it", () => {
    const sektor = createSektor();
    sektor.createBuilding({ type: "Farm", location: { x: 0, y: 0 } });

    expect(sektor.getBuildingState({ x: 0, y: 0 })!.buildingFunctions[0].outputAmounts).toEqual([
      { name: "Wheat", value: 2 },
    ]);
  });

  it("returns the rounded fraction of the location property value as the amount of an output producing that fraction", () => {
    const sektor = createSektor(11);
    sektor.createBuilding({ type: "Orchard", location: { x: 0, y: 0 } });

    expect(sektor.getBuildingState({ x: 0, y: 0 })!.buildingFunctions[0].outputAmounts).toEqual([
      { name: "Apples", value: 3 },
    ]);
  });
});
