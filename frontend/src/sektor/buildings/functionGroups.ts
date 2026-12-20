// A function without a name, not drawing on the building's pool, is one more part of the nearest
// named function before it which does not draw on the pool either, so the building panel shows them
// as one. Every group is the indexes of its functions, the first of them the one it is shown under.
// A function with nothing to be grouped under is a group of its own.
export function groupFunctionIndexes(buildingFunctions: { name?: string, multiplier?: number }[]): number[][] {
  const functionGroups: number[][] = [];
  let groupOpenToUnnamed: number[] | undefined;

  buildingFunctions.forEach((buildingFunction, functionIndex) => {
    const drawsOnPool = buildingFunction.multiplier !== undefined;
    if (!drawsOnPool && !buildingFunction.name && groupOpenToUnnamed) {
      groupOpenToUnnamed.push(functionIndex);
      return;
    }
    const functionGroup = [functionIndex];
    functionGroups.push(functionGroup);
    if (!drawsOnPool && buildingFunction.name) groupOpenToUnnamed = functionGroup;
  });

  return functionGroups;
}
