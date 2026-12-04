import { describe, it, expect } from "vitest";
import { parseBiomes } from "./parseBiomes";

describe("parseBiomes", () => {
  it("reads a biome type by its picture and name, and the level it needs, from every line, skipping the others", () => {
    expect(parseBiomes(["🌵 Dunes 1", "", "🍄 Deep Woods 4", "🌵"])).toEqual([
      { biome: "🌵 Dunes", minLevel: 1 },
      { biome: "🍄 Deep Woods", minLevel: 4 },
    ]);
  });
});
