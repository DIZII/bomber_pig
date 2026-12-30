import { HAY, createLevel } from "./level.js";

// The game counts points with these numbers and the leaderboard server checks results with them.
export const HAY_POINTS = 25;
export const ITEM_POINTS = 200;
export const ESCAPE_BONUS = 500;
export const SECOND_POINTS = 10;
export const GUARD_REWARDS = Object.freeze({ rooster: 300, cow: 400, goat: 500 });

// Winning takes at least two bales, for the key and the gate, and the key itself.
const LEAST_FIELD_POINTS = 2 * HAY_POINTS + ITEM_POINTS;
const LEAST_SECONDS = 5;

export function escapeScore(fieldPoints, secondsLeft) {
  return fieldPoints + ESCAPE_BONUS + Math.ceil(secondsLeft) * SECOND_POINTS;
}

/** Everything a level can give apart from the escape itself. */
export function mostFieldPoints(level) {
  const hay = createLevel(level.seed, level).grid.flat().filter((tile) => tile === HAY).length;
  const guards = level.enemySpawns.reduce((sum, { type }) => sum + GUARD_REWARDS[type], 0);
  return hay * HAY_POINTS + (level.itemTypes.length + 1) * ITEM_POINTS + guards;
}

/** Could an honest game end with this score and this many whole seconds left? */
export function isPossibleResult(level, { score, timeLeft }) {
  if (!Number.isInteger(score) || !Number.isInteger(timeLeft)) return false;
  if (timeLeft < 1 || timeLeft > level.time - LEAST_SECONDS) return false;
  const fieldPoints = score - escapeScore(0, timeLeft);
  return fieldPoints % HAY_POINTS === 0
    && fieldPoints >= LEAST_FIELD_POINTS
    && fieldPoints <= mostFieldPoints(level);
}
