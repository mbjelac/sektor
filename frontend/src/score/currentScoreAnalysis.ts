import { getSektorList, SektorListItem } from "../list/sektorList.api";
import { getSektorSummary, SektorSummary } from "../list/sektorSummary";
import { getNegativeTradableResources, getPositiveTradableResources } from "../resources";
import { getAvailableBuildings } from "../sektor/buildings/availableBuildings";
import { BuildingDefinition } from "../sektor/buildings/parseBuildingDefinitions";
import { HapinessShortage } from "../sektor/Sektor";
import { pointsToLevelAbove } from "../playerLevel";
import { scoreOfPlayer } from "./currentPlayerScore";
import { levelOf } from "./reachLevel";
import { AvailableResources, ScoreDirection, scoreDirections } from "./scoreDirections";
import { SCORE_PARAMETERS } from "./scoreParameters";

// Where the player stands and which way to go from there: their score, the level they are on, what
// they still have to score to climb above it, and the changes which would raise their score.
export interface ScoreAnalysis {
  score: number;
  level: number;
  pointsToLevelAbove: number | null;
  directions: ScoreDirection[];
}

// Worked out from every sektor of the planet as it stands stored, as the score itself is. Hapiness is
// made of local resources, which are seen to in one sektor at a time, so what to see to for more of it
// is told only of the sektor the player is building in, if any.
export function currentScoreAnalysis(playerName: string, hapinessShortages: HapinessShortage[]): ScoreAnalysis {
  const sektors = getSektorList();
  const sektorSummaries = sektors.map(sektor => getSektorSummary(sektor.id));
  const score = scoreOfPlayer(playerName, sektors, sektorSummaries)!;
  const level = levelOf(playerName);

  return {
    score,
    level,
    pointsToLevelAbove: pointsToLevelAbove(level, score),
    directions: scoreDirectionsOf(playerName, sektors, sektorSummaries, hapinessShortages),
  };
}

// Where the summaries of the sektors are at hand already, they are not worked out again. What the
// habitats go without is that of the sektor the player is building in, if any.
export function scoreDirectionsOf(
  playerName: string,
  sektors: SektorListItem[],
  sektorSummaries: SektorSummary[],
  hapinessShortages: HapinessShortage[],
): ScoreDirection[] {
  return scoreDirections(
    playerName,
    sektorSummaries.map((sektorSummary, sektorIndex) => ({ ...sektorSummary, owner: sektors[sektorIndex].owner })),
    { positiveResourceNames: getPositiveTradableResources(), negativeResourceNames: getNegativeTradableResources() },
    SCORE_PARAMETERS,
    availableResourcesOf(getAvailableBuildings(playerName)),
    hapinessShortages,
  );
}

// What the buildings the player can put up make and take in, any of their functions.
function availableResourcesOf(availableBuildings: BuildingDefinition[]): AvailableResources {
  const buildingFunctions = availableBuildings.flatMap(building => building.buildingFunctions);
  return {
    outputResourceNames: buildingFunctions.flatMap(buildingFunction => buildingFunction.outputs.map(output => output.name)),
    inputResourceNames: buildingFunctions.flatMap(buildingFunction => buildingFunction.inputs.map(input => input.name)),
  };
}
