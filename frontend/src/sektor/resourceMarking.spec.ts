import { describe, it, expect } from "vitest";
import { BuildingResourceAmounts } from "./Sektor";
import { resourceMarkingOf } from "./resourceMarking";

function amountsOf(amounts: Partial<BuildingResourceAmounts>): BuildingResourceAmounts {
  return {
    location: { x: 0, y: 0 },
    inputAmount: 0,
    outputAmount: 0,
    constructionAmount: 0,
    potentialConsumer: false,
    potentialProducer: false,
    ...amounts,
  };
}

describe("resourceMarkingOf", () => {
  it("marks what a building takes in and gives out with its amount, and what a stopped function would without one", () => {
    expect([
      amountsOf({ inputAmount: 2 }),
      amountsOf({ inputAmount: 1, constructionAmount: 3 }),
      amountsOf({ outputAmount: 4 }),
      amountsOf({ inputAmount: 1, outputAmount: 4 }),
      amountsOf({ potentialConsumer: true }),
      amountsOf({ potentialProducer: true }),
      amountsOf({ outputAmount: 4, potentialConsumer: true }),
      amountsOf({}),
    ].map(amounts => resourceMarkingOf(amounts, "🌾"))).toEqual([
      { kind: "consumer", label: "🌾 -2" },
      { kind: "consumer", label: "🌾 -4" },
      { kind: "producer", label: "🌾 +4" },
      { kind: "consumer", label: "🌾 -1" },
      { kind: "consumer", label: null },
      { kind: "producer", label: null },
      { kind: "producer", label: "🌾 +4" },
      null,
    ]);
  });
});
