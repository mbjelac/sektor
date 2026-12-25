import { resourceNameText } from "./throughputDisplay.ui";
import { pointAtResourceWhileHovered } from "./resourceHover.ui";
import { checkBadgeIcon, eyeIcon } from "./icons";
import { selectProperty } from "./sektor/propertyToggler.ui";
import { POLLUTION_PROPERTY } from "./sektor/pollution";
import { selectBuildingTag } from "./sektor/buildingToolbar.ui";
import { Mandate } from "./mandates/mandates.api";
import { createCriterionAbbreviation } from "./mandates/criterionAbbreviation.ui";
import { showMandateDetailsDialog } from "./mandates/mandateDialog.ui";
import { getPlayerSektors } from "./mandates/playerSektors";
import { PlayerSektor } from "./mandates/sektorsMovingResource";
import { mandateCategory } from "./mandates/mandateCategory";
import { directionWording, ScoreDirection } from "./score/scoreDirections";

// A message either tells the player something worth knowing or warns them of something they are
// doing, and says which it is before it says anything else. A mandate still to be done is a kind of
// its own, told apart by its colour and its badge rather than by anything said in front of it. A
// direction to raise the score is worth knowing too, told apart from the rest by its colour.
type MessageKind = "information" | "warning" | "mandate" | "direction";

const MESSAGE_EMOJI: Record<MessageKind, string | null> = {
  information: "\u2139\ufe0f",
  warning: "\u26a0\ufe0f",
  mandate: null,
  direction: "\u2139\ufe0f",
};

// What the player is warned of is read first, then what they still have to do, and last which way
// to go.
const MESSAGE_KIND_ORDER: MessageKind[] = ["warning", "information", "mandate", "direction"];

// One complaint to a resource, each named after the resource it complains of.
const BUILDING_SHORTAGE_MESSAGE_ID = "building-shortage-message-";
const POLLUTION_MESSAGE_ID = "pollution-message";
const SHOW_POLLUTION_BUTTON_ID = "show-pollution-button";
const DISABLED_BUILDINGS_MESSAGE_ID = "disabled-buildings-message";
const IMPORT_CAPACITY_MESSAGE_ID = "import-capacity-message";
const EXPORT_CAPACITY_MESSAGE_ID = "export-capacity-message";
const TRANSPORT_BUILDING_TAG = "transport";
// One message to a mandate, each named after the number of the mandate it tells of.
const MANDATE_MESSAGE_ID = "mandate-message-";
// One message to a direction, each named after the change it directs the player to make.
const DIRECTION_MESSAGE_ID = "direction-message-";
const SHOW_DISABLED_BUILDINGS_BUTTON_ID = "show-disabled-buildings-button";
const SHOW_IMPORT_CAPACITY_BUTTON_ID = "show-import-capacity-button";

// The warning signs a message naming no resource is about: those of the buildings disabled for want
// of imports, or those of the buildings pollution makes give less.
export type WarningSigns = "disabledBuildings" | "pollution";

let showWarningSignsCallback: ((warningSigns: WarningSigns) => void) | null = null;

export function onWarningSignsShown(callback: (warningSigns: WarningSigns) => void) {
  showWarningSignsCallback = callback;
}

// What a player should know about this sektor, told to them as the map opens and whenever anything
// changes in it. What the planet wants of anybody is not told: what a player works towards is their
// mandates.
export function updateMessages(
  buildingShortages: string[],
  anyBuildingAffectedByPollution: boolean,
  disabledBuildingCount: number,
  wastedExportAmount: number,
) {
  showBuildingShortageMessages(buildingShortages);
  showPollutionMessage(anyBuildingAffectedByPollution);
  showDisabledBuildingsMessage(disabledBuildingCount);
  showImportCapacityMessage(disabledBuildingCount);
  showExportCapacityMessage(wastedExportAmount);
  orderMessages();
}

// Every mandate the player has claimed and not completed yet is a thing still to be done, so each is
// told of in a message of its own, which offers to open the mandate in full. A mandate completed is
// no longer told of. A criterion completed or no longer completed is something new to say even
// though the words of the message stay the same, so the message is then told anew. A message stands
// on the colour of the mandate's category, as the mandate does in the list.
export function showMandateMessages(uncompletedMandates: Mandate[], onMandateAbandoned: () => void) {
  const playerSektors = getPlayerSektors();
  const uncompletedMandateIds = uncompletedMandates.map(mandate => `${MANDATE_MESSAGE_ID}${mandate.number}`);
  for (const shownMandateMessage of document.querySelectorAll(`[id^="${MANDATE_MESSAGE_ID}"]`)) {
    if (!uncompletedMandateIds.includes(shownMandateMessage.id)) shownMandateMessage.remove();
  }

  for (const mandate of uncompletedMandates) {
    const messageId = `${MANDATE_MESSAGE_ID}${mandate.number}`;
    const criteriaCompleted = mandate.criteria.map(criterion => criterion.completed).join(",");
    const shownMessage = document.getElementById(messageId);
    if (shownMessage && shownMessage.dataset.criteriaCompleted !== criteriaCompleted) shownMessage.remove();

    showMessage(messageId, "mandate", mandateAdvice(mandate, playerSektors), [], [createShowMandateButton(mandate, onMandateAbandoned)]);
    const mandateMessage = document.getElementById(messageId)!;
    mandateMessage.dataset.criteriaCompleted = criteriaCompleted;
    mandateMessage.dataset.mandateCategory = mandateCategory(mandate);
  }
  orderMessages();
}

// Every change which would raise the player's score is told on the map, so that the player sees
// which way to go while building, the one bringing the most points first. They are ranked anew
// whenever anything changes, and a direction which no longer brings points is no longer told of. A
// direction still among them is left as it stands, moved only if its rank changed. Messages are only
// told to the owner of the sektor, who has a sektor already, so they are never told to claim one.
export function showDirectionMessages(directions: ScoreDirection[]) {
  const rankedDirections = directions.filter(direction => direction.kind !== "claimSektor");
  const rankedDirectionIds = rankedDirections.map(directionMessageId);
  for (const shownDirectionMessage of document.querySelectorAll(`[id^="${DIRECTION_MESSAGE_ID}"]`)) {
    if (!rankedDirectionIds.includes(shownDirectionMessage.id)) shownDirectionMessage.remove();
  }

  rankedDirections.forEach((direction, directionRank) => {
    const wording = directionWording(direction);
    const messageId = directionMessageId(direction);
    showMessage(messageId, "direction", wording.advice, wording.resourceName === null ? [] : [wording.resourceName]);
    document.getElementById(messageId)!.dataset.directionRank = String(directionRank);
  });
  orderMessages();
}

function directionMessageId(direction: ScoreDirection): string {
  const wording = directionWording(direction);
  return `${DIRECTION_MESSAGE_ID}${wording.advice}-${wording.resourceName ?? ""}`.replaceAll(" ", "-");
}

// The messages stand in the order of their kinds, directions in the order of their ranks. Only a
// message out of place is moved, as a message moved is put up anew, and other messages of a kind keep
// the order they came in.
function orderMessages() {
  const messages = document.getElementById("messages")!;
  const orderedMessages = Array.from(messages.children as HTMLCollectionOf<HTMLElement>)
    .sort((message, otherMessage) =>
      kindOrderOf(message) - kindOrderOf(otherMessage) || directionRankOf(message) - directionRankOf(otherMessage));
  orderedMessages.forEach((message, messageIndex) => {
    if (messages.children[messageIndex] !== message) messages.insertBefore(message, messages.children[messageIndex]);
  });
}

function kindOrderOf(message: HTMLElement): number {
  return MESSAGE_KIND_ORDER.indexOf(message.dataset.kind as MessageKind);
}

function directionRankOf(message: HTMLElement): number {
  return Number(message.dataset.directionRank ?? 0);
}

// A mandate is told of on a single line: its badge and number, and then what it asks for, every
// criterion in short, set apart from the next by a bar and on pale green once it is completed. Beside
// every criterion stands how far the player's sektors have got with it. Which of their sektors make
// that up is told in the mandate opened in full, so a criterion is neither pointed at nor clicked.
function mandateAdvice(mandate: Mandate, playerSektors: PlayerSektor[]): Node[] {
  const mandateNumber = document.createElement("span");
  mandateNumber.className = "message-mandate-number";
  mandateNumber.innerHTML = checkBadgeIcon;
  mandateNumber.append(`${mandate.number}`);

  return [
    mandateNumber,
    document.createTextNode(" "),
    ...mandate.criteria.flatMap((criterion, criterionIndex) => {
      const criterionAbbreviation = createCriterionAbbreviation(criterion, playerSektors);
      criterionAbbreviation.classList.toggle("mandate-criterion-completed", criterion.completed);
      return criterionIndex === 0 ? [criterionAbbreviation] : [document.createTextNode(" | "), criterionAbbreviation];
    }),
  ];
}

function createShowMandateButton(mandate: Mandate, onMandateAbandoned: () => void): HTMLElement {
  const showMandateButton = document.createElement("button");
  showMandateButton.className = "message-action-button show-mandate-button";
  showMandateButton.innerHTML = eyeIcon;
  showMandateButton.addEventListener("click", () => showMandateDetailsDialog(mandate, onMandateAbandoned));
  return showMandateButton;
}

// Buildings other than habitats going without a local resource stand idle, which the player is
// warned of, one warning to a resource, until the shortage is seen to.
function showBuildingShortageMessages(buildingShortages: string[]) {
  for (const shownWarning of document.querySelectorAll(`[id^="${BUILDING_SHORTAGE_MESSAGE_ID}"]`)) {
    if (!buildingShortages.includes(shownWarning.id.slice(BUILDING_SHORTAGE_MESSAGE_ID.length))) shownWarning.remove();
  }

  for (const resourceName of buildingShortages) {
    showMessage(
      `${BUILDING_SHORTAGE_MESSAGE_ID}${resourceName}`,
      "warning",
      "Some buildings are short of",
      [resourceName],
      [],
      true,
    );
  }
}

// The people of a sektor complain once pollution makes any building of it give less, whichever
// building it is and however it is affected, and stop once none is.
function showPollutionMessage(anyBuildingAffectedByPollution: boolean) {
  if (!anyBuildingAffectedByPollution) {
    hideMessage(POLLUTION_MESSAGE_ID);
    return;
  }

  showMessage(POLLUTION_MESSAGE_ID, "warning", "Citizens are complaining about pollution!", [], [
    createShowPollutionButton(),
  ]);
}

// A player told of pollution is offered a look at where it lies, shown in the geography panel just
// as if they had picked it there themselves, and at the warning signs of the buildings it makes give
// less.
function createShowPollutionButton(): HTMLElement {
  const showPollutionButton = createShowWarningSignsButton(SHOW_POLLUTION_BUTTON_ID, "pollution");
  showPollutionButton.addEventListener("click", () => selectProperty(POLLUTION_PROPERTY));
  return showPollutionButton;
}

// A message about warning signs, but naming no resource to point at, offers a look at the signs it
// is about.
function createShowWarningSignsButton(buttonId: string, warningSigns: WarningSigns): HTMLElement {
  const showWarningSignsButton = document.createElement("button");
  showWarningSignsButton.id = buttonId;
  showWarningSignsButton.className = "message-action-button";
  showWarningSignsButton.innerHTML = eyeIcon;
  showWarningSignsButton.addEventListener("click", () => showWarningSignsCallback?.(warningSigns));
  return showWarningSignsButton;
}

// A player whose sektor ships in more than its hubs can carry is warned once, whichever buildings
// it has cost them, until none is disabled.
function showDisabledBuildingsMessage(disabledBuildingCount: number) {
  if (disabledBuildingCount === 0) {
    hideMessage(DISABLED_BUILDINGS_MESSAGE_ID);
    return;
  }

  showMessage(DISABLED_BUILDINGS_MESSAGE_ID, "warning", "Some buildings cannot function: Missing required inputs!", [], [
    createShowWarningSignsButton(SHOW_DISABLED_BUILDINGS_BUTTON_ID, "disabledBuildings"),
  ]);
}

// Buildings are only ever disabled because the hubs cannot carry in what the sektor imports, so the
// player is also told how many it has cost them and what to do about it.
function showImportCapacityMessage(disabledBuildingCount: number) {
  if (disabledBuildingCount === 0) {
    hideMessage(IMPORT_CAPACITY_MESSAGE_ID);
    return;
  }

  showMessage(
    IMPORT_CAPACITY_MESSAGE_ID,
    "warning",
    [
      document.createTextNode(`Import capacity exceeded: ${disabledBuildingCount} buildings disabled. Optimize sektor or build more `),
      createTransportHubsLink(),
      document.createTextNode("."),
    ],
    [],
    [createShowWarningSignsButton(SHOW_IMPORT_CAPACITY_BUTTON_ID, "disabledBuildings")],
  );
}

// What the hubs cannot carry out is wasted rather than costing the sektor any building, so the
// player is told how many exports go to waste and what to do about it.
function showExportCapacityMessage(wastedExportAmount: number) {
  if (wastedExportAmount === 0) {
    hideMessage(EXPORT_CAPACITY_MESSAGE_ID);
    return;
  }

  showMessage(
    EXPORT_CAPACITY_MESSAGE_ID,
    "warning",
    [
      document.createTextNode(`Export capacity exceeded: ${wastedExportAmount} exports wasted. Optimize sektor or build more `),
      createTransportHubsLink(),
      document.createTextNode("."),
    ],
    [],
  );
}

// A player told to build more hubs is taken straight to the buildings which are hubs, picked out in
// the toolbar just as if they had picked the transport tag there themselves.
function createTransportHubsLink(): HTMLElement {
  const transportHubsLink = document.createElement("span");
  transportHubsLink.className = "message-link";
  transportHubsLink.textContent = "\u{1f4e6} transport hubs";
  transportHubsLink.addEventListener("click", () => selectBuildingTag(TRANSPORT_BUILDING_TAG));
  return transportHubsLink;
}

// A message of a kind the player is already being told is written over rather than stood beside, so
// that the same advice is never on the screen twice over. Advice which has not changed is left
// exactly as it stands: a player who has read it is not made to read it again.
// Advice is either plain words, or words with links among them, which take the player to what the
// advice tells them to do. A message of a shortage tells, as its resources are pointed at, that they
// are pointed at from it.
function showMessage(
  messageId: string,
  kind: MessageKind,
  advice: string | Node[],
  resourceNames: string[],
  actionButtons: HTMLElement[] = [],
  shortageMessage = false,
) {
  const shownMessage = document.getElementById(messageId);
  const adviceNodes = typeof advice === "string" ? [document.createTextNode(advice)] : advice;
  const said = `${saidFirst(kind)}${adviceNodes.map(adviceNode => adviceNode.textContent).join("")} `;
  const text = `${said}${resourceNames.map(resourceNameText).join(", ")}`;

  if (shownMessage?.textContent === text) {
    // What the buttons act on may have changed even though what the message says has not.
    shownMessage.querySelectorAll(".message-action-button").forEach((shownButton, buttonIndex) =>
      shownButton.replaceWith(actionButtons[buttonIndex]),
    );
    return;
  }

  const message = shownMessage ?? createMessage(messageId, kind);
  // Plain advice is written as one piece of text, as text split into pieces is laid out a little
  // differently than the same text in one.
  const saidNodes = typeof advice === "string"
    ? [document.createTextNode(said)]
    : [document.createTextNode(saidFirst(kind)), ...adviceNodes, document.createTextNode(" ")];
  message.replaceChildren(...saidNodes, ...resourceElements(resourceNames, shortageMessage), ...actionButtons);

  // Something new to say flashes, so that a player looking at the map rather than at the messages
  // still catches that the advice has changed. A message changed stays where it stands; where a new
  // one stands is up to the order of the messages.
  if (!shownMessage) document.getElementById("messages")!.append(message);
  flash(message);
}

// What a message of the kind says before anything else, if it says anything.
function saidFirst(kind: MessageKind): string {
  const emoji = MESSAGE_EMOJI[kind];
  return emoji === null ? "" : `${emoji} `;
}

// Every resource a message names is a thing of its own rather than a word of the sentence, so that
// pointing at it marks the buildings taking it in, exactly as pointing at a row of the sektor's own
// imports and exports does.
function resourceElements(resourceNames: string[], shortageMessage: boolean): Node[] {
  return resourceNames.flatMap((resourceName, resourceIndex) => {
    const resource = document.createElement("span");
    resource.className = "message-resource";
    resource.textContent = resourceNameText(resourceName);
    pointAtResourceWhileHovered(resource, resourceName, false, shortageMessage);

    return resourceIndex === 0 ? [resource] : [document.createTextNode(", "), resource];
  });
}

function createMessage(messageId: string, kind: MessageKind): HTMLElement {
  const message = document.createElement("div");
  message.id = messageId;
  message.className = `message message-${kind}`;
  message.dataset.kind = kind;
  return message;
}

function flash(message: HTMLElement) {
  message.classList.remove("message-flashing");
  // Reading back a measurement of the message makes the browser take the class off before it goes
  // on again, so that a message flashing already starts its flash afresh rather than carrying on
  // with the one it was in the middle of.
  void message.offsetWidth;
  message.classList.add("message-flashing");
}

function hideMessage(messageId: string) {
  document.getElementById(messageId)?.remove();
}
