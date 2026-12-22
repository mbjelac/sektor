import { ResourceThroughput } from "../../../shared/sektorData";
import { findThroughputValue, globalImportsAndExports, ImportsAndExports } from "../globalImportsAndExports";

// What the score is weighed by: how much a building at work is worth, were the player's sektors
// wholly efficient, and how much a unit of Hapiness is worth.
export interface ScoreParameters {
  operationalBuildingPoints: number;
  hapinessPoints: number;
}

// What a sektor does that counts towards the score of whoever owns it. Its imports and exports are
// what it would move were none of its buildings disabled and none of its exports cropped.
export interface ScoredSektor {
  owner: string | null;
  imports: ResourceThroughput[];
  exports: ResourceThroughput[];
  tradableThroughput: number;
  operationalBuildingCount: number;
  hapiness: number;
}

// The resources which can leave a sektor, and so be brought in from or sent off the planet: positive
// ones, doing good, and negative ones, the waste, doing harm.
export interface TradableResources {
  positiveResourceNames: string[];
  negativeResourceNames: string[];
}

// A player scores by every building of theirs at work, worth as much as their sektors are efficient,
// and by every unit of Hapiness their people have, whether their sektors are efficient or not. Only
// the score is rounded to a whole number, never what goes into it, so that nothing is lost by rounding.
export function playerScore(
  playerName: string,
  sektors: ScoredSektor[],
  tradableResources: TradableResources,
  scoreParameters: ScoreParameters,
): number {
  return Math.round(unroundedPlayerScore(playerName, sektors, tradableResources, scoreParameters));
}

// The score before it is rounded, which tells apart changes too small to move the rounded one.
export function unroundedPlayerScore(
  playerName: string,
  sektors: ScoredSektor[],
  tradableResources: TradableResources,
  scoreParameters: ScoreParameters,
): number {
  const playerSektors = sektors.filter(sektor => sektor.owner === playerName);
  const operationalBuildingCount = playerSektors.map(sektor => sektor.operationalBuildingCount).reduce(sum, 0);
  const hapiness = playerSektors.map(sektor => sektor.hapiness).reduce(sum, 0);

  return operationalBuildingCount * scoreParameters.operationalBuildingPoints * playerEfficiency(playerName, sektors, tradableResources)
    + hapiness * scoreParameters.hapinessPoints;
}

// How little the player's sektors burden the planet, between nothing and wholly. What they bring in
// from off the planet, or send off it, is a burden, told against all they take in and give out. What
// they trade with other players, or make for themselves, is none. A player taking in and giving out
// nothing is not efficient at all.
function playerEfficiency(
  playerName: string,
  sektors: ScoredSektor[],
  tradableResources: TradableResources,
): number {
  const playerSektors = sektors.filter(sektor => sektor.owner === playerName);
  const tradableThroughput = playerSektors.map(sektor => sektor.tradableThroughput).reduce(sum, 0);
  if (tradableThroughput === 0) return 0;

  const player = globalImportsAndExports(playerSektors);
  const otherTraders = tradersOf(sektors.filter(sektor => sektor.owner !== playerName));
  const traders = [player, ...otherTraders];
  const uncoveredAmount = [...tradableResources.positiveResourceNames, ...tradableResources.negativeResourceNames]
    .map(resourceName => uncoveredAmountOf(resourceName, player, traders, otherTraders))
    .reduce(sum, 0);

  return Math.min(1, Math.max(0, 1 - uncoveredAmount / tradableThroughput));
}

// Every player brings in and sends out what their sektors do between them, one sektor's imports set
// against another's exports. A sektor nobody owns trades for itself.
function tradersOf(sektors: ScoredSektor[]): ImportsAndExports[] {
  const sektorsByOwner = new Map<string, ScoredSektor[]>();
  const unownedSektors: ScoredSektor[][] = [];
  for (const sektor of sektors) {
    if (sektor.owner === null) {
      unownedSektors.push([sektor]);
      continue;
    }
    sektorsByOwner.set(sektor.owner, [...(sektorsByOwner.get(sektor.owner) ?? []), sektor]);
  }
  return [...sektorsByOwner.values(), ...unownedSektors].map(traderSektors => globalImportsAndExports(traderSektors));
}

// What the player sends out of a resource covers what others bring in of it, as far as it goes.
// Where all who send it out together send out more than others need, each covers a share of the need
// as large as their share of what is sent out. What the player brings in is covered the same way, as
// far as others send it out. A waste is no different: taking in what others send out of it covers it.
// The rest goes off the planet, or comes from off it.
function uncoveredAmountOf(
  resourceName: string,
  player: ImportsAndExports,
  traders: ImportsAndExports[],
  otherTraders: ImportsAndExports[],
): number {
  const playerExport = findThroughputValue(player.exports, resourceName);
  const playerImport = findThroughputValue(player.imports, resourceName);
  const othersNeed = totalOf(otherTraders, trader => trader.imports, resourceName);
  const othersSent = totalOf(otherTraders, trader => trader.exports, resourceName);
  const allSent = totalOf(traders, trader => trader.exports, resourceName);
  const allNeed = totalOf(traders, trader => trader.imports, resourceName);

  return playerExport - coveredShare(playerExport, othersNeed, allSent)
    + playerImport - coveredShare(playerImport, othersSent, allNeed);
}

function totalOf(
  traders: ImportsAndExports[],
  throughputsOf: (trader: ImportsAndExports) => ResourceThroughput[],
  resourceName: string,
): number {
  return traders.map(trader => findThroughputValue(throughputsOf(trader), resourceName)).reduce(sum, 0);
}

function coveredShare(playerAmount: number, need: number, allAmount: number): number {
  if (allAmount === 0) return 0;
  return playerAmount * Math.min(1, need / allAmount);
}

function sum(total: number, value: number): number {
  return total + value;
}
