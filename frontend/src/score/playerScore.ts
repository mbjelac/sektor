import { ResourceThroughput } from "../../../shared/sektorData";
import { findThroughputValue, globalImportsAndExports, ImportsAndExports } from "../globalImportsAndExports";

// What the score is weighed by: how much a unit sent out to cover what others bring in is worth, how
// much a unit sent off the planet is worth, how much a unit brought in costs, and the curves by which
// an amount earns less and less, or costs more and more, the larger it gets.
export interface ScoreParameters {
  coveredExportPoints: number;
  uncoveredExportPoints: number;
  importPenaltyPoints: number;
  diminishingReturns: (amount: number) => number;
  increasingReturns: (amount: number) => number;
}

// What a sektor does that counts towards the score of whoever owns it.
export interface ScoredSektor {
  owner: string | null;
  imports: ResourceThroughput[];
  exports: ResourceThroughput[];
  ecosystemSupport: number;
  population: number;
  hapiness: number;
}

// The resources the score weighs sent out and brought in: positive ones, doing good, and negative
// ones, the waste, doing harm. Some positive ones cost nothing brought in, as nobody can help bringing
// them in, but are needed all the same, so whoever sends them out covers that need.
export interface TradableResources {
  positiveResourceNames: string[];
  negativeResourceNames: string[];
  freeImportResourceNames: string[];
}

// A player scores by what they give, less what they take. They give by sending out what others bring
// in, and less by sending it off the planet, by taking in the waste others send out, by housing happy
// people, and by keeping their forests standing and clean. They take by bringing in what they do not
// make, and by sending out their waste. Only the score is rounded to a whole number, never what goes
// into it, so that nothing is lost by rounding.
export function playerScore(
  playerName: string,
  sektors: ScoredSektor[],
  tradableResources: TradableResources,
  scoreParameters: ScoreParameters,
): number {
  const playerSektors = sektors.filter(sektor => sektor.owner === playerName);
  const player = globalImportsAndExports(playerSektors);
  const otherTraders = tradersOf(sektors.filter(sektor => sektor.owner !== playerName));
  const traders = [player, ...otherTraders];

  const positiveResourcePoints = tradableResources.positiveResourceNames
    .map(resourceName => positiveResourcePointsOf(
      resourceName,
      tradableResources.freeImportResourceNames.includes(resourceName),
      player,
      traders,
      otherTraders,
      scoreParameters,
    ))
    .reduce(sum, 0);
  const negativeResourcePoints = tradableResources.negativeResourceNames
    .map(resourceName => negativeResourcePointsOf(resourceName, player, traders, otherTraders, scoreParameters))
    .reduce(sum, 0);
  const population = playerSektors.map(sektor => sektor.population).reduce(sum, 0);
  const hapiness = playerSektors.map(sektor => sektor.hapiness).reduce(sum, 0);
  const ecosystemSupport = playerSektors.map(sektor => sektor.ecosystemSupport).reduce(sum, 0);

  return Math.round(positiveResourcePoints
    + negativeResourcePoints
    + scoreParameters.diminishingReturns(population * hapiness)
    + scoreParameters.diminishingReturns(ecosystemSupport));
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

// What the player sends out of a positive resource covers what others bring in of it, as far as it
// goes. Where all who send it out together send out more than others need, each covers a share of
// the need as large as their share of what is sent out. The rest goes off the planet, earning less,
// and less again for every unit more. What the player brings in is covered the same way, as far as
// others send it out, and costs nothing: it is a trade between players. Only the rest, brought in from
// off the planet, costs them, and more for every unit more, unless it is free to bring in.
function positiveResourcePointsOf(
  resourceName: string,
  isFreeImport: boolean,
  player: ImportsAndExports,
  traders: ImportsAndExports[],
  otherTraders: ImportsAndExports[],
  scoreParameters: ScoreParameters,
): number {
  const playerExport = findThroughputValue(player.exports, resourceName);
  const playerImport = findThroughputValue(player.imports, resourceName);
  const othersNeed = totalOf(otherTraders, trader => trader.imports, resourceName);
  const othersSent = totalOf(otherTraders, trader => trader.exports, resourceName);
  const allSent = totalOf(traders, trader => trader.exports, resourceName);
  const allNeed = totalOf(traders, trader => trader.imports, resourceName);

  const coveredExport = coveredShare(playerExport, othersNeed, allSent);
  const uncoveredExport = playerExport - coveredExport;
  const uncoveredImport = isFreeImport ? 0 : playerImport - coveredShare(playerImport, othersSent, allNeed);

  return coveredExport * scoreParameters.coveredExportPoints
    + scoreParameters.diminishingReturns(uncoveredExport) * scoreParameters.uncoveredExportPoints
    - scoreParameters.increasingReturns(uncoveredImport) * scoreParameters.importPenaltyPoints;
}

// What the player takes in of a waste covers what others send out of it, as far as it goes, shared
// out among all who take it in as what they send out is. Waste taken in from off the planet earns
// nothing. What the player sends out of their waste costs them, and more for every unit more.
function negativeResourcePointsOf(
  resourceName: string,
  player: ImportsAndExports,
  traders: ImportsAndExports[],
  otherTraders: ImportsAndExports[],
  scoreParameters: ScoreParameters,
): number {
  const playerIntake = findThroughputValue(player.imports, resourceName);
  const playerOutput = findThroughputValue(player.exports, resourceName);
  const othersOutput = totalOf(otherTraders, trader => trader.exports, resourceName);
  const allTakenIn = totalOf(traders, trader => trader.imports, resourceName);

  return coveredShare(playerIntake, othersOutput, allTakenIn) * scoreParameters.coveredExportPoints
    - scoreParameters.increasingReturns(playerOutput) * scoreParameters.importPenaltyPoints;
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
