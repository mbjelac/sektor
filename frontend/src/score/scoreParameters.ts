import { ScoreParameters } from "./playerScore";

// What the score is weighed by: building points against Hapiness points. The values are a first
// guess, to be tuned once the game is played.
export const SCORE_PARAMETERS: ScoreParameters = {
  operationalBuildingPoints: 5,
  hapinessPoints: 1,
};
