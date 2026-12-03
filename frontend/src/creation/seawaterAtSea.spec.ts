import { describe, it, expect } from "vitest";
import { seawaterAtSea } from "./seawaterAtSea";
import { ELEVATION, GROUND, RIVER_FROM_WEST, SEA } from "../../../shared/terrain";

const _ = GROUND;
const S = SEA;
const E = ELEVATION;
const R = RIVER_FROM_WEST;

// The terrain and the seawater are read column first: [x][z].
describe("seawaterAtSea", () => {
  it("keeps the seawater of the sea and leaves ground, rock and river dry", () => {
    const terrain = [
      [S, _],
      [E, R],
    ];
    const seawater = [
      [5, 6],
      [7, 8],
    ];

    expect(seawaterAtSea(seawater, terrain)).toEqual([
      [5, 0],
      [0, 0],
    ]);
  });
});
