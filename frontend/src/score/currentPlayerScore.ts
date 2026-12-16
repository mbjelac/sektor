import { SektorListItem } from "../list/sektorList.api";
import { SektorSummary } from "../list/sektorSummary";
import { getNegativeTradableResources, getPositiveTradableResources } from "../resources";
import { playerScore } from "./playerScore";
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
    sektorSummaries.map((sektorSummary, sektorIndex) => ({ ...sektorSummary, owner: sektors[sektorIndex].owner })),
    {
      positiveResourceNames: getPositiveTradableResources(),
      negativeResourceNames: getNegativeTradableResources(),
    },
    SCORE_PARAMETERS,
  );
}
