import { findThroughputValue, globalImportsAndExports } from "../globalImportsAndExports";
import { HapinessShortage } from "../sektor/Sektor";
import { ScoredSektor, ScoreParameters, TradableResources, unroundedPlayerScore } from "./playerScore";

// One change a player can make to raise their score, and how many points it would bring. A player
// without a sektor has only one change to make: claiming one.
export type ScoreDirection = { kind: "claimSektor" } | RankedScoreDirection;

export type RankedScoreDirection =
  | { kind: "trade"; change: "Increase" | "Decrease"; flow: "export" | "import"; resourceName: string; points: number }
  | { kind: "population"; points: number }
  | { kind: "hapinessInput"; resourceName: string; points: number };

// What the buildings the player can put up make and take in: a resource none of them makes cannot be
// sent out more of, and a waste none of them takes in cannot be taken in more of.
export interface AvailableResources {
  outputResourceNames: string[];
  inputResourceNames: string[];
}

// The changes which would raise the player's score, most points first. Each is one unit more or less
// of one thing, the player's sektors taken together, while every other player's stay as they are:
// sending out one unit more of what the planet brings in, or bringing in one unit less of it where the
// player brings it in themselves; taking in one unit more of a waste the planet sends out, or sending
// out one unit less of their own; one person more; or one unit more of what the habitats of the sektor
// the player is building in go without, whichever of those would make the most Hapiness. A change
// bringing no points is no direction to take.
export function scoreDirections(
  playerName: string,
  sektors: ScoredSektor[],
  tradableResources: TradableResources,
  scoreParameters: ScoreParameters,
  availableResources: AvailableResources,
  hapinessShortages: HapinessShortage[],
): ScoreDirection[] {
  const playerSektors = sektors.filter(sektor => sektor.owner === playerName);
  if (playerSektors.length === 0) return [{ kind: "claimSektor" }];

  const planet = globalImportsAndExports(sektors);
  const player = globalImportsAndExports(playerSektors);
  const currentScore = unroundedPlayerScore(playerName, sektors, tradableResources, scoreParameters);
  const pointsOf = (change: Partial<ScoredSektor>) =>
    unroundedPlayerScore(playerName, [...sektors, changeOf(playerName, change)], tradableResources, scoreParameters) - currentScore;

  const positiveResourceDirections: RankedScoreDirection[] = tradableResources.positiveResourceNames
    .filter(resourceName => findThroughputValue(planet.imports, resourceName) > 0)
    .flatMap((resourceName): RankedScoreDirection[] => {
      const points = pointsOf({ exports: [{ name: resourceName, value: 1 }] });
      if (findThroughputValue(player.imports, resourceName) > 0) {
        return [{ kind: "trade", change: "Decrease", flow: "import", resourceName, points }];
      }
      if (!availableResources.outputResourceNames.includes(resourceName)) return [];
      return [{ kind: "trade", change: "Increase", flow: "export", resourceName, points }];
    });

  const negativeResourceDirections: RankedScoreDirection[] = tradableResources.negativeResourceNames
    .flatMap((resourceName): RankedScoreDirection[] => {
      const points = pointsOf({ imports: [{ name: resourceName, value: 1 }] });
      if (findThroughputValue(player.exports, resourceName) > 0) {
        return [{ kind: "trade", change: "Decrease", flow: "export", resourceName, points }];
      }
      if (findThroughputValue(planet.exports, resourceName) === 0) return [];
      if (!availableResources.inputResourceNames.includes(resourceName)) return [];
      return [{ kind: "trade", change: "Increase", flow: "import", resourceName, points }];
    });

  const rankedDirections: RankedScoreDirection[] = [
    ...positiveResourceDirections,
    ...negativeResourceDirections,
    { kind: "population", points: pointsOf({ population: 1 }) },
    ...bestHapinessInputDirection(hapinessShortages, hapiness => pointsOf({ hapiness })),
  ];
  return rankedDirections
    .filter(direction => direction.points > 0)
    .sort((direction, otherDirection) => otherDirection.points - direction.points);
}

// Of all the habitats go without, only the one whose unit more would bring the most points is a
// direction, the first of them by name where several would bring as many.
function bestHapinessInputDirection(hapinessShortages: HapinessShortage[], pointsOfHapiness: (hapiness: number) => number): RankedScoreDirection[] {
  const hapinessInputDirections = hapinessShortages.map((hapinessShortage): RankedScoreDirection => ({
    kind: "hapinessInput",
    resourceName: hapinessShortage.resourceName,
    points: pointsOfHapiness(hapinessShortage.hapinessPerUnit),
  }));
  const bestDirection = hapinessInputDirections.reduce<RankedScoreDirection | undefined>(
    (best, direction) => best === undefined || direction.points > best.points ? direction : best,
    undefined,
  );
  return bestDirection ? [bestDirection] : [];
}

// A change to the player's sektors is counted as one sektor more of theirs, doing nothing but the
// change, which is set against their other sektors as they are against each other.
function changeOf(playerName: string, change: Partial<ScoredSektor>): ScoredSektor {
  return { owner: playerName, imports: [], exports: [], ecosystemSupport: 0, population: 0, hapiness: 0, ...change };
}

// What a direction says, and the resource it names, if any, which is said after the words.
export interface DirectionWording {
  advice: string;
  resourceName: string | null;
}

export function directionWording(direction: ScoreDirection): DirectionWording {
  switch (direction.kind) {
    case "claimSektor":
      return { advice: "Claim a sektor.", resourceName: null };
    case "trade":
      return { advice: `${direction.change} ${direction.flow} of`, resourceName: direction.resourceName };
    case "population":
      return { advice: "Increase population", resourceName: null };
    case "hapinessInput":
      return { advice: "Citizens request more", resourceName: direction.resourceName };
  }
}
