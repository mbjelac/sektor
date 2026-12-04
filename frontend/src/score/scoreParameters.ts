import { ScoreParameters } from "./playerScore";

// How soon a further unit brought in grows costly: the larger, the more units of a resource are
// brought in before one costs more than a unit covering others' needs earns. With the points below,
// that is after 25 units: up to there trading pays, beyond it costs.
const IMPORT_STEEPNESS = 100;

// What the score is weighed by. The values are a first guess, to be tuned once the game is played.
export const SCORE_PARAMETERS: ScoreParameters = {
  coveredExportPoints: 1,
  uncoveredExportPoints: 0.2,
  importPenaltyPoints: 0.4,
  diminishingReturns: Math.sqrt,
  increasingReturns: amount => amount * (1 + amount / IMPORT_STEEPNESS),
};
