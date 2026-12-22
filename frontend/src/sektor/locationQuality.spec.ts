import { describe, it, expect } from "vitest";
import { locationQualityModifier } from "./locationQuality";
import { BuildingFunction } from "./buildings/parseBuildingDefinitions";

const farmFunctions: BuildingFunction[] = [
  { inputs: [], outputs: [{ name: "Bread", value: 2 }] },
  { inputs: [{ name: "Water", value: 1 }], outputs: [{ name: "Wheat", locationProperty: "soil" }, { name: "Straw", locationProperty: "wind" }] },
];

const heatPlantFunctions: BuildingFunction[] = [
  { inputs: [], outputs: [{ name: "Power", locationProperty: "geothermal" }] },
];

const workshopFunctions: BuildingFunction[] = [
  { inputs: [], outputs: [{ name: "Tools", value: 1 }] },
];

describe("locationQualityModifier", () => {
  it("is the first location property produced by as a part of the most a location can have", () => {
    expect(locationQualityModifier(farmFunctions, { soil: 3, wind: 12 })).toEqual(0.25);
  });

  it("measures geothermal heat against the 36 a location can have of it", () => {
    expect(locationQualityModifier(heatPlantFunctions, { geothermal: 18 })).toEqual(0.5);
  });

  it("takes the location property as pollution has spoiled it", () => {
    expect(locationQualityModifier(farmFunctions, { soil: 12, pollution: 50 })).toEqual(0.5);
  });

  it("is 0 on a location without the property", () => {
    expect(locationQualityModifier(farmFunctions, { wind: 12 })).toEqual(0);
  });

  it("is 1 for a building producing by no location property", () => {
    expect(locationQualityModifier(workshopFunctions, { soil: 3 })).toEqual(1);
  });
});
