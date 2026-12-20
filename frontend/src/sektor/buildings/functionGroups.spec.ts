import { describe, it, expect } from "vitest";
import { groupFunctionIndexes } from "./functionGroups";

describe("groupFunctionIndexes", () => {
  it("groups unnamed functions under the named function before them", () => {
    expect(groupFunctionIndexes([
      { name: "Essentials" },
      { name: "Wellbeing" },
      {},
      {},
    ])).toEqual([[0], [1, 2, 3]]);
  });

  it("leaves an unnamed function with no named function before it in a group of its own", () => {
    expect(groupFunctionIndexes([
      {},
      { name: "Essentials" },
    ])).toEqual([[0], [1]]);
  });

  it("groups unnamed functions past functions drawing on the pool, never under or of them", () => {
    expect(groupFunctionIndexes([
      { name: "Essentials" },
      { multiplier: 1 },
      { name: "Pots", multiplier: 2 },
      {},
    ])).toEqual([[0, 3], [1], [2]]);
  });
});
