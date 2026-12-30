export const UPGRADE_LIMITS = Object.freeze({ bombCapacity: 5, blastRange: 6, speed: 4.45 });
const BASE_LOADOUT = Object.freeze({ bombCapacity: 1, blastRange: 2, speed: 3.55 });

const validNumber = (value, fallback, limit) =>
  Number.isFinite(value) ? Math.min(limit, Math.max(fallback, value)) : fallback;

/** Keeps every upgrade between the starting value and its limit, whatever the source. */
export function normalizeLoadout(loadout) {
  return Object.fromEntries(Object.entries(BASE_LOADOUT).map(([name, base]) => [
    name,
    validNumber(loadout?.[name], base, UPGRADE_LIMITS[name]),
  ]));
}

/** Drops anything unknown from stored progress. */
export function normalizeProgress(value, levels) {
  const progress = { completed: [], loadouts: {} };
  for (const level of levels) {
    if (Array.isArray(value?.completed) && value.completed.includes(level.id)) progress.completed.push(level.id);
    if (value?.loadouts?.[level.id]) progress.loadouts[level.id] = normalizeLoadout(value.loadouts[level.id]);
  }
  return progress;
}

export function isLevelUnlocked(progress, levels, index) {
  if (index === 0) return true;
  return progress.completed.includes(levels[index]?.id) || progress.completed.includes(levels[index - 1]?.id);
}

/** The best of what the pig carried in and what the level itself hands out. */
export function loadoutForLevel(progress, level) {
  const carried = normalizeLoadout(progress.loadouts[level.id]);
  const given = normalizeLoadout(level.playerStart);
  return Object.fromEntries(Object.keys(carried).map((name) => [name, Math.max(carried[name], given[name])]));
}

/** Marks the level as passed and packs the upgrades for the next one, never losing better ones. */
export function completeLevel(progress, levels, index, loadout) {
  const completed = [...new Set([...progress.completed, levels[index].id])];
  const loadouts = { ...progress.loadouts };
  const next = levels[index + 1];
  if (next) {
    const earned = normalizeLoadout(loadout);
    const previous = normalizeLoadout(loadouts[next.id]);
    loadouts[next.id] = Object.fromEntries(
      Object.keys(earned).map((name) => [name, Math.max(earned[name], previous[name])]),
    );
  }
  return { completed, loadouts };
}
