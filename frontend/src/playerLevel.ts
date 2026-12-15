import levelsMd from "./assets/levels.md?raw";
import testLevelsMd from "./assets/levels.test.md?raw";
import { levelForScore, parseLevels, pointsToLevelAbove as pointsToLevelAboveOf, pointsToNextLevel as pointsToNextLevelOf } from "./parseLevels";
import { canClaimSektors, pointsToNextAllowance as pointsToNextAllowanceOf } from "./sektorAllowance";
import { isTestMode } from "./testMode";

const source = isTestMode ? testLevelsMd : levelsMd;

const levelDefinitions = parseLevels(source.split("\n"));

// Every player starts on the first level of the table, never on a level 0.
export function firstLevel(): number {
  return levelDefinitions[0].level;
}

export function playerLevel(playerScore: number): number {
  return levelForScore(levelDefinitions, playerScore);
}

export function pointsToNextLevel(playerScore: number): number | null {
  return pointsToNextLevelOf(levelDefinitions, playerScore);
}

export function pointsToLevelAbove(playerLevel: number, playerScore: number): number | null {
  return pointsToLevelAboveOf(levelDefinitions, playerLevel, playerScore);
}

export function canClaimMoreSektors(sektorOwnerNames: (string | null)[], playerName: string | null, playerLevel: number): boolean {
  return canClaimSektors(levelDefinitions, sektorOwnerNames, playerName, playerLevel);
}

export function pointsToNextAllowance(playerLevel: number, playerScore: number): number | null {
  return pointsToNextAllowanceOf(levelDefinitions, playerLevel, playerScore);
}
