import { formatNumber } from "../formatNumber";
import { starIcon, trophyIcon } from "../icons";
import { getUsername } from "../login/login.api";
import { getResourceIcon } from "../resources";
import { pointAtResourceWhileHovered } from "../resourceHover.ui";
import { currentScoreAnalysis, ScoreAnalysis } from "./currentScoreAnalysis";
import { directionWording, ScoreDirection } from "./scoreDirections";
import { HapinessShortage } from "../sektor/Sektor";

const PANEL_ID = "score-analysis-panel";

// What shows the panel, the player's score, shows and hides it by itself, so a click on it is not one
// outside the panel.
const TOGGLE_SELECTOR = "#player-score";

// What the habitats of the sektor the player is building in go without. Away from the map no sektor is
// being built in, so nothing is.
let findHapinessShortages: () => HapinessShortage[] = () => [];

export function onHapinessShortagesAsked(hapinessShortagesFinder: () => HapinessShortage[]) {
  findHapinessShortages = hapinessShortagesFinder;
}

// The player asks where they stand by clicking their score, and is shown it as the planet's sektors
// stand at that moment. Clicking it again puts it away. Somebody not logged in has nothing
// to ask about.
export function toggleScoreAnalysisPanel() {
  if (document.getElementById(PANEL_ID)) {
    hideScoreAnalysisPanel();
    return;
  }
  const playerName = getUsername();
  if (!playerName) return;
  showScoreAnalysisPanel(currentScoreAnalysis(playerName, findHapinessShortages()));
}

// Where the player stands and which way to go to raise their score, in the top right corner of the
// page they asked from, which stays in sight around it: their score and level at the top, what they
// still have to score to climb a level under it, and the changes to make, most points first, below
// that. A click anywhere else puts it away.
function showScoreAnalysisPanel(scoreAnalysis: ScoreAnalysis) {
  const panel = document.createElement("div");
  panel.id = PANEL_ID;
  panel.className = "score-analysis-panel";

  panel.appendChild(createStanding(scoreAnalysis));
  if (scoreAnalysis.pointsToLevelAbove !== null) {
    panel.appendChild(createPointsToLevelAbove(scoreAnalysis.pointsToLevelAbove));
  }
  panel.appendChild(scoreAnalysis.directions.length > 0
    ? createDirectionList(scoreAnalysis.directions)
    : createNoDirections());

  document.body.appendChild(panel);
  document.addEventListener("click", hideOnClickOutside);
}

function hideOnClickOutside(event: MouseEvent) {
  const clickedElement = event.target as Element;
  if (clickedElement.closest(`#${PANEL_ID}, ${TOGGLE_SELECTOR}`)) return;
  hideScoreAnalysisPanel();
}

function hideScoreAnalysisPanel() {
  document.getElementById(PANEL_ID)?.remove();
  document.removeEventListener("click", hideOnClickOutside);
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

// All the directions, scrolled through inside the panel when there are more than it holds.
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
  directionText.className = "score-analysis-direction-text";
  directionText.append(...directionTextOf(direction));
  directionItem.appendChild(directionText);

  if (direction.kind !== "claimSektor") {
    const directionPoints = document.createElement("span");
    directionPoints.className = "score-analysis-direction-points";
    directionPoints.textContent = formatNumber(direction.points);
    directionItem.appendChild(directionPoints);
  }

  return directionItem;
}

function directionTextOf(direction: ScoreDirection): (string | Node)[] {
  const wording = directionWording(direction);
  return wording.resourceName === null
    ? [wording.advice]
    : [`${wording.advice} `, createResource(wording.resourceName)];
}

// The resource of a direction is a thing of its own rather than a word of the sentence, so that
// pointing at it marks the buildings moving it on the map, as pointing at it in any other panel does.
function createResource(resourceName: string): HTMLElement {
  const resource = document.createElement("span");
  resource.className = "score-analysis-resource";
  resource.textContent = `${getResourceIcon(resourceName) ?? ""}${resourceName}`;
  pointAtResourceWhileHovered(resource, resourceName);
  return resource;
}

// A player with sektors whom no change would bring points is told so, rather than shown an empty list.
function createNoDirections(): HTMLElement {
  const noDirections = document.createElement("div");
  noDirections.className = "score-analysis-no-directions";
  noDirections.textContent = "No directions to take!";
  return noDirections;
}
