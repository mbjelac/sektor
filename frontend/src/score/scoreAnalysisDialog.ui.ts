import { formatNumber } from "../formatNumber";
import { starIcon, trophyIcon } from "../icons";
import { getResourceIcon } from "../resources";
import { getUsername } from "../login/login.api";
import { currentScoreAnalysis, ScoreAnalysis } from "./currentScoreAnalysis";
import { ScoreDirection } from "./scoreDirections";

const DIALOG_ID = "score-analysis-dialog";

// The player asks where they stand by clicking their score or level, and is shown it as the planet's
// sektors stand at that moment. Somebody not logged in has nothing to ask about.
export function showCurrentScoreAnalysisDialog() {
  const playerName = getUsername();
  if (!playerName) return;
  showScoreAnalysisDialog(currentScoreAnalysis(playerName));
}

// Where the player stands and which way to go to raise their score, over the page they asked from:
// their score and level at the top, what they still have to score to climb a level under it, and the
// changes to make, most points first, below that.
function showScoreAnalysisDialog(scoreAnalysis: ScoreAnalysis) {
  // Asking again while it is up leaves the one already there rather than laying a second over it.
  if (document.getElementById(DIALOG_ID)) return;

  const overlay = document.createElement("div");
  overlay.id = "score-analysis-dialog-overlay";
  overlay.className = "dialog-overlay";

  const dialog = document.createElement("div");
  dialog.id = DIALOG_ID;
  dialog.className = "dialog score-analysis-dialog";
  overlay.appendChild(dialog);

  dialog.appendChild(createStanding(scoreAnalysis));
  if (scoreAnalysis.pointsToLevelAbove !== null) {
    dialog.appendChild(createPointsToLevelAbove(scoreAnalysis.pointsToLevelAbove));
  }
  dialog.appendChild(scoreAnalysis.directions.length > 0
    ? createDirectionList(scoreAnalysis.directions)
    : createNoDirections());
  dialog.appendChild(createButtons(() => overlay.remove()));

  document.body.appendChild(overlay);
}

// The score in white and the level in gold, each with the icon it has in the corner of the page.
function createStanding(scoreAnalysis: ScoreAnalysis): HTMLElement {
  const standing = document.createElement("div");
  standing.className = "score-analysis-standing";
  standing.appendChild(createStandingPart("score-analysis-score", starIcon, "Score:", scoreAnalysis.score));
  standing.appendChild(createStandingPart("score-analysis-level", trophyIcon, "Level:", scoreAnalysis.level));
  return standing;
}

function createStandingPart(className: string, icon: string, label: string, value: number): HTMLElement {
  const standingPart = document.createElement("span");
  standingPart.className = className;
  standingPart.innerHTML = icon;
  standingPart.appendChild(document.createTextNode(label));

  const standingValue = document.createElement("b");
  standingValue.textContent = `${value}`;
  standingPart.appendChild(standingValue);

  return standingPart;
}

function createPointsToLevelAbove(pointsToLevelAbove: number): HTMLElement {
  const pointsLine = document.createElement("div");
  pointsLine.className = "score-analysis-points-needed";

  const points = document.createElement("b");
  points.textContent = `${pointsToLevelAbove}`;
  pointsLine.appendChild(points);
  pointsLine.appendChild(document.createTextNode(" points needed for next level."));

  return pointsLine;
}

// All the directions, scrolled through inside the dialog when there are more than it holds.
function createDirectionList(directions: ScoreDirection[]): HTMLElement {
  const directionList = document.createElement("ul");
  directionList.className = "score-analysis-directions";
  for (const direction of directions) {
    directionList.appendChild(createDirectionItem(direction));
  }
  return directionList;
}

// Every direction tells, at its other end, the points it would bring, so that the ranking can be
// checked while the score is being tuned.
function createDirectionItem(direction: ScoreDirection): HTMLElement {
  const directionItem = document.createElement("li");
  directionItem.className = "score-analysis-direction";

  const directionText = document.createElement("span");
  directionText.textContent = directionTextOf(direction);
  directionItem.appendChild(directionText);

  if (direction.kind !== "claimSektor") {
    const directionPoints = document.createElement("span");
    directionPoints.className = "score-analysis-direction-points";
    directionPoints.textContent = formatNumber(direction.points);
    directionItem.appendChild(directionPoints);
  }

  return directionItem;
}

function directionTextOf(direction: ScoreDirection): string {
  switch (direction.kind) {
    case "claimSektor":
      return "Claim a sektor.";
    case "trade":
      return `${direction.change} ${direction.flow} of ${getResourceIcon(direction.resourceName) ?? ""}${direction.resourceName}`;
    case "population":
      return "Increase population";
    case "happiness":
      return "Increase happiness";
  }
}

// A player with sektors whom no change would bring points is told so, rather than shown an empty list.
function createNoDirections(): HTMLElement {
  const noDirections = document.createElement("div");
  noDirections.className = "score-analysis-no-directions";
  noDirections.textContent = "No directions to take!";
  return noDirections;
}

// The way back, in the bottom right corner, after everything there is to read.
function createButtons(onClosed: () => void): HTMLElement {
  const buttons = document.createElement("div");
  buttons.className = "dialog-buttons score-analysis-buttons";

  const closeButton = document.createElement("button");
  closeButton.id = "score-analysis-close-button";
  closeButton.className = "dialog-button";
  closeButton.textContent = "Close";
  closeButton.addEventListener("click", onClosed);
  buttons.appendChild(closeButton);

  return buttons;
}
