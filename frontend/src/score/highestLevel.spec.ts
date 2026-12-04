import { describe, it, expect } from "vitest";
import { highestLevel } from "./highestLevel";

describe("highestLevel", () => {
  it("is the level scored by a player who never reached one before, or reached a lower one, and keeps a higher one reached before", () => {
    expect([
      highestLevel(null, 2),
      highestLevel(1, 3),
      highestLevel(4, 2),
      highestLevel(3, 3),
    ]).toEqual([2, 3, 4, 3]);
  });
});
