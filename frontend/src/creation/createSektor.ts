import { SektorData } from "../../../shared/sektorData";
import { createLocationPropertyMatrix } from "./locationPropertyMatrices";
import { createTerrainMatrix, SektorGround } from "./terrainMatrix";
import { RandomNumber } from "./randomNumber";
import { drawForestShare, plantForests } from "./forests";
import { forestEcosystemSupport } from "../sektor/forest";
import { soilWateredByRiver } from "./riverSoil";
import { seawaterAtSea } from "./seawaterAtSea";

export type { RandomNumber };

const SOIL_PROPERTY = "soil";
const SEAWATER_PROPERTY = "seawater";

// A sektor is the ground it stands on and what grows there: it is handed to the player as a piece
// of land, and what is worth building there is theirs to work out. Nothing
// is asked of them, so nothing has to be laid out in advance to be sure the asking can be answered.
export function createSektor(
  locationPropertyNames: string[],
  ground: SektorGround,
  randomNumber: RandomNumber = Math.random,
): SektorData {
  const terrain = createTerrainMatrix(ground, randomNumber);
  const forests = plantForests(terrain, drawForestShare(ground, randomNumber), randomNumber);
  const locationProperties = createLocationProperties(locationPropertyNames, ground, randomNumber);
  if (locationProperties[SOIL_PROPERTY]) {
    locationProperties[SOIL_PROPERTY] = soilWateredByRiver(locationProperties[SOIL_PROPERTY], terrain);
  }
  if (locationProperties[SEAWATER_PROPERTY]) {
    locationProperties[SEAWATER_PROPERTY] = seawaterAtSea(locationProperties[SEAWATER_PROPERTY], terrain);
  }
  return {
    terrain,
    locationProperties,
    buildings: forests,
    // Nothing but forests stands in a sektor just made, so what they give is all the support the
    // ecosystem has to begin with.
    initialEcosystemSupport: forests.length * forestEcosystemSupport(),
  };
}

// The ground of a sektor is made of every property there is, whether or not a building in this
// sektor draws on it. What each of them holds is whatever its own shape makes it: the sektor is
// built out of the ground it was given rather than the ground being bent to suit the sektor.
function createLocationProperties(
  locationPropertyNames: string[],
  ground: SektorGround,
  randomNumber: RandomNumber,
): { [key: string]: number[][] } {
  return Object.fromEntries(
    locationPropertyNames.map(propertyName => [
      propertyName,
      createLocationPropertyMatrix(propertyName, ground, randomNumber),
    ])
  );
}
