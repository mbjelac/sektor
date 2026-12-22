export const MODIFIER_MIN = 0;
export const MODIFIER_MAX = 12;

// Geothermal heat is far stronger than anything else the ground holds: a vent gives three times
// what the richest ground gives of any other property.
const MOST_OF_PROPERTY: { [propertyName: string]: number } = { geothermal: 36 };

export function propertyMaximum(propertyName: string): number {
  return MOST_OF_PROPERTY[propertyName] ?? MODIFIER_MAX;
}
