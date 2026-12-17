import { describe, it, expect } from "vitest";
import { IMPORT_EXPORT_RESOURCE, Sektor } from "./Sektor";
import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";
import { TEST_HUB, TEST_HUB_DEFINITION } from "./testImportExportHub";

const testDefinitions: BuildingDefinition[] = [
  {
    name: "Well",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [
        { name: "Energy", value: 8 },
        { name: "Work", value: 3 },
      ],
      outputs: [
        { name: "Water", value: 4 },
      ],
    }],
    properties: {},
  },
  {
    name: "Farm",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [
        { name: "Water", value: 3 },
        { name: "Energy", value: 1 },
        { name: "Work", value: 5 },
      ],
      outputs: [
        { name: "Food", value: 5 },
      ],
    }],
    properties: {},
  },
];

describe("getSektorState", () => {
  it("returns empty imports and exports when there are no buildings", () => {
    const sektor = new Sektor([[{ properties: { soil: 1.0 } }]], [...testDefinitions, TEST_HUB_DEFINITION], [IMPORT_EXPORT_RESOURCE]);

    const result = sektor.getSektorState();

    expect(result).toEqual({
      imports: [],
      exports: [],
      hapiness: 0,
      possibleHapiness: 0,
      ecosystemSupport: 0,
      habitatShortages: [],
      buildingShortages: [],
      starvedFunctions: [],
      disabledBuildings: [],
      croppedExports: [],
      wastedExportAmount: 0,
      uncroppedImports: [],
      uncroppedExports: [],
      importExportCapacity: 0,
      electricResonanceCapacity: 0,
    });
  });

  it("returns imports and exports for a single building", () => {
    const sektor = new Sektor([[{ properties: { soil: 1.0 } }]], [...testDefinitions, TEST_HUB_DEFINITION], [IMPORT_EXPORT_RESOURCE]);
    sektor.loadState({ buildings: [{ type: "Well", location: { x: 0, y: 0 } }, TEST_HUB] });

    const result = sektor.getSektorState();

    expect(result).toEqual({
      imports: [
        { name: "Energy", value: 8 },
        { name: "Work", value: 3 },
      ],
      exports: [
        { name: "Water", value: 4 },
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
        { name: "Energy", value: 8 },
        { name: "Work", value: 3 },
      ],
      uncroppedExports: [
        { name: "Water", value: 4 },
      ],
      importExportCapacity: 100,
      electricResonanceCapacity: 0,
    });
  });

  it("aggregates imports and exports by resource name across buildings", () => {
    const sektor = new Sektor([[{ properties: { soil: 1.0 } }]], [...testDefinitions, TEST_HUB_DEFINITION], [IMPORT_EXPORT_RESOURCE]);
    sektor.loadState({
      buildings: [
        { type: "Well", location: { x: 0, y: 0 } },
        { type: "Farm", location: { x: 1, y: 0 } },
        TEST_HUB,
      ],
    });

    const result = sektor.getSektorState();

    expect(result).toEqual({
      imports: [
        { name: "Energy", value: 9 },
        { name: "Work", value: 8 },
        { name: "Water", value: 0 },
      ],
      exports: [
        { name: "Water", value: 1 },
        { name: "Food", value: 5 },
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
        { name: "Energy", value: 9 },
        { name: "Work", value: 8 },
        { name: "Water", value: 0 },
      ],
      uncroppedExports: [
        { name: "Water", value: 1 },
        { name: "Food", value: 5 },
      ],
      importExportCapacity: 100,
      electricResonanceCapacity: 0,
    });
  });
});

const poolDefinitions: BuildingDefinition[] = [
  {
    name: "Consumer",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Water", value: 5 }],
      outputs: [],
    }],
    properties: {},
  },
  {
    name: "Producer",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: "Water", value: 7 }],
    }],
    properties: {},
  },
  {
    name: "BigProducer",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: "Water", value: 10 }],
    }],
    properties: {},
  },
];

describe("resource pool", () => {
  it("imports the amount by which inputs exceed outputs", () => {
    const sektor = new Sektor([[{ properties: {} }]], [...poolDefinitions, TEST_HUB_DEFINITION], [IMPORT_EXPORT_RESOURCE]);
    sektor.loadState({
      buildings: [
        { type: "Consumer", location: { x: 0, y: 0 } },
        { type: "Consumer", location: { x: 1, y: 0 } },
        { type: "Producer", location: { x: 2, y: 0 } },
        TEST_HUB,
      ],
    });

    expect({
      imports: sektor.getSektorState().imports,
      exports: sektor.getSektorState().exports,
    }).toEqual({
      imports: [{ name: "Water", value: 3 }],
      exports: [{ name: "Water", value: 0 }],
    });
  });

  it("exports the amount by which outputs exceed inputs", () => {
    const sektor = new Sektor([[{ properties: {} }]], [...poolDefinitions, TEST_HUB_DEFINITION], [IMPORT_EXPORT_RESOURCE]);
    sektor.loadState({
      buildings: [
        { type: "Consumer", location: { x: 0, y: 0 } },
        { type: "Producer", location: { x: 1, y: 0 } },
        TEST_HUB,
      ],
    });

    expect({
      imports: sektor.getSektorState().imports,
      exports: sektor.getSektorState().exports,
    }).toEqual({
      imports: [{ name: "Water", value: 0 }],
      exports: [{ name: "Water", value: 2 }],
    });
  });

  it("neither imports nor exports when outputs equal inputs", () => {
    const sektor = new Sektor([[{ properties: {} }]], [...poolDefinitions, TEST_HUB_DEFINITION], [IMPORT_EXPORT_RESOURCE]);
    sektor.loadState({
      buildings: [
        { type: "Consumer", location: { x: 0, y: 0 } },
        { type: "Consumer", location: { x: 1, y: 0 } },
        { type: "BigProducer", location: { x: 2, y: 0 } },
        TEST_HUB,
      ],
    });

    expect({
      imports: sektor.getSektorState().imports,
      exports: sektor.getSektorState().exports,
    }).toEqual({
      imports: [{ name: "Water", value: 0 }],
      exports: [{ name: "Water", value: 0 }],
    });
  });

  it("exports the freed amount when a consuming building is destroyed", () => {
    const sektor = new Sektor([[{ properties: {} }]], [...poolDefinitions, TEST_HUB_DEFINITION], [IMPORT_EXPORT_RESOURCE]);
    sektor.loadState({
      buildings: [
        { type: "Consumer", location: { x: 0, y: 0 } },
        { type: "Consumer", location: { x: 1, y: 0 } },
        { type: "BigProducer", location: { x: 2, y: 0 } },
        TEST_HUB,
      ],
    });

    sektor.destroyBuilding({ x: 1, y: 0 });

    expect({
      imports: sektor.getSektorState().imports,
      exports: sektor.getSektorState().exports,
    }).toEqual({
      imports: [{ name: "Water", value: 0 }],
      exports: [{ name: "Water", value: 5 }],
    });
  });
});

const locationPropertyDefinitions: BuildingDefinition[] = [
  {
    name: "SolarFarm",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [
        { name: "Work", value: 2 },
      ],
      outputs: [
        { name: "Energy", locationProperty: "insolation" },
      ],
    }],
    properties: {},
  },
  {
    name: "Mine",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [
        { name: "Energy", value: 3 },
      ],
      outputs: [
        { name: "Ore", value: 5 },
      ],
    }],
    properties: {},
  },
];

describe("outputs named after a location property", () => {
  it("produces the location property value as the output amount", () => {
    const sektor = new Sektor(
      [[{ properties: { insolation: 3 } }]],
      [...locationPropertyDefinitions, TEST_HUB_DEFINITION],
      [IMPORT_EXPORT_RESOURCE],
    );
    sektor.loadState({ buildings: [{ type: "SolarFarm", location: { x: 0, y: 0 } }, TEST_HUB] });

    expect(sektor.getSektorState().exports).toEqual([
      { name: "Energy", value: 3 },
    ]);
  });

  it("produces nothing where the location has none of the property", () => {
    const sektor = new Sektor(
      [[{ properties: { insolation: 0 } }]],
      [...locationPropertyDefinitions, TEST_HUB_DEFINITION],
      [IMPORT_EXPORT_RESOURCE],
    );
    sektor.loadState({ buildings: [{ type: "SolarFarm", location: { x: 0, y: 0 } }, TEST_HUB] });

    expect(sektor.getSektorState().exports).toEqual([
      { name: "Energy", value: 0 },
    ]);
  });

  it("produces the written amount when the output names no location property", () => {
    const sektor = new Sektor(
      [[{ properties: { insolation: 3 } }]],
      [...locationPropertyDefinitions, TEST_HUB_DEFINITION],
      [IMPORT_EXPORT_RESOURCE],
    );
    sektor.loadState({ buildings: [{ type: "Mine", location: { x: 0, y: 0 } }, TEST_HUB] });

    expect(sektor.getSektorState().exports).toEqual([
      { name: "Ore", value: 5 },
    ]);
  });

  it("pools the produced amount with the other buildings' inputs and outputs", () => {
    const sektor = new Sektor(
      [[{ properties: { insolation: 4 } }, { properties: { insolation: 4 } }]],
      [...locationPropertyDefinitions, TEST_HUB_DEFINITION],
      [IMPORT_EXPORT_RESOURCE],
    );
    sektor.loadState({
      buildings: [
        { type: "SolarFarm", location: { x: 0, y: 0 } },
        { type: "Mine", location: { x: 0, y: 1 } },
        TEST_HUB,
      ],
    });

    expect(sektor.getSektorState()).toEqual({
      imports: [
        { name: "Work", value: 2 },
        { name: "Energy", value: 0 },
      ],
      exports: [
        { name: "Energy", value: 1 },
        { name: "Ore", value: 5 },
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
        { name: "Work", value: 2 },
        { name: "Energy", value: 0 },
      ],
      uncroppedExports: [
        { name: "Energy", value: 1 },
        { name: "Ore", value: 5 },
      ],
      importExportCapacity: 100,
      electricResonanceCapacity: 0,
    });
  });
});
