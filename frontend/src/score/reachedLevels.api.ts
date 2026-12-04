const REACHED_LEVELS_STORAGE_KEY = "reachedLevels";

// The highest level every player has ever reached, by their name.
export function getReachedLevel(playerName: string): number | null {
  return getReachedLevels()[playerName] ?? null;
}

export function saveReachedLevel(playerName: string, level: number): void {
  localStorage.setItem(REACHED_LEVELS_STORAGE_KEY, JSON.stringify({ ...getReachedLevels(), [playerName]: level }));
}

export function clearReachedLevels(): void {
  localStorage.removeItem(REACHED_LEVELS_STORAGE_KEY);
}

function getReachedLevels(): { [playerName: string]: number } {
  const stored = localStorage.getItem(REACHED_LEVELS_STORAGE_KEY);
  if (!stored) return {};
  return JSON.parse(stored) as { [playerName: string]: number };
}
