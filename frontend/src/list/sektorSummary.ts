import { Sektor } from "../sektor/Sektor";
import { getSektorData } from "../sektor/sektor.api";
import { everyBuildingDefinition } from "../sektor/buildings/buildings";
import { locationPropertiesToLocations } from "../sektor/locationProperties";
import { getLocalResources } from "../resources";
import { ResourceThroughput } from "../../../shared/sektorData";
import { SektorEcosystem } from "../sektor/deforestation";
import { sektorPopulation } from "../sektor/population";

// How much the sektor's ecosystem was and is supported is what the player's sektors are told
// deforested by, between them.
export interface SektorSummary extends SektorEcosystem {
  // How polluted the sektor is where it does harm, and the most its polluting buildings can foul.
  pollution: number;
  pollutionFootprint: number;
  // How many habitats stand in the sektor, and how many people they house.
  habitatCount: number;
  population: number;
  // How much Hapiness the sektor makes, and how much it would make were its habitats given all they
  // ask for.
  hapiness: number;
  possibleHapiness: number;
  buildingCount: number;
  // How many of the sektor's buildings are at work, and how much of what can leave the sektor they
  // take in and give out, which the score is told by.
  operationalBuildingCount: number;
  tradableThroughput: number;
  // What the sektor brings in and sends out of every resource it moves, which the sektors are added
  // up by into what the whole planet brings in and sends out.
  imports: ResourceThroughput[];
  exports: ResourceThroughput[];
  importTotal: number;
  exportTotal: number;
  // What the sektor would bring in were none of its buildings disabled, and send out were none of
  // its exports cropped: what it falls short of and wastes counts against its efficiency.
  uncroppedImports: ResourceThroughput[];
  uncroppedExports: ResourceThroughput[];
}

// The stored sektor is played through again so that what is shown about it — what it moves in and
// out, how much it supports its ecosystem, how polluted it is, how many people it houses and how happy they are — comes out of the same rules as in the sektor itself.
export function getSektorSummary(sektorId: string): SektorSummary {
  const sektorData = getSektorData(sektorId);
  if (!sektorData) {
    return { buildingCount: 0, operationalBuildingCount: 0, tradableThroughput: 0, imports: [], exports: [], importTotal: 0, exportTotal: 0, uncroppedImports: [], uncroppedExports: [], initialEcosystemSupport: 0, ecosystemSupport: 0, pollution: 0, pollutionFootprint: 0, habitatCount: 0, population: 0, hapiness: 0, possibleHapiness: 0 };
  }

  const sektor = new Sektor(
    locationPropertiesToLocations(sektorData.locationProperties),
    everyBuildingDefinition,
    getLocalResources(),
  );
  sektor.loadState({ buildings: sektorData.buildings });

  const sektorState = sektor.getSektorState();

  return {
    buildingCount: sektor.getState().buildings.length,
    operationalBuildingCount: sektor.findOperationalBuildingCount(),
    tradableThroughput: sektor.findTradableThroughput(),
    imports: sektorState.imports,
    exports: sektorState.exports,
    importTotal: sumThroughputs(sektorState.imports),
    exportTotal: sumThroughputs(sektorState.exports),
    uncroppedImports: sektorState.uncroppedImports,
    uncroppedExports: sektorState.uncroppedExports,
    initialEcosystemSupport: sektorData.initialEcosystemSupport ?? 0,
    ecosystemSupport: sektorState.ecosystemSupport,
    pollution: sektor.findPollution(),
    pollutionFootprint: sektor.findPollutionFootprint(),
    habitatCount: sektor.findHabitatCount(),
    population: sektorPopulation(sektor.findHabitatCount()),
    hapiness: sektorState.hapiness,
    possibleHapiness: sektorState.possibleHapiness,
  };
}

function sumThroughputs(throughputs: { value: number }[]): number {
  return throughputs.reduce((total, throughput) => total + throughput.value, 0);
}
