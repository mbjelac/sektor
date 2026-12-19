import { describe, it, expect } from "vitest";
import { Building, BuildingLocation, ELECTRIC_RESONANCE_RESOURCE, ELECTRICITY_RESOURCE, IMPORT_EXPORT_RESOURCE, Sektor } from "./Sektor";
import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";

// Every Mill imports 3 Wheat, so it needs 3 of a hub's import capacity to run. Its 1 Flour is an
// export, which never keeps it from running.
const testDefinitions: BuildingDefinition[] = [
  {
    name: "Hub",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: IMPORT_EXPORT_RESOURCE, value: 4 }],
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
  {
    name: "Quarry",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: "Stone", value: 6 }],
    }],
    properties: {},
  },
  {
    name: "Mine",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: "Ore", value: 4 }],
    }],
    properties: {},
  },
  {
    name: "Mill",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: "Wheat", value: 3 }],
      outputs: [{ name: "Flour", value: 1 }],
    }],
    properties: {},
  },
  {
    name: "Resonator",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: ELECTRIC_RESONANCE_RESOURCE, value: 2 }],
    }],
    properties: {},
  },
  {
    name: "Lamp",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [{ name: ELECTRICITY_RESOURCE, value: 2 }],
      outputs: [],
    }],
    properties: {},
  },
  {
    name: "LampMill",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [
        { name: "Wheat", value: 3 },
        { name: ELECTRICITY_RESOURCE, value: 2 },
      ],
      outputs: [{ name: "Flour", value: 1 }],
    }],
    properties: {},
  },
  {
    name: "Dynamo",
    renderingCodes: ["box s(1,1,1)"],
    buildingFunctions: [{
      inputs: [],
      outputs: [{ name: ELECTRICITY_RESOURCE, value: 3 }],
    }],
    properties: {},
  },
];

const SEKTOR_SIZE = 5;

function sektorWithBuildings(buildings: Building[]): Sektor {
  const sektor = new Sektor(
    Array.from({ length: SEKTOR_SIZE }, () => Array.from({ length: SEKTOR_SIZE }, () => ({ properties: {} }))),
    testDefinitions,
    [IMPORT_EXPORT_RESOURCE, ELECTRIC_RESONANCE_RESOURCE],
  );
  sektor.loadState({ buildings });
  return sektor;
}

function importsExportsAndDisabledBuildings(sektor: Sektor): {
  imports: { name: string, value: number }[],
  exports: { name: string, value: number }[],
  disabledBuildings: BuildingLocation[],
  croppedExports: string[],
} {
  const sektorState = sektor.getSektorState();
  return {
    imports: sektorState.imports,
    exports: sektorState.exports,
    disabledBuildings: sektorState.disabledBuildings,
    croppedExports: sektorState.croppedExports,
  };
}

const hubLocation: BuildingLocation = { x: 0, y: 0 };
const otherHubLocation: BuildingLocation = { x: 4, y: 4 };
const nearMillLocation: BuildingLocation = { x: 1, y: 0 };
const farMillLocation: BuildingLocation = { x: 4, y: 3 };
const middleMillLocation: BuildingLocation = { x: 2, y: 2 };
const wellLocation: BuildingLocation = { x: 3, y: 3 };
const quarryLocation: BuildingLocation = { x: 3, y: 0 };
const mineLocation: BuildingLocation = { x: 0, y: 3 };
const otherWellLocation: BuildingLocation = { x: 2, y: 4 };
const resonatorLocation: BuildingLocation = { x: 0, y: 1 };

describe("a sektor without a hub", () => {
  it("disables every importing building, in the order they were built", () => {
    const sektor = sektorWithBuildings([
      { type: "Mill", location: farMillLocation },
      { type: "Mill", location: nearMillLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [],
      exports: [],
      disabledBuildings: [farMillLocation, nearMillLocation],
      croppedExports: [],
    });
  });

  it("wastes every export", () => {
    const sektor = sektorWithBuildings([
      { type: "Well", location: wellLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [],
      exports: [{ name: "Water", value: 0 }],
      disabledBuildings: [],
      croppedExports: ["Water"],
    });
  });
});

describe("a building consuming nothing", () => {
  it("is never disabled, as it needs nothing brought in", () => {
    const sektor = sektorWithBuildings([
      { type: "Well", location: wellLocation },
      { type: "Mill", location: nearMillLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [],
      exports: [{ name: "Water", value: 0 }],
      disabledBuildings: [nearMillLocation],
      croppedExports: ["Water"],
    });
  });
});

describe("a sektor with hubs", () => {
  it("disables and wastes nothing while its imports and its exports each fit through its hubs", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Mill", location: nearMillLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [{ name: "Wheat", value: 3 }],
      exports: [{ name: "Flour", value: 1 }],
      disabledBuildings: [],
      croppedExports: [],
    });
  });

  it("disables the building farthest from the hub, until imports fit through it", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Mill", location: nearMillLocation },
      { type: "Mill", location: farMillLocation },
      { type: "Mill", location: middleMillLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [{ name: "Wheat", value: 3 }],
      exports: [{ name: "Flour", value: 1 }],
      disabledBuildings: [farMillLocation, middleMillLocation],
      croppedExports: [],
    });
  });

  it("measures the distance to the nearest hub and adds up the capacity of all hubs", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Hub", location: otherHubLocation },
      { type: "Mill", location: nearMillLocation },
      { type: "Mill", location: farMillLocation },
      { type: "Mill", location: middleMillLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [{ name: "Wheat", value: 6 }],
      exports: [{ name: "Flour", value: 2 }],
      disabledBuildings: [middleMillLocation],
      croppedExports: [],
    });
  });

  it("disables nothing for exports, however far beyond its hubs they go", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Mill", location: nearMillLocation },
      { type: "Quarry", location: quarryLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [{ name: "Wheat", value: 3 }],
      exports: [{ name: "Flour", value: 0 }, { name: "Stone", value: 4 }],
      disabledBuildings: [],
      croppedExports: ["Flour", "Stone"],
    });
  });

  it("takes 1 from every export in turn, until exports fit through its hubs", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Quarry", location: quarryLocation },
      { type: "Mine", location: mineLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [],
      exports: [{ name: "Stone", value: 3 }, { name: "Ore", value: 1 }],
      disabledBuildings: [],
      croppedExports: ["Stone", "Ore"],
    });
  });

  it("skips an export that has run out, taking the rest from the exports left", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Quarry", location: quarryLocation },
      { type: "Well", location: wellLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [],
      exports: [{ name: "Stone", value: 4 }, { name: "Water", value: 0 }],
      disabledBuildings: [],
      croppedExports: ["Stone", "Water"],
    });
  });

  it("stops taking in the middle of a turn, once exports fit through its hubs", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Hub", location: otherHubLocation },
      { type: "Well", location: wellLocation },
      { type: "Well", location: otherWellLocation },
      { type: "Quarry", location: quarryLocation },
      { type: "Mine", location: mineLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [],
      exports: [{ name: "Water", value: 0 }, { name: "Stone", value: 5 }, { name: "Ore", value: 3 }],
      disabledBuildings: [],
      croppedExports: ["Water", "Stone", "Ore"],
    });
  });
});

describe("a sektor's electricity", () => {
  it("is not imported through its hubs, so an electricity importing building is disabled without a resonator", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Lamp", location: nearMillLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [],
      exports: [],
      disabledBuildings: [nearMillLocation],
      croppedExports: [],
    });
  });

  it("is imported through its resonators, disabling the building farthest from one until imports fit", () => {
    const sektor = sektorWithBuildings([
      { type: "Resonator", location: hubLocation },
      { type: "Lamp", location: nearMillLocation },
      { type: "Lamp", location: farMillLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [{ name: ELECTRICITY_RESOURCE, value: 2 }],
      exports: [],
      disabledBuildings: [farMillLocation],
      croppedExports: [],
    });
  });

  it("leaves a building importing anything else running while its resonators fall short", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Mill", location: farMillLocation },
      { type: "Lamp", location: nearMillLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [{ name: "Wheat", value: 3 }],
      exports: [{ name: "Flour", value: 1 }],
      disabledBuildings: [nearMillLocation],
      croppedExports: [],
    });
  });

  it("is exported through its resonators only, cropped to what they carry", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Resonator", location: otherHubLocation },
      { type: "Dynamo", location: wellLocation },
      { type: "Quarry", location: quarryLocation },
    ]);

    expect(importsExportsAndDisabledBuildings(sektor)).toEqual({
      imports: [],
      exports: [{ name: ELECTRICITY_RESOURCE, value: 2 }, { name: "Stone", value: 4 }],
      disabledBuildings: [],
      croppedExports: [ELECTRICITY_RESOURCE, "Stone"],
    });
  });

  it("is told apart from everything else in the capacity of hubs and resonators", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Resonator", location: otherHubLocation },
    ]);
    const sektorState = sektor.getSektorState();

    expect({
      importExportCapacity: sektorState.importExportCapacity,
      electricResonanceCapacity: sektorState.electricResonanceCapacity,
    }).toEqual({
      importExportCapacity: 4,
      electricResonanceCapacity: 2,
    });
  });
});

describe("a sektor's uncropped imports and exports", () => {
  it("are what it would import and export were nothing disabled or cropped", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Mill", location: nearMillLocation },
      { type: "Mill", location: farMillLocation },
      { type: "Quarry", location: quarryLocation },
    ]);
    const sektorState = sektor.getSektorState();

    expect({
      imports: sektorState.imports,
      uncroppedImports: sektorState.uncroppedImports,
      exports: sektorState.exports,
      uncroppedExports: sektorState.uncroppedExports,
    }).toEqual({
      imports: [{ name: "Wheat", value: 3 }],
      uncroppedImports: [{ name: "Wheat", value: 6 }],
      exports: [{ name: "Flour", value: 0 }, { name: "Stone", value: 4 }],
      uncroppedExports: [{ name: "Flour", value: 1 }, { name: "Stone", value: 6 }],
    });
  });
});

describe("a sektor's wasted export amount", () => {
  it("is how much its exports were cropped by altogether, not how many exports were cropped", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Quarry", location: quarryLocation },
      { type: "Mine", location: mineLocation },
    ]);

    expect(sektor.getSektorState().wastedExportAmount).toEqual(6);
  });
});

describe("a disabled building", () => {
  it("is told apart from a running one by its building state", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Mill", location: nearMillLocation },
      { type: "Mill", location: farMillLocation },
    ]);

    expect({
      nearMill: sektor.getBuildingState(nearMillLocation)!.disabled,
      farMill: sektor.getBuildingState(farMillLocation)!.disabled,
    }).toEqual({
      nearMill: false,
      farMill: true,
    });
  });

  it("is missing the imports its hubs cannot carry", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Mill", location: nearMillLocation },
      { type: "Mill", location: farMillLocation },
    ]);

    expect(sektor.getBuildingState(farMillLocation)!.buildingFunctions.map(functionState => functionState.missingInputs))
      .toEqual([["Wheat"]]);
  });

  it("is missing the electricity its resonators cannot carry, but not what its hubs can", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Resonator", location: resonatorLocation },
      { type: "Lamp", location: nearMillLocation },
      { type: "LampMill", location: farMillLocation },
    ]);

    expect(sektor.getBuildingState(farMillLocation)!.buildingFunctions.map(functionState => functionState.missingInputs))
      .toEqual([[ELECTRICITY_RESOURCE]]);
  });

  it("is missing nothing while it runs", () => {
    const sektor = sektorWithBuildings([
      { type: "Hub", location: hubLocation },
      { type: "Mill", location: nearMillLocation },
    ]);

    expect(sektor.getBuildingState(nearMillLocation)!.buildingFunctions.map(functionState => functionState.missingInputs))
      .toEqual([[]]);
  });
});
