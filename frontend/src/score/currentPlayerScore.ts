import { SektorListItem } from "../list/sektorList.api";
import { SektorSummary } from "../list/sektorSummary";
import { getNegativeTradableResources, getPositiveTradableResources } from "../resources";
import { playerScore, ScoredSektor } from "./playerScore";
import { SCORE_PARAMETERS } from "./scoreParameters";

// A player's score is worked out anew from every sektor of the planet as it stands stored, whoever
// owns it, as what others bring in and send out says how much the player's own trade is worth. So
// the score follows any sektor changing, not only the player's own. Somebody not logged in has none.
export function scoreOfPlayer(
  playerName: string | null,
  sektors: SektorListItem[],
  sektorSummaries: SektorSummary[],
): number | null {
  if (!playerName) return null;
  return playerScore(
    playerName,
    scoredSektorsOf(sektors, sektorSummaries),
    {
      positiveResourceNames: getPositiveTradableResources(),
      negativeResourceNames: getNegativeTradableResources(),
    },
    SCORE_PARAMETERS,
  );
}

// A sektor is scored by what it would move were none of its buildings disabled and none of its
// exports cropped, so that what it falls short of and wastes counts against its owner's efficiency.
export function scoredSektorsOf(sektors: SektorListItem[], sektorSummaries: SektorSummary[]): ScoredSektor[] {
  return sektorSummaries.map((sektorSummary, sektorIndex) => ({
    owner: sektors[sektorIndex].owner,
    imports: sektorSummary.uncroppedImports,
    exports: sektorSummary.uncroppedExports,
    tradableThroughput: sektorSummary.tradableThroughput,
    operationalBuildingCount: sektorSummary.operationalBuildingCount,
    hapiness: sektorSummary.hapiness,
  }));
}
