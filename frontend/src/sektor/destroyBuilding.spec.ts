import { describe, it, expect } from "vitest";
import { IMPORT_EXPORT_RESOURCE, Sektor } from "./Sektor";
import { TEST_HUB, TEST_HUB_DEFINITION } from "./testImportExportHub";
import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";
import { ELEVATION, GROUND } from "../../../shared/terrain";

const testDefinitions: BuildingDefinition[] = [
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
    name: "Farm",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Water", value: 2 }],
      outputs: [{ name: "Wheat", value: 5 }],
    }],
    properties: {},
  },
];

function createSektor(): Sektor {
  return new Sektor([[{ properties: { soil: 1.0 } }]], [...testDefinitions, TEST_HUB_DEFINITION], [IMPORT_EXPORT_RESOURCE]);
}

// A sektor of two squares, the second of them rock.
const ELEVATION_LOCATION = { x: 1, y: 0 };

function createSektorWithElevation(): Sektor {
  return new Sektor([[{ properties: { soil: 1.0 } }]], testDefinitions, [], [[GROUND], [ELEVATION]]);
}

describe("destroyBuilding", () => {
  it("fails when no building at location", () => {
    const sektor = createSektor();

    const result = sektor.destroyBuilding({ x: 0, y: 0 });

    expect(result).toEqual({ success: false, error: "locationEmpty" });
  });

  it("does not destroy a square of rock", () => {
    const sektor = createSektorWithElevation();

    const result = sektor.destroyBuilding(ELEVATION_LOCATION);

    expect(result).toEqual({ success: false, error: "canNotDestroyElevations" });
  });

  it("removes the building", () => {
    const sektor = createSektor();
    sektor.loadState({
      buildings: [
        { type: "Mill", location: { x: 0, y: 0 } },
        { type: "Farm", location: { x: 1, y: 0 } },
      ],
    });

    const result = sektor.destroyBuilding({ x: 0, y: 0 });

    expect({
      result,
      destroyedBuildingState: sektor.getBuildingState({ x: 0, y: 0 }),
      remainingBuildings: sektor.getState().buildings,
    }).toEqual({
      result: { success: true },
      destroyedBuildingState: null,
      remainingBuildings: [{ type: "Farm", location: { x: 1, y: 0 } }],
    });
  });

  it("removes the destroyed building's inputs and outputs from imports and exports", () => {
    const sektor = createSektor();
    sektor.loadState({
      buildings: [
        { type: "Mill", location: { x: 0, y: 0 } },
        { type: "Farm", location: { x: 1, y: 0 } },
        TEST_HUB,
      ],
    });

    sektor.destroyBuilding({ x: 0, y: 0 });

    expect(sektor.getSektorState()).toEqual({
      imports: [
        { name: "Water", value: 2 },
      ],
      exports: [
        { name: "Wheat", value: 5 },
      ],
      hapiness: 0,
      possibleHapiness: 0,
      ecosystemSupport: 0,
      habitatShortages: [],
      buildingShortages: [],
      starvedFunctions: [],
      disabledBuildings: [],
      croppedExports: [],
      wastedExportAmount: 0,
      uncroppedImports: [
        { name: "Water", value: 2 },
      ],
      uncroppedExports: [
        { name: "Wheat", value: 5 },
      ],
      importExportCapacity: 100,
      electricResonanceCapacity: 0,
    });
  });
});
