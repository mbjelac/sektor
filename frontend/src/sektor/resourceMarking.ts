import { formatNumber } from "../formatNumber";
import { BuildingResourceAmounts } from "./Sektor";

// How a building is marked while a resource is pointed at: as taking it in or as making it, with a
// label telling how much, or with none where it moves none of it.
export interface ResourceMarking {
  kind: "consumer" | "producer";
  label: string | null;
}

// A building doing both with the same resource is marked as taking it in: what a sektor is short of
// is the more pressing of the two to find. The Construction a building takes in for its size is
// taken in like any other, so it is counted together with what its functions take in. A building
// whose stopped function would take the resource in or give it out is marked all the same, but
// without a label, as it moves none of it. A building doing nothing with the resource is not marked.
export function resourceMarkingOf(buildingResourceAmounts: BuildingResourceAmounts, resourceIcon: string): ResourceMarking | null {
  const takenInAmount = buildingResourceAmounts.inputAmount + buildingResourceAmounts.constructionAmount;
  if (takenInAmount > 0) return { kind: "consumer", label: `${resourceIcon} -${formatNumber(takenInAmount)}` };
  if (buildingResourceAmounts.outputAmount > 0) return { kind: "producer", label: `${resourceIcon} +${formatNumber(buildingResourceAmounts.outputAmount)}` };
  if (buildingResourceAmounts.potentialConsumer) return { kind: "consumer", label: null };
  if (buildingResourceAmounts.potentialProducer) return { kind: "producer", label: null };
  return null;
}
