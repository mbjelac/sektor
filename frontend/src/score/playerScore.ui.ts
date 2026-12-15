import { starIcon } from "../icons";
import { toggleScoreAnalysisPanel } from "./scoreAnalysisPanel.ui";

// The player reads their score in the top right corner, behind their mandates and in front of their
// name, a star in front of it, both telling what they are on hovering. It is shown anew whenever it may have changed. Somebody not logged in
// has no score to read.
export function showPlayerScore(score: number | null): void {
  const userDisplay = document.getElementById("user-display");
  if (!userDisplay || score === null) return;

  const playerScore = document.getElementById("player-score") ?? createPlayerScore(userDisplay);
  playerScore.querySelector(".player-score-value")!.textContent = `${score}`;
}

function createPlayerScore(userDisplay: HTMLElement): HTMLElement {
  const playerScore = document.createElement("span");
  playerScore.id = "player-score";
  playerScore.className = "player-score";
  playerScore.dataset.title = "Score";
  playerScore.innerHTML = starIcon;
  playerScore.addEventListener("click", toggleScoreAnalysisPanel);

  const value = document.createElement("span");
  value.className = "player-score-value";
  playerScore.appendChild(value);

  userDisplay.insertBefore(playerScore, userDisplay.querySelector(".user-icon"));
  return playerScore;
}
