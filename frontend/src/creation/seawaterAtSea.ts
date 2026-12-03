import { SEA } from "../../../shared/terrain";

// Seawater is laid out over the whole map first, whatever the sektor's biome makes of it, and the
// terrain is reckoned in only afterwards: land, whether ground, rock or river, holds no seawater.
export function seawaterAtSea(seawater: number[][], terrain: number[][]): number[][] {
  return seawater.map((row, x) => row.map((value, z) => terrain[x][z] === SEA ? value : 0));
}
