import { getSektorList, keepOnlySektorsOwnedBy } from "./sektorList.api";
import { deleteSektorDataExcept } from "../sektor/sektor.api";
import { stopCreatingSektors } from "../creation/sektorCreation";
import { clearMandates } from "../mandates/mandates.api";
import { clearReachedLevels } from "../score/reachedLevels.api";

// The player whose sektors outlive a purge, with all that stands in them.
export const PURGE_SPARED_PLAYER = "Jinn🐞";

// Wipes every sektor and mandate there is, and the levels players reached with them, for when the ones lying about are of no more use. The page is loaded
// anew afterwards, so that nothing left over from the sektors which were is still to be seen.
export function showPurgeButton(): void {
  const purgeButton = document.createElement("button");
  purgeButton.id = "purge-button";
  purgeButton.textContent = "PURGE";
  purgeButton.addEventListener("click", () => {
    purgeSektors();
    window.location.reload();
  });

  document.body.appendChild(purgeButton);
}

// The making of sektors is stopped first, so that none is made in between the emptying of the list
// and the throwing away of what the sektors were. What a sektor was owned by and called
// goes with its entry in the list, so the next sektor to be given a number already used comes up
// unclaimed. Mandates are numbered from 1 again once they are all gone. The spared player's sektors
// stay in the list and keep their data.
function purgeSektors(): void {
  stopCreatingSektors();
  const sparedSektorIds = getSektorList()
    .filter(sektor => sektor.owner === PURGE_SPARED_PLAYER)
    .map(sektor => sektor.id);
  keepOnlySektorsOwnedBy(PURGE_SPARED_PLAYER);
  deleteSektorDataExcept(sparedSektorIds);
  clearMandates();
  clearReachedLevels();
}
