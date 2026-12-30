const makeDirection = (x, y) => Object.freeze({ x, y });

export const CARDINAL_DIRECTIONS = Object.freeze({
  up: makeDirection(0, -1),
  down: makeDirection(0, 1),
  left: makeDirection(-1, 0),
  right: makeDirection(1, 0),
});

const DIRECTIONS = Object.freeze(Object.values(CARDINAL_DIRECTIONS));
const STEP_EPSILON = 1e-10;

function asCardinalDirection(direction) {
  if (!direction || !Number.isFinite(direction.x) || !Number.isFinite(direction.y)) return null;
  return DIRECTIONS.find(({ x, y }) => direction.x === x && direction.y === y) ?? null;
}

function assertCellCoordinate(value, name) {
  if (!Number.isInteger(value)) throw new TypeError(`${name} must be an integer`);
}

function assertDistance(distance) {
  if (!Number.isFinite(distance) || distance < 0) {
    throw new RangeError("distance must be a finite non-negative number");
  }
}

/**
 * Creates the logical state for an actor that travels from one cell centre to the next.
 * Extra options (for example `type` or `radius`) are copied onto the actor.
 */
export function createGridActor(col, row, options = {}) {
  assertCellCoordinate(col, "col");
  assertCellCoordinate(row, "row");

  const { direction = null, speed = 1, ...extra } = options;
  const initialDirection = direction === null ? null : asCardinalDirection(direction);

  if (direction !== null && !initialDirection) {
    throw new TypeError("direction must be cardinal");
  }
  if (!Number.isFinite(speed) || speed < 0) {
    throw new RangeError("speed must be a finite non-negative number");
  }

  return {
    ...extra,
    col,
    row,
    fromCol: col,
    fromRow: row,
    targetCol: col,
    targetRow: row,
    direction: initialDirection,
    progress: 0,
    moving: false,
    speed,
  };
}

/** Returns the interpolated world position without making it part of the game state. */
export function getRenderPosition(actor) {
  if (!actor.moving) return { x: actor.col + 0.5, y: actor.row + 0.5 };

  return {
    x: actor.fromCol + 0.5 + actor.direction.x * actor.progress,
    y: actor.fromRow + 0.5 + actor.direction.y * actor.progress,
  };
}

/**
 * Returns the last cell centre reached by default. With `nearest`, it returns the
 * geometrically nearest of the origin and target cells while a step is in progress.
 */
export function getActorCell(actor, { nearest = false } = {}) {
  if (nearest && actor.moving && actor.progress >= 0.5) {
    return { col: actor.targetCol, row: actor.targetRow };
  }
  return { col: actor.col, row: actor.row };
}

/** Starts one cardinal step if the actor is at a centre and the target is enterable. */
export function tryStartStep(actor, direction, canEnter) {
  if (typeof canEnter !== "function") throw new TypeError("canEnter must be a function");
  if (actor.moving) return false;

  const cardinalDirection = asCardinalDirection(direction);
  if (!cardinalDirection) return false;

  const targetCol = actor.col + cardinalDirection.x;
  const targetRow = actor.row + cardinalDirection.y;
  if (!canEnter(targetCol, targetRow, actor, cardinalDirection)) return false;

  actor.fromCol = actor.col;
  actor.fromRow = actor.row;
  actor.targetCol = targetCol;
  actor.targetRow = targetRow;
  actor.direction = cardinalDirection;
  actor.progress = 0;
  actor.moving = true;
  return true;
}

/**
 * Turns an unfinished step around on the spot, keeping the visible position.
 * The actor may always return to a cell it has not visibly left yet.
 */
export function tryReverseStep(actor, canEnter) {
  if (typeof canEnter !== "function") throw new TypeError("canEnter must be a function");
  if (!actor.moving) return false;

  const { fromCol, fromRow, targetCol, targetRow, progress } = actor;
  const direction = asCardinalDirection({ x: fromCol - targetCol, y: fromRow - targetRow });
  if (progress >= 0.5 && !canEnter(fromCol, fromRow, actor, direction)) return false;

  actor.col = targetCol;
  actor.row = targetRow;
  actor.fromCol = targetCol;
  actor.fromRow = targetRow;
  actor.targetCol = fromCol;
  actor.targetRow = fromRow;
  actor.direction = direction;
  actor.progress = 1 - progress;
  return true;
}

/**
 * Advances the current centre-to-centre step by a distance measured in cells.
 * Any distance left after reaching the target centre is returned to the caller.
 */
export function advanceStep(actor, distance) {
  assertDistance(distance);
  if (!actor.moving || distance === 0) return distance;

  const distanceToTarget = 1 - actor.progress;
  if (distance + STEP_EPSILON < distanceToTarget) {
    actor.progress += distance;
    return 0;
  }

  const remainder = Math.max(0, distance - distanceToTarget);
  actor.col = actor.targetCol;
  actor.row = actor.targetRow;
  actor.fromCol = actor.col;
  actor.fromRow = actor.row;
  actor.targetCol = actor.col;
  actor.targetRow = actor.row;
  actor.progress = 0;
  actor.moving = false;
  return remainder;
}

/**
 * Picks a traversable direction at a cell centre. Reversal is excluded whenever
 * another route exists; in a dead end it remains the only valid choice.
 */
export function chooseGridEnemyDirection(actor, canEnter, random = Math.random) {
  if (typeof canEnter !== "function") throw new TypeError("canEnter must be a function");
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const available = DIRECTIONS.filter((direction) =>
    canEnter(actor.col + direction.x, actor.row + direction.y, actor, direction),
  );
  if (available.length === 0) return null;

  const currentDirection = asCardinalDirection(actor.direction);
  let candidates = available;
  if (currentDirection) {
    const alternatives = available.filter(
      ({ x, y }) => x !== -currentDirection.x || y !== -currentDirection.y,
    );
    if (alternatives.length > 0) candidates = alternatives;
  }

  const randomValue = Number(random());
  const normalizedRandom = Number.isFinite(randomValue)
    ? Math.min(Math.max(randomValue, 0), 1 - Number.EPSILON)
    : 0;
  return candidates[Math.floor(normalizedRandom * candidates.length)];
}
