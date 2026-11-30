// A test sektor is made up on the spot, out of made-up buildings, resources, properties and levels,
// so that a test never rests on whatever the game happens to be balanced at. The mode is asked for
// in the address, so that it can also be opened by hand while working on the game; a built game
// never enters it, whatever is asked of it.
export const isTestMode = import.meta.env.DEV && new URLSearchParams(window.location.search).get("test") === "true";

// The made-up buildings are also what every page served to the tests is built of, whether or not it
// asks for a made-up sektor, so that no test rests on the game's own buildings either.
export const usesTestBuildings = isTestMode || import.meta.env.MODE === "test";
