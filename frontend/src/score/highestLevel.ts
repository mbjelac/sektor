// A level once reached is kept: the player is on the higher of the level reached before and the
// level their score reaches now. A player who never reached a level is on the one their score reaches.
export function highestLevel(reachedLevel: number | null, scoredLevel: number): number {
  return Math.max(reachedLevel ?? scoredLevel, scoredLevel);
}
