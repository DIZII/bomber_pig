import { CARDINAL_DIRECTIONS, chooseGridEnemyDirection } from "./grid-motion.js";

const DIRECTIONS = Object.values(CARDINAL_DIRECTIONS);
const CHARGE_SIGHT = 6;
const CHASE_STEPS = 7;

const keyOf = (col, row) => `${col},${row}`;

/** Direction towards the target along a clear row or column, or null when it is out of sight. */
export function directionInSight(actor, target, canEnter, sight = CHARGE_SIGHT) {
  for (const direction of DIRECTIONS) {
    for (let step = 1; step <= sight; step += 1) {
      const col = actor.col + direction.x * step;
      const row = actor.row + direction.y * step;
      if (!canEnter(col, row)) break;
      if (col === target.col && row === target.row) return direction;
    }
  }
  return null;
}

/** First step of the shortest open path to the target, or null when it is too far or walled off. */
export function directionAlongPath(actor, target, canEnter, maxSteps = CHASE_STEPS) {
  const seen = new Set([keyOf(actor.col, actor.row)]);
  const queue = [{ col: actor.col, row: actor.row, first: null, steps: 0 }];
  for (const cell of queue) {
    if (cell.steps >= maxSteps) continue;
    for (const direction of DIRECTIONS) {
      const col = cell.col + direction.x;
      const row = cell.row + direction.y;
      if (seen.has(keyOf(col, row)) || !canEnter(col, row)) continue;
      const first = cell.first ?? direction;
      if (col === target.col && row === target.row) return first;
      seen.add(keyOf(col, row));
      queue.push({ col, row, first, steps: cell.steps + 1 });
    }
  }
  return null;
}

/**
 * Roosters wander, cows charge along a clear line, goats follow a nearby trail.
 * `alert` tells the game to show the warning sign over the animal.
 */
export function chooseEnemyMove(enemy, target, canEnter, random = Math.random) {
  let direction = null;
  if (target && enemy.type === "cow") direction = directionInSight(enemy, target, canEnter);
  if (target && enemy.type === "goat") direction = directionAlongPath(enemy, target, canEnter);
  if (direction) return { direction, alert: true };
  return { direction: chooseGridEnemyDirection(enemy, canEnter, random), alert: false };
}
