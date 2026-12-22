
import { BuildingDefinition, BuildingFunction, BuildingFunctionOutput, ResourceThroughput } from "./buildings/parseBuildingDefinitions";
import { BuildingLocation, BuildingCreation, Building, Location } from "../../../shared/sektorData";
import { ELEVATION, isRiver, SEA } from "../../../shared/terrain";
import {
  MOST_POLLUTION,
  POLLUTION_PROPERTY,
  POLLUTION_STEP,
  isAffectedByPollution,
  isOutputAffectedByPollution,
  pollutedLocationProperties,
  pollutedOutputAmount,
  pollutionFootprint,
} from "./pollution";
import { ECOSYSTEM_SUPPORT_RESOURCE } from "./forest";

export type { BuildingLocation, BuildingCreation, Building, Location };

// Names one function of one building. The plan calls this a BuildingFunction, but that name is
// already taken by the function of a building definition, which carries no location.
export interface BuildingFunctionLocation {
  buildingLocation: BuildingLocation;
  functionIndex: number;
}

export interface SektorState {
  imports: ResourceThroughput[];
  exports: ResourceThroughput[];
  // How happy the sektor's people are: every unit of it the sektor makes. Hapiness is local, so
  // none of it leaves the sektor and none of it stands among the exports, but making it is what a
  // sektor's people are there for and so it counts all the same.
  hapiness: number;
  // How happy the sektor's people would be were every habitat given all it asks for: every unit of
  // Hapiness every function of every habitat could make.
  possibleHapiness: number;
  // How much the sektor supports its ecosystem: all of the support it makes, less what it uses up.
  // It is counted whether or not the support can leave the sektor.
  ecosystemSupport: number;
  // What the sektor's buildings other than habitats are going without, which is why they stand idle.
  // What the habitats go without is told by findHapinessShortages.
  buildingShortages: string[];
  starvedFunctions: BuildingFunctionLocation[];
  // Buildings standing idle because the sektor cannot ship in all it would take to run them.
  disabledBuildings: BuildingLocation[];
  // The exports cut short because the sektor cannot ship out all it makes.
  croppedExports: string[];
  // How much of what the sektor makes goes to waste because its hubs cannot carry it out.
  wastedExportAmount: number;
  // What the sektor would import were none of its buildings disabled, which is what its hubs fall
  // short of when buildings are disabled.
  uncroppedImports: ResourceThroughput[];
  // What the sektor would export were none of its exports cropped.
  uncroppedExports: ResourceThroughput[];
  // How much the sektor's hubs can carry in, and as much again out, of everything but electricity.
  importExportCapacity: number;
  // How much electricity the sektor's resonators can carry in, and as much again out.
  electricResonanceCapacity: number;
}

// The resource a sektor's people give off while they are content, which no other resource is
// treated like.
export const HAPINESS_RESOURCE = "Hapiness";

// The resource an inter-city transport hub makes: every unit of it is a unit of imports the sektor
// can ship in, and a unit of exports it can ship out.
export const IMPORT_EXPORT_RESOURCE = "ImportExport";

// Electricity cannot be shipped like goods, so it never goes through an inter-city transport hub.
export const ELECTRICITY_RESOURCE = "EnergyElectric";

// The resource a resonator makes: every unit of it is a unit of electricity the sektor can draw from
// the planet's ionosphere, and a unit it can give back to it.
export const ELECTRIC_RESONANCE_RESOURCE = "ElectricResonance";

// A way into and out of a sektor: the resource whose every unit is a unit of capacity, and which of
// the resources the sektor moves go that way.
interface TransportRoute {
  capacityResource: string;
  carriesResource: (resourceName: string) => boolean;
}

const TRANSPORT_ROUTES: TransportRoute[] = [
  { capacityResource: IMPORT_EXPORT_RESOURCE, carriesResource: resourceName => resourceName !== ELECTRICITY_RESOURCE },
  { capacityResource: ELECTRIC_RESONANCE_RESOURCE, carriesResource: resourceName => resourceName === ELECTRICITY_RESOURCE },
];

interface StarvationCandidate {
  buildingFunctionLocation: BuildingFunctionLocation;
  consumedAmount: number;
  distanceToNearestProducer: number;
}

export interface BuildingFunctionState {
  buildingFunction: BuildingFunction;
  outputAmounts: ResourceThroughput[];
  starved: boolean;
  // The inputs a stopped function cannot get, which is what stops it, whether it is starved or its
  // building is disabled.
  missingInputs: string[];
  // How many times over a function drawing on the building's pool is done. A function which does
  // not draw on it has none.
  multiplier?: number;
}

// A local resource the sektor's habitats are going without, and how much Hapiness one unit more of
// it would make: the most of it any habitat function left without it makes of a unit.
export interface HapinessShortage {
  resourceName: string;
  hapinessPerUnit: number;
}

export interface BuildingState {
  buildingFunctions: BuildingFunctionState[];
  disabled: boolean;
  // How much of the building's pool none of its functions draws on yet.
  unusedPool: number;
}

// How much of one resource a building takes in and gives out, and, of Construction, how much it takes
// in for being as big as it is. A building with a stopped function taking in or giving out the
// resource would take it in or give it out, were the function running.
export interface BuildingResourceAmounts {
  location: BuildingLocation;
  inputAmount: number;
  outputAmount: number;
  constructionAmount: number;
  potentialConsumer: boolean;
  potentialProducer: boolean;
}

export interface DestroyBuildingResult {
  success: boolean;
  error?: string;
}

export interface CreateBuildingResult {
  error: undefined | string;
  addedBuildings: Building[];
}

// The resource every built building takes in as much of as it is big.
export const CONSTRUCTION_RESOURCE = "Construction";

export class Sektor {
  private buildings: Building[] = [];
  private readonly locations: Location[][];
  private readonly buildingDefinitions: BuildingDefinition[];
  private readonly localResources: string[];
  private readonly terrain: number[][];

  // A sektor handed no terrain is dry land the whole way across, which is what a sektor made
  // before there was any sea is.
  constructor(
    locations: Location[][],
    buildingDefinitions: BuildingDefinition[],
    localResources: string[],
    terrain: number[][] = [],
  ) {
    this.locations = locations;
    this.buildingDefinitions = buildingDefinitions;
    this.localResources = localResources;
    this.terrain = terrain;
  }

  getLocations(): Location[][] {
    return this.locations;
  }

  getState(): { buildings: Building[] } {
    return {
      buildings: this.buildings.map(building => building.functionMultipliers
        ? { ...building, functionMultipliers: [...building.functionMultipliers] }
        : { ...building }),
    };
  }

  // A building saved before functions were always all done may still carry which of them were
  // turned on, which is left behind.
  loadState(state: { buildings: Building[] }) {
    this.buildings = state.buildings.map(building => {
      const loadedBuilding: Building = { type: building.type, location: building.location };
      if (building.variantIndex !== undefined) loadedBuilding.variantIndex = building.variantIndex;
      if (building.functionMultipliers) loadedBuilding.functionMultipliers = [...building.functionMultipliers];
      return loadedBuilding;
    });
  }

  getBuildingState(location: BuildingLocation): BuildingState | null {
    const building = this.findBuildingAt(location);
    if (!building) return null;
    const buildingDefinition = this.findBuildingDefinition(building.type);
    if (!buildingDefinition) return null;
    const disabledBuildings = this.findDisabledBuildings();
    const disabledFunctions = this.findFunctionsOfBuildings(disabledBuildings);
    const starvedFunctions = this.findStarvedFunctions(disabledFunctions);
    const functionMultipliers = this.getFunctionMultipliers(building, buildingDefinition);
    const disabled = includesLocation(disabledBuildings, location);
    const stoppedFunctions = [...disabledFunctions, ...starvedFunctions];
    return {
      buildingFunctions: buildingDefinition.buildingFunctions.map((buildingFunction, functionIndex) => {
        const starved = includesFunction(starvedFunctions, location, functionIndex);
        const buildingFunctionState: BuildingFunctionState = {
          buildingFunction: buildingFunction,
          outputAmounts: this.getOutputAmounts(buildingFunction, location),
          starved,
          missingInputs: starved || disabled
            ? this.findMissingInputs(buildingFunction, this.findOtherStoppedFunctions(stoppedFunctions, location, disabled ? undefined : functionIndex))
            : [],
        };
        if (buildingFunction.pool) buildingFunctionState.multiplier = functionMultipliers[functionIndex];
        return buildingFunctionState;
      }),
      disabled,
      unusedPool: (buildingDefinition.properties.poolSize ?? 0) - usedPool(buildingDefinition, functionMultipliers),
    };
  }

  // A building is disabled as a whole, so all of its functions are run together to tell what it is
  // missing, where a starved function is run alone.
  private findOtherStoppedFunctions(stoppedFunctions: BuildingFunctionLocation[], location: BuildingLocation, functionIndex: number | undefined): BuildingFunctionLocation[] {
    return stoppedFunctions.filter(stoppedFunction =>
      !includesLocation([location], stoppedFunction.buildingLocation)
      || (functionIndex !== undefined && stoppedFunction.functionIndex !== functionIndex));
  }

  // A stopped function is missing every input it takes in which the sektor would fall short of, were
  // the function running while everything else stopped stays stopped: a local resource the sektor
  // makes too little of, or an import going through hubs or resonators which could not carry it.
  private findMissingInputs(buildingFunction: BuildingFunction, otherStoppedFunctions: BuildingFunctionLocation[]): string[] {
    const { totalInputs, totalOutputs } = this.aggregateSektorThroughputs(otherStoppedFunctions);
    const { imports } = this.findImportsAndExports(totalInputs, totalOutputs);
    const exceededTransportRoutes = this.findExceededTransportRoutes(otherStoppedFunctions);
    return buildingFunction.inputs
      .filter(input => this.localResources.includes(input.name)
        ? roundToOneDecimal(this.findThroughputValue(totalInputs, input.name) - this.findThroughputValue(totalOutputs, input.name)) > 0
        : this.findThroughputValue(imports, input.name) > 0
          && exceededTransportRoutes.some(transportRoute => transportRoute.carriesResource(input.name)))
      .map(input => input.name);
  }

  // A function drawing on the building's pool is done anywhere from no times over up, a whole number
  // of times, as long as all of the building's functions drawing on it together stay within the
  // pool. Any other multiplier is not taken, and neither is one for a function not drawing on it.
  setFunctionMultiplier(location: BuildingLocation, functionIndex: number, multiplier: number) {
    const building = this.findBuildingAt(location);
    if (!building) return;
    const buildingDefinition = this.findBuildingDefinition(building.type);
    if (!buildingDefinition?.buildingFunctions[functionIndex]?.pool) return;
    if (!Number.isInteger(multiplier) || multiplier < 0) return;
    const functionMultipliers = this.getFunctionMultipliers(building, buildingDefinition);
    const usedByOtherFunctions = usedPool(buildingDefinition, functionMultipliers) - functionMultipliers[functionIndex];
    if (usedByOtherFunctions + multiplier > (buildingDefinition.properties.poolSize ?? 0)) return;
    functionMultipliers[functionIndex] = multiplier;
    building.functionMultipliers = functionMultipliers;
  }

  // All resources produced in the sektor are available to all its buildings, so a resource is
  // imported only for the amount by which the buildings' inputs exceed the buildings' outputs,
  // and exported only for the amount by which the outputs exceed the inputs.
  getSektorState(): SektorState {
    const disabledBuildings = this.findDisabledBuildings();
    const disabledFunctions = this.findFunctionsOfBuildings(disabledBuildings);
    const starvedFunctions = this.findStarvedFunctions(disabledFunctions);
    const { totalInputs, totalOutputs } = this.aggregateSektorThroughputs([...disabledFunctions, ...starvedFunctions]);
    const { imports, exports: uncroppedExports } = this.findImportsAndExports(totalInputs, totalOutputs);
    const exports = TRANSPORT_ROUTES.reduce(
      (croppedExports, transportRoute) => cropExports(croppedExports, transportRoute, this.findThroughputValue(totalOutputs, transportRoute.capacityResource)),
      uncroppedExports,
    );

    return {
      imports,
      exports,
      hapiness: this.findThroughputValue(totalOutputs, HAPINESS_RESOURCE),
      possibleHapiness: this.findPossibleHapiness(),
      ecosystemSupport: roundToOneDecimal(Math.max(0,
        this.findThroughputValue(totalOutputs, ECOSYSTEM_SUPPORT_RESOURCE)
        - this.findThroughputValue(totalInputs, ECOSYSTEM_SUPPORT_RESOURCE)
      )),
      buildingShortages: this.findShortages(starvedFunctions),
      starvedFunctions,
      disabledBuildings,
      croppedExports: findCroppedExports(uncroppedExports, exports),
      wastedExportAmount: findWastedExportAmount(uncroppedExports, exports),
      uncroppedImports: this.findImports(this.findStarvedFunctions([])),
      uncroppedExports,
      importExportCapacity: this.findThroughputValue(totalOutputs, IMPORT_EXPORT_RESOURCE),
      electricResonanceCapacity: this.findThroughputValue(totalOutputs, ELECTRIC_RESONANCE_RESOURCE),
    };
  }

  // Nothing is shipped into a sektor but through its inter-city transport hubs, and no electricity is
  // drawn into it but through its resonators, so a sektor importing more than either can carry has
  // to go without some of its buildings. Buildings are disabled one at a time, the one taking in
  // what overflows farthest from where it comes in first, and the sektor is recalculated after
  // each, until what is left of its imports fits through its hubs and its resonators. Exports have
  // no say in it: what cannot be carried out is cropped instead.
  private findDisabledBuildings(): BuildingLocation[] {
    const disabledBuildings: BuildingLocation[] = [];
    for (;;) {
      const disabledFunctions = this.findFunctionsOfBuildings(disabledBuildings);
      const stoppedFunctions = [...disabledFunctions, ...this.findStarvedFunctions(disabledFunctions)];
      const exceededTransportRoute = this.findExceededTransportRoutes(stoppedFunctions)[0];
      if (!exceededTransportRoute) return disabledBuildings;
      const buildingToDisable = this.findBuildingFarthestFromHub(exceededTransportRoute, stoppedFunctions);
      if (!buildingToDisable) return disabledBuildings;
      disabledBuildings.push(buildingToDisable);
    }
  }

  private findExceededTransportRoutes(stoppedFunctions: BuildingFunctionLocation[]): TransportRoute[] {
    const { totalOutputs } = this.aggregateSektorThroughputs(stoppedFunctions);
    const imports = this.findImports(stoppedFunctions);
    return TRANSPORT_ROUTES.filter(transportRoute =>
      sumThroughputValues(imports.filter(importThroughput => transportRoute.carriesResource(importThroughput.name)))
        > this.findThroughputValue(totalOutputs, transportRoute.capacityResource));
  }

  private findImports(stoppedFunctions: BuildingFunctionLocation[]): ResourceThroughput[] {
    const { totalInputs, totalOutputs } = this.aggregateSektorThroughputs(stoppedFunctions);
    return this.findImportsAndExports(totalInputs, totalOutputs).imports;
  }

  // Buildings equally far from a hub are disabled in the order they were built, and in a sektor
  // without a hub every building is infinitely far from one. A building consuming nothing the route
  // carries needs nothing brought in that way, so it is left running, and so is one doing nothing,
  // which has nothing to give up.
  private findBuildingFarthestFromHub(transportRoute: TransportRoute, stoppedFunctions: BuildingFunctionLocation[]): BuildingLocation | undefined {
    const hubLocations = this.findProducerLocations(transportRoute.capacityResource, stoppedFunctions);
    return this.buildings
      .filter(building => this.getInputs(building, stoppedFunctions).some(input => transportRoute.carriesResource(input.name)))
      .map(building => ({
        location: building.location,
        distanceToNearestHub: findDistanceToNearestLocation(building.location, hubLocations),
      }))
      .sort((firstBuilding, secondBuilding) => secondBuilding.distanceToNearestHub - firstBuilding.distanceToNearestHub)
      [0]?.location;
  }

  // A disabled building runs none of its functions.
  private findFunctionsOfBuildings(buildingLocations: BuildingLocation[]): BuildingFunctionLocation[] {
    return buildingLocations.flatMap(buildingLocation => {
      const building = this.findBuildingAt(buildingLocation);
      const buildingDefinition = building && this.findBuildingDefinition(building.type);
      return (buildingDefinition?.buildingFunctions ?? []).map((_, functionIndex) => ({ buildingLocation, functionIndex }));
    });
  }

  private findImportsAndExports(totalInputs: ResourceThroughput[], totalOutputs: ResourceThroughput[]): { imports: ResourceThroughput[], exports: ResourceThroughput[] } {
    const imports = totalInputs.map(input => {
      const value = roundToOneDecimal(Math.max(0, input.value - this.findThroughputValue(totalOutputs, input.name)));
      return { name: input.name, value };
    });
    // A local resource cannot leave the sektor, so whatever is produced above what is consumed
    // is not an export of it, it is simply not made.
    const exports = totalOutputs
      .filter(output => !this.localResources.includes(output.name))
      .map(output => {
        const value = roundToOneDecimal(Math.max(0, output.value - this.findThroughputValue(totalInputs, output.name)));
        return { name: output.name, value };
      });
    return { imports, exports };
  }

  // Every habitat is counted as making all the Hapiness it is made to, whether it is given what it
  // asks for or not, so this is how happy the sektor's people would be with nothing going short. A
  // function drawing on the pool makes it as many times over as it is done.
  private findPossibleHapiness(): number {
    const possibleHapiness = this.buildings
      .flatMap(building => this.getMultipliedBuildingFunctions(building, []))
      .flatMap(({ buildingFunction, multiplier }) => buildingFunction.outputs
        .filter(output => output.name === HAPINESS_RESOURCE)
        .map(output => (output.value ?? 0) * multiplier))
      .reduce((total, hapiness) => total + hapiness, 0);
    return roundToOneDecimal(possibleHapiness);
  }

  // What the sektor's buildings other than habitats are going without: every local resource asked for
  // by a function of one of them which has been left starved. Only a local resource can leave
  // anything starved, as anything else short is simply brought in from outside.
  private findShortages(starvedFunctions: BuildingFunctionLocation[]): string[] {
    const shortages = new Set(this.findStarvedLocalInputs(starvedFunctions).map(starvedInput => starvedInput.resourceName));
    return Array.from(shortages).sort((first, second) => first.localeCompare(second));
  }

  // The buildings other than habitats going without the local resource, which the message of its
  // shortage is about, each told of once.
  findBuildingsGoingWithout(resourceName: string): BuildingLocation[] {
    const starvedFunctions = this.findStarvedFunctions(this.findFunctionsOfBuildings(this.findDisabledBuildings()));
    const buildingLocations = this.findStarvedLocalInputs(starvedFunctions)
      .filter(starvedInput => starvedInput.resourceName === resourceName)
      .map(starvedInput => starvedInput.buildingLocation);
    return buildingLocations.filter((location, locationIndex) =>
      buildingLocations.findIndex(otherLocation => otherLocation.x === location.x && otherLocation.y === location.y) === locationIndex);
  }

  // What the sektor's habitats are going without and could make more Hapiness of: every local input a
  // starved habitat function making Hapiness is missing, in the order of their names.
  findHapinessShortages(): HapinessShortage[] {
    const disabledFunctions = this.findFunctionsOfBuildings(this.findDisabledBuildings());
    const starvedFunctions = this.findStarvedFunctions(disabledFunctions);
    const stoppedFunctions = [...disabledFunctions, ...starvedFunctions];
    const hapinessPerUnitOfResource = new Map<string, number>();
    for (const starvedFunction of starvedFunctions) {
      const building = this.findBuildingAt(starvedFunction.buildingLocation);
      const buildingDefinition = building && this.findBuildingDefinition(building.type);
      if (!buildingDefinition || !isHabitat(buildingDefinition)) continue;
      const buildingFunction = buildingDefinition.buildingFunctions[starvedFunction.functionIndex];
      const hapiness = buildingFunction.outputs.find(output => output.name === HAPINESS_RESOURCE)?.value ?? 0;
      if (hapiness === 0) continue;
      const otherStoppedFunctions = this.findOtherStoppedFunctions(stoppedFunctions, starvedFunction.buildingLocation, starvedFunction.functionIndex);
      const missingInputs = this.findMissingInputs(buildingFunction, otherStoppedFunctions);
      for (const input of buildingFunction.inputs) {
        if (!missingInputs.includes(input.name) || !this.localResources.includes(input.name)) continue;
        const hapinessPerUnit = hapiness / input.value;
        hapinessPerUnitOfResource.set(input.name, Math.max(hapinessPerUnit, hapinessPerUnitOfResource.get(input.name) ?? 0));
      }
    }
    return Array.from(hapinessPerUnitOfResource, ([resourceName, hapinessPerUnit]) => ({ resourceName, hapinessPerUnit }))
      .sort((first, second) => first.resourceName.localeCompare(second.resourceName));
  }

  // Every local resource asked for by a starved function of a building other than a habitat, with
  // where the building stands.
  private findStarvedLocalInputs(starvedFunctions: BuildingFunctionLocation[]): { buildingLocation: BuildingLocation, resourceName: string }[] {
    return starvedFunctions.flatMap(starvedFunction => {
      const building = this.findBuildingAt(starvedFunction.buildingLocation);
      const buildingDefinition = building && this.findBuildingDefinition(building.type);
      if (!buildingDefinition || isHabitat(buildingDefinition)) return [];
      return buildingDefinition.buildingFunctions[starvedFunction.functionIndex].inputs
        .filter(input => this.localResources.includes(input.name))
        .map(input => ({ buildingLocation: starvedFunction.buildingLocation, resourceName: input.name }));
    });
  }

  // A local resource cannot be imported, so buildings needing more of it than the sektor makes
  // go without: functions consuming it are starved until the shortage is gone. Starving a
  // function also takes away what it produced, which can starve others in turn, so the sektor is
  // recalculated until no shortage is left. The functions of disabled buildings are not running to
  // begin with.
  private findStarvedFunctions(disabledFunctions: BuildingFunctionLocation[]): BuildingFunctionLocation[] {
    const starvedFunctions: BuildingFunctionLocation[] = [];
    for (;;) {
      const stoppedFunctions = [...disabledFunctions, ...starvedFunctions];
      const shortage = this.findLocalResourceShortage(stoppedFunctions);
      if (!shortage) return starvedFunctions;
      const newlyStarvedFunctions = this.selectFunctionsToStarve(shortage, stoppedFunctions);
      if (newlyStarvedFunctions.length === 0) return starvedFunctions;
      starvedFunctions.push(...newlyStarvedFunctions);
    }
  }

  private findLocalResourceShortage(stoppedFunctions: BuildingFunctionLocation[]): ResourceThroughput | undefined {
    const { totalInputs, totalOutputs } = this.aggregateSektorThroughputs(stoppedFunctions);
    return totalInputs
      .filter(input => this.localResources.includes(input.name))
      .map(input => ({
        name: input.name,
        value: roundToOneDecimal(input.value - this.findThroughputValue(totalOutputs, input.name)),
      }))
      .find(shortage => shortage.value > 0);
  }

  // What went into building the sektor's buildings is taken in alongside what their functions take
  // in, so the sektor's own outputs cover it first and only the rest of it is imported.
  private aggregateSektorThroughputs(stoppedFunctions: BuildingFunctionLocation[]): { totalInputs: ResourceThroughput[], totalOutputs: ResourceThroughput[] } {
    return {
      totalInputs: this.aggregateThroughputs([
        ...this.buildings.map(building => this.getInputs(building, stoppedFunctions)).flat(),
        ...this.findConstructionInputs(),
      ]),
      totalOutputs: this.aggregateThroughputs(
        this.buildings.map(building => this.getOutputs(building, stoppedFunctions)).flat()
      ),
    };
  }

  // Every built building takes in as much Construction as it is big, all buildings together. A
  // building goes on counting once built, and whether its functions run or not, and a sektor whose
  // buildings are of no size takes in no Construction at all.
  private findConstructionInputs(): ResourceThroughput[] {
    const constructionAmount = this.buildings
      .map(building => this.findBuildingSize(building))
      .reduce((total, buildingSize) => total + buildingSize, 0);
    return constructionAmount > 0 ? [{ name: CONSTRUCTION_RESOURCE, value: constructionAmount }] : [];
  }


  // A local resource never travels far, so the functions closest to where it is made are the ones
  // which get it: the rest are starved, farthest first, enough of them to cover the shortage. A
  // function consuming more than is missing is still starved whole, since a function either runs
  // or it does not.
  private selectFunctionsToStarve(shortage: ResourceThroughput, stoppedFunctions: BuildingFunctionLocation[]): BuildingFunctionLocation[] {
    const selectedFunctions: BuildingFunctionLocation[] = [];
    let selectedAmount = 0;
    for (const starvationCandidate of this.findStarvationCandidates(shortage, stoppedFunctions)) {
      selectedFunctions.push(starvationCandidate.buildingFunctionLocation);
      selectedAmount = roundToOneDecimal(selectedAmount + starvationCandidate.consumedAmount);
      if (selectedAmount >= shortage.value) return selectedFunctions;
    }
    return selectedFunctions;
  }

  // Candidates equally far from the resource are starved in the order their buildings were built.
  // A building making the resource itself is as near to it as a building can be, and one in a
  // sektor which makes none of it is infinitely far from it.
  private findStarvationCandidates(shortage: ResourceThroughput, stoppedFunctions: BuildingFunctionLocation[]): StarvationCandidate[] {
    const producerLocations = this.findProducerLocations(shortage.name, stoppedFunctions);
    const starvationCandidates: StarvationCandidate[] = [];
    for (const building of this.buildings) {
      const buildingDefinition = this.findBuildingDefinition(building.type);
      if (!buildingDefinition) continue;
      const functionMultipliers = this.getFunctionMultipliers(building, buildingDefinition);
      for (const [functionIndex, buildingFunction] of buildingDefinition.buildingFunctions.entries()) {
        if (includesFunction(stoppedFunctions, building.location, functionIndex)) continue;
        const consumedAmount = this.findThroughputValue(buildingFunction.inputs, shortage.name) * functionMultipliers[functionIndex];
        if (consumedAmount <= 0) continue;
        starvationCandidates.push({
          buildingFunctionLocation: { buildingLocation: building.location, functionIndex },
          consumedAmount,
          distanceToNearestProducer: findDistanceToNearestLocation(building.location, producerLocations),
        });
      }
    }
    return starvationCandidates.sort(
      (firstCandidate, secondCandidate) => secondCandidate.distanceToNearestProducer - firstCandidate.distanceToNearestProducer
    );
  }

  private findProducerLocations(resourceType: string, stoppedFunctions: BuildingFunctionLocation[]): BuildingLocation[] {
    return this.buildings
      .filter(building => this.findThroughputValue(this.getOutputs(building, stoppedFunctions), resourceType) > 0)
      .map(building => building.location);
  }

  private aggregateThroughputs(throughputs: ResourceThroughput[]): ResourceThroughput[] {
    const amountsByResource = new Map<string, number>();
    for (const throughput of throughputs) {
      amountsByResource.set(throughput.name, (amountsByResource.get(throughput.name) ?? 0) + throughput.value);
    }
    return Array.from(amountsByResource.entries()).map(([name, value]) => ({ name, value: roundToOneDecimal(value) }));
  }

  // What every building takes in and gives out of the resource. A function starved of a local
  // resource, or of a building disabled for want of imports, takes in and gives out nothing, but
  // tells what it would take in or give out, were it running.
  getBuildingResourceAmounts(resourceType: string): BuildingResourceAmounts[] {
    const stoppedFunctions = this.findStoppedFunctions();
    return this.buildings.map(building => {
      const buildingStoppedFunctions = this.findStoppedFunctionsOf(building, stoppedFunctions);
      return {
        location: building.location,
        inputAmount: this.findThroughputValue(this.getInputs(building, stoppedFunctions), resourceType),
        outputAmount: this.findThroughputValue(this.getOutputs(building, stoppedFunctions), resourceType),
        constructionAmount: resourceType === CONSTRUCTION_RESOURCE ? this.findBuildingSize(building) : 0,
        potentialConsumer: buildingStoppedFunctions.some(buildingFunction => buildingFunction.inputs.some(input => input.name === resourceType)),
        potentialProducer: buildingStoppedFunctions.some(buildingFunction => buildingFunction.outputs.some(output => output.name === resourceType)),
      };
    });
  }

  // A building is at work while what it runs takes in or gives out anything which can leave the
  // sektor. One disabled, starved, or doing nothing but local work, is not. What went into building
  // it does not count, as it is taken in whether the building runs or not.
  findOperationalBuildingCount(): number {
    const stoppedFunctions = this.findStoppedFunctions();
    return this.buildings.filter(building =>
      [...this.getInputs(building, stoppedFunctions), ...this.getOutputs(building, stoppedFunctions)]
        .some(throughput => throughput.value > 0 && !this.localResources.includes(throughput.name))
    ).length;
  }

  // Everything the sektor's buildings take in and give out which could be brought in or sent out,
  // what went into building them included, told as it would be were none of them disabled, as the
  // uncropped imports are.
  findTradableThroughput(): number {
    const { totalInputs, totalOutputs } = this.aggregateSektorThroughputs(this.findStarvedFunctions([]));
    return sumThroughputValues([...totalInputs, ...totalOutputs]
      .filter(throughput => !this.localResources.includes(throughput.name)));
  }

  private findStoppedFunctionsOf(building: Building, stoppedFunctions: BuildingFunctionLocation[]): BuildingFunction[] {
    return (this.findBuildingDefinition(building.type)?.buildingFunctions ?? [])
      .filter((_, functionIndex) => includesFunction(stoppedFunctions, building.location, functionIndex));
  }

  private findBuildingSize(building: Building): number {
    return this.findBuildingDefinition(building.type)?.buildingSize ?? 0;
  }

  private findStoppedFunctions(): BuildingFunctionLocation[] {
    const disabledFunctions = this.findFunctionsOfBuildings(this.findDisabledBuildings());
    return [...disabledFunctions, ...this.findStarvedFunctions(disabledFunctions)];
  }

  // How many habitats stand in the sektor, giving off Hapiness or not.
  findHabitatCount(): number {
    return this.buildings.filter(building => {
      const buildingDefinition = this.findBuildingDefinition(building.type);
      return buildingDefinition !== undefined && isHabitat(buildingDefinition);
    }).length;
  }

  // How polluted the sektor is where it does harm: the pollution of the square of every building
  // pollution makes less of what it makes. Fouled ground with nothing on it, or with a building
  // pollution does not touch, adds nothing.
  findPollution(): number {
    return this.findBuildingsWithOutputDecreasedByPollution()
      .reduce((total, location) => total + (this.locations[location.x]?.[location.y]?.properties[POLLUTION_PROPERTY] ?? 0), 0);
  }

  // The most all of the sektor's polluting buildings can foul the ground around them.
  findPollutionFootprint(): number {
    return this.buildings
      .filter(building => this.isPolluting(building))
      .reduce((total, building) => total + pollutionFootprint(this.findBuildingDefinition(building.type)?.properties.pollutionArea ?? 0), 0);
  }

  // Every building whose output pollution has decreased, so that all of them can be marked.
  findBuildingsWithOutputDecreasedByPollution(): BuildingLocation[] {
    return this.buildings
      .filter(building => this.isOutputDecreasedByPollution(building.location))
      .map(building => building.location);
  }

  // A building drawing what it makes out of a property pollution spoils makes less of it on fouled
  // ground, and so does a building making an output pollution affects. A function drawing on the pool
  // which is done no times over makes nothing to lose.
  isOutputDecreasedByPollution(location: BuildingLocation): boolean {
    const building = this.findBuildingAt(location);
    if (!building) return false;
    const pollution = this.locations[location.x]?.[location.y]?.properties[POLLUTION_PROPERTY] ?? 0;
    return this.getMultipliedBuildingFunctions(building, [])
      .flatMap(({ buildingFunction }) => buildingFunction.outputs)
      .some(output =>
        (output.locationProperty !== undefined && isAffectedByPollution(output.locationProperty, pollution))
        || isOutputAffectedByPollution(output, pollution)
      );
  }

  private findThroughputValue(throughputs: ResourceThroughput[], resourceType: string): number {
    return throughputs.find(throughput => throughput.name === resourceType)?.value ?? 0;
  }

  // The amounts consumed and produced by all of the building's functions are added up per
  // resource, each function's as many times over as it is done.
  private getInputs(building: Building, stoppedFunctions: BuildingFunctionLocation[]): ResourceThroughput[] {
    return this.aggregateThroughputs(
      this.getMultipliedBuildingFunctions(building, stoppedFunctions).flatMap(({ buildingFunction, multiplier }) =>
        multipliedThroughputs(buildingFunction.inputs, multiplier))
    );
  }

  private getOutputs(building: Building, stoppedFunctions: BuildingFunctionLocation[]): ResourceThroughput[] {
    return this.aggregateThroughputs(
      this.getMultipliedBuildingFunctions(building, stoppedFunctions).flatMap(({ buildingFunction, multiplier }) =>
        multipliedThroughputs(this.getOutputAmounts(buildingFunction, building.location), multiplier))
    );
  }

  // A function starved of a local resource, or of a disabled building, consumes and produces
  // nothing, and so does a function drawing on the pool which is done no times over, so they are
  // left out of every amount the building contributes to the sektor.
  private getMultipliedBuildingFunctions(building: Building, stoppedFunctions: BuildingFunctionLocation[]): { buildingFunction: BuildingFunction, multiplier: number }[] {
    const buildingDefinition = this.findBuildingDefinition(building.type);
    if (!buildingDefinition) return [];
    const functionMultipliers = this.getFunctionMultipliers(building, buildingDefinition);
    return buildingDefinition.buildingFunctions
      .map((buildingFunction, functionIndex) => ({ buildingFunction, multiplier: functionMultipliers[functionIndex], functionIndex }))
      .filter(({ multiplier, functionIndex }) => multiplier > 0 && !includesFunction(stoppedFunctions, building.location, functionIndex))
      .map(({ buildingFunction, multiplier }) => ({ buildingFunction, multiplier }));
  }

  // A function not drawing on the building's pool is done once. One drawing on it is done as many
  // times over as the player has set, and not at all before they set anything.
  private getFunctionMultipliers(building: Building, buildingDefinition: BuildingDefinition): number[] {
    return buildingDefinition.buildingFunctions.map((buildingFunction, functionIndex) =>
      buildingFunction.pool ? building.functionMultipliers?.[functionIndex] ?? 0 : 1
    );
  }

  // An output naming a location property is produced in the amount the building's own location
  // has of that property, once pollution has spoiled what it spoils, and a location which has
  // nothing of it makes the building produce nothing, never a negative amount. An output producing
  // a fraction of the property gets that fraction of its value, rounded to a whole amount. An
  // output made in an amount which pollution affects is cut down by the pollution of the location.
  private getOutputAmounts(buildingFunction: BuildingFunction, location: BuildingLocation): ResourceThroughput[] {
    const locationProperties = pollutedLocationProperties(this.locations[location.x]?.[location.y]?.properties ?? {});
    const pollution = locationProperties[POLLUTION_PROPERTY] ?? 0;
    return buildingFunction.outputs.map(output => ({
      name: output.name,
      value: output.locationProperty !== undefined
        ? Math.round(Math.max(0, locationProperties[output.locationProperty] ?? 0) / (output.locationPropertyDivisor ?? 1))
        : this.getOutputAmount(output, pollution),
    }));
  }

  private getOutputAmount(output: BuildingFunctionOutput, pollution: number): number {
    const amount = output.value ?? 0;
    return isOutputAffectedByPollution(output, pollution) ? pollutedOutputAmount(amount, pollution) : amount;
  }

  createBuilding(building: BuildingCreation): CreateBuildingResult {
    if (this.isMarine(building)) {
      if (!this.isSea(building.location)) return { error: "notWetEnough", addedBuildings: [] };
    } else if (this.isSea(building.location) || this.isRiver(building.location)) {
      return { error: "notDryEnough", addedBuildings: [] };
    }

    if (this.isElevation(building.location)) {
      return { error: "notFlatEnough", addedBuildings: [] };
    }

    if (this.findBuildingAt(building.location)) {
      return { error: "locationOccupied", addedBuildings: [] };
    }

    const createdBuilding = { ...building };
    this.buildings.push(createdBuilding);
    if (this.isPolluting(createdBuilding)) this.updatePollution();

    return { error: undefined, addedBuildings: [createdBuilding] };
  }

  destroyBuilding(location: BuildingLocation): DestroyBuildingResult {
    // Rock was there before the player and stays after them: the destruction tool has nothing to
    // say to it.
    if (this.isElevation(location)) return { success: false, error: "canNotDestroyElevations" };

    const building = this.findBuildingAt(location);
    if (!building) return { success: false, error: "locationEmpty" };

    this.buildings = this.buildings.filter(
      existing => !(existing.location.x === location.x && existing.location.y === location.y)
    );
    if (this.isPolluting(building)) this.updatePollution();

    return { success: true };
  }

  // The ground of a sektor starts out clean, so the pollution of a location is all of what every
  // polluting building standing around it puts there. Working it out afresh from the buildings
  // standing means a building taken down takes away exactly what it put there, even where the
  // pollution was more than a location can hold and was capped.
  private updatePollution() {
    const pollutingBuildings = this.buildings.filter(building => this.isPolluting(building));
    this.locations.forEach((row, x) => row.forEach((location, y) => {
      const pollution = pollutingBuildings.reduce(
        (total, building) => total + this.pollutionAround(building, { x, y }),
        0,
      );
      location.properties[POLLUTION_PROPERTY] = Math.min(MOST_POLLUTION, pollution);
    }));
  }

  private isPolluting(building: Building): boolean {
    return this.findBuildingDefinition(building.type)?.properties.pollutionArea !== undefined;
  }

  // A polluting building fouls the ground the most right beside it and less with every square
  // further out, down to one step of pollution at the edge of its area. The building's own square
  // is not counted as around it.
  private pollutionAround(building: Building, location: BuildingLocation): number {
    const pollutionArea = this.findBuildingDefinition(building.type)?.properties.pollutionArea ?? 0;
    const distance = Math.abs(location.x - building.location.x) + Math.abs(location.y - building.location.y);
    if (distance === 0 || distance > pollutionArea) return 0;
    return (pollutionArea - distance + 1) * POLLUTION_STEP;
  }

  // A marine building stands on the sea, and nowhere else: land, rock and river alike are too dry for it.
  private isMarine(building: BuildingCreation): boolean {
    return this.findBuildingDefinition(building.type)?.properties.marine === true;
  }

  // Nothing but a marine building stands in open water, so to any other a square of sea is not a
  // square to build on.
  private isSea(location: BuildingLocation): boolean {
    return this.terrain[location.x]?.[location.y] === SEA;
  }

  // A river is open water as much as the sea is, however narrow it runs.
  private isRiver(location: BuildingLocation): boolean {
    return isRiver(this.terrain[location.x]?.[location.y]);
  }

  // Rock is no ground to build on either, and unlike the sea it is not going anywhere: a square of
  // it is a square the player builds around for good.
  private isElevation(location: BuildingLocation): boolean {
    return this.terrain[location.x]?.[location.y] === ELEVATION;
  }

  private findBuildingDefinition(type: string): BuildingDefinition | undefined {
    return this.buildingDefinitions.find(definition => definition.name === type);
  }

  private findBuildingAt(location: BuildingLocation): Building | undefined {
    return this.buildings.find(building => building.location.x === location.x && building.location.y === location.y);
  }
}

// Distances are only ever compared with each other, so the square root of the pythagorean
// distance is left out.
function findDistanceToNearestLocation(location: BuildingLocation, otherLocations: BuildingLocation[]): number {
  return otherLocations
    .map(otherLocation => (location.x - otherLocation.x) ** 2 + (location.y - otherLocation.y) ** 2)
    .reduce((nearestDistance, distance) => Math.min(nearestDistance, distance), Number.POSITIVE_INFINITY);
}

function includesFunction(buildingFunctionLocations: BuildingFunctionLocation[], location: BuildingLocation, functionIndex: number): boolean {
  return buildingFunctionLocations.some(buildingFunctionLocation =>
    buildingFunctionLocation.buildingLocation.x === location.x
    && buildingFunctionLocation.buildingLocation.y === location.y
    && buildingFunctionLocation.functionIndex === functionIndex
  );
}

// What a sektor makes beyond what its hubs can carry out is wasted. The exports give up 1 each in
// turn, an export that has run out giving up no more, until what is left fits through the hubs.
// Only the exports going the route's way are cropped, to fit what the route can carry out.
function cropExports(exports: ResourceThroughput[], transportRoute: TransportRoute, exportCapacity: number): ResourceThroughput[] {
  const croppedExports = exports.map(exportThroughput => ({ ...exportThroughput }));
  const routeExports = croppedExports.filter(croppedExport => transportRoute.carriesResource(croppedExport.name));
  let excessAmount = sumThroughputValues(routeExports) - exportCapacity;
  while (excessAmount > 0) {
    for (const croppedExport of routeExports) {
      if (excessAmount === 0) break;
      if (croppedExport.value === 0) continue;
      croppedExport.value -= 1;
      excessAmount -= 1;
    }
  }
  return croppedExports;
}

function findCroppedExports(uncroppedExports: ResourceThroughput[], croppedExports: ResourceThroughput[]): string[] {
  return uncroppedExports
    .filter((uncroppedExport, exportIndex) => croppedExports[exportIndex].value < uncroppedExport.value)
    .map(uncroppedExport => uncroppedExport.name);
}

function findWastedExportAmount(uncroppedExports: ResourceThroughput[], croppedExports: ResourceThroughput[]): number {
  return roundToOneDecimal(sumThroughputValues(uncroppedExports) - sumThroughputValues(croppedExports));
}

function sumThroughputValues(throughputs: ResourceThroughput[]): number {
  return roundToOneDecimal(throughputs.reduce((total, throughput) => total + throughput.value, 0));
}

function multipliedThroughputs(throughputs: ResourceThroughput[], multiplier: number): ResourceThroughput[] {
  return throughputs.map(throughput => ({ name: throughput.name, value: throughput.value * multiplier }));
}

// How much of its pool a building's functions draw on: all their multipliers added up.
function usedPool(buildingDefinition: BuildingDefinition, functionMultipliers: number[]): number {
  return functionMultipliers
    .filter((_, functionIndex) => buildingDefinition.buildingFunctions[functionIndex].pool)
    .reduce((total, multiplier) => total + multiplier, 0);
}

function includesLocation(locations: BuildingLocation[], location: BuildingLocation): boolean {
  return locations.some(otherLocation => otherLocation.x === location.x && otherLocation.y === location.y);
}

// A habitat is any building made to give off Hapiness, whatever it is called and whether or not it
// is giving off any at the moment.
function isHabitat(buildingDefinition: BuildingDefinition): boolean {
  return buildingDefinition.buildingFunctions.some(buildingFunction =>
    buildingFunction.outputs.some(output => output.name === HAPINESS_RESOURCE));
}

// Amounts are written with a single decimal place, so rounding to it keeps the floating point
// noise out of the amounts and scores added up from them.
function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}
