import { firstLevel, playerLevel } from "../playerLevel";
import { getReachedLevel, saveReachedLevel } from "./reachedLevels.api";
import { highestLevel } from "./highestLevel";

// A player is on the highest level they have ever reached. Their score goes up and down with what
// others do, but a level once reached is never lost, so that nothing it unlocked is ever locked
// again. The level the score reaches is told by the score as rounded, the one the player sees.
// Somebody not logged in has no level.
export function reachLevel(playerName: string | null, score: number | null): number | null {
  if (!playerName || score === null) return null;
  const level = highestLevel(getReachedLevel(playerName), playerLevel(score));
  saveReachedLevel(playerName, level);
  return level;
}

// What a player has unlocked goes by the level they are on: the highest they ever reached, or the first
// level for a player who never reached one, as one new to the planet, or somebody not logged in.
export function levelOf(playerName: string | null): number {
  const reachedLevel = playerName ? getReachedLevel(playerName) : null;
  return reachedLevel ?? firstLevel();
}
