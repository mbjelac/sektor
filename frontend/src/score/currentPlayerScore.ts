import { getSektorList, SektorListItem } from "../list/sektorList.api";
import { getSektorSummary, SektorSummary } from "../list/sektorSummary";
import { getNegativeTradableResources, getPositiveTradableResources } from "../resources";
import { playerScore } from "./playerScore";
import { SCORE_PARAMETERS } from "./scoreParameters";
import { CONSTRUCTION_RESOURCE } from "../sektor/Sektor";

// A player's score is worked out anew from every sektor of the planet as it stands stored, whoever
// owns it, as what others bring in and send out says how much the player's own trade is worth. So
// the score follows any sektor changing, not only the player's own. Somebody not logged in has none.
export function currentPlayerScore(playerName: string | null): number | null {
  const sektors = getSektorList();
  return scoreOfPlayer(playerName, sektors, sektors.map(sektor => getSektorSummary(sektor.id)));
}

// Where the summaries of the sektors are at hand already, they are not worked out again.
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
      // Every building stands on Construction brought in, which nothing makes yet.
      freeImportResourceNames: [CONSTRUCTION_RESOURCE],
    },
    SCORE_PARAMETERS,
  );
}
