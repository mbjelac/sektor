import { LevelDefinition } from "./parseLevels";

// A player may claim another sektor only while they own fewer than the level they are on allows. A
// level once reached is never lost, so neither is what it allows.
export function canClaimSektors(
  levelDefinitions: LevelDefinition[],
  sektorOwnerNames: (string | null)[],
  playerName: string | null,
  playerLevel: number,
): boolean {
  const ownedSektorCount = sektorOwnerNames.filter(sektorOwnerName => sektorOwnerName !== null && sektorOwnerName === playerName).length;
  return ownedSektorCount < allowedSektorCount(levelDefinitions, playerLevel);
}

// A level the table does not name allows what the highest level below it does, and a player below
// every level, one sektor, enough to make a start.
export function allowedSektorCount(levelDefinitions: LevelDefinition[], playerLevel: number): number {
  const reachedLevels = levelDefinitions.filter(levelDefinition => levelDefinition.level <= playerLevel);
  return reachedLevels.length === 0 ? 1 : reachedLevels[reachedLevels.length - 1].sektorAllowance;
}

// What the player still has to score to reach the next level allowing them more sektors than they are
// allowed now. A player on a level no higher one allows more than has nothing to score towards.
export function pointsToNextAllowance(levelDefinitions: LevelDefinition[], playerLevel: number, playerScore: number): number | null {
  const allowedNow = allowedSektorCount(levelDefinitions, playerLevel);
  const nextAllowanceLevel = levelDefinitions.find(levelDefinition =>
    levelDefinition.level > playerLevel && levelDefinition.sektorAllowance > allowedNow);
  if (!nextAllowanceLevel) return null;
  return nextAllowanceLevel.minimumScore - playerScore;
}
