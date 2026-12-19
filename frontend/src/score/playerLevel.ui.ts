import { trophyIcon } from "../icons";
import { showLevelPanel } from "../sektor/levelPanel.ui";

// The player reads the level they are on in the top right corner, behind their score and in front of
// their name, in gold, a trophy in front of it, both telling what they are on hovering. It is shown anew whenever it may have changed.
// Clicking either shows the level panel, open on the level they are on. Somebody not logged in has no
// level to read.
export function showPlayerLevel(level: number | null): void {
  const userDisplay = document.getElementById("user-display");
  if (!userDisplay || level === null) return;

  const playerLevel = document.getElementById("player-level") ?? createPlayerLevel(userDisplay);
  playerLevel.dataset.level = `${level}`;
  playerLevel.querySelector(".player-level-value")!.textContent = `${level}`;
}

function createPlayerLevel(userDisplay: HTMLElement): HTMLElement {
  const playerLevel = document.createElement("span");
  playerLevel.id = "player-level";
  playerLevel.className = "player-level";
  playerLevel.dataset.title = "Level";
  playerLevel.innerHTML = trophyIcon;
  playerLevel.addEventListener("click", () => showLevelPanel(Number(playerLevel.dataset.level)));

  const value = document.createElement("span");
  value.className = "player-level-value";
  playerLevel.appendChild(value);

  userDisplay.insertBefore(playerLevel, userDisplay.querySelector(".user-icon"));
  return playerLevel;
}
