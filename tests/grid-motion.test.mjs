import test from "node:test";
import assert from "node:assert/strict";
import {
  CARDINAL_DIRECTIONS,
  advanceStep,
  chooseGridEnemyDirection,
  createGridActor,
  getActorCell,
  getRenderPosition,
  tryReverseStep,
  tryStartStep,
} from "../src/grid-motion.js";

const OPEN = () => true;

test("actors start exactly at a cell centre", () => {
  const actor = createGridActor(3, 4, { speed: 2, type: "rooster" });

  assert.deepEqual(getRenderPosition(actor), { x: 3.5, y: 4.5 });
  assert.deepEqual(getActorCell(actor), { col: 3, row: 4 });
  assert.equal(actor.speed, 2);
  assert.equal(actor.type, "rooster");
  assert.equal(actor.moving, false);
});

test("a step is cardinal, checks the whole target cell and cannot turn midway", () => {
  const actor = createGridActor(2, 2);
  const visited = [];
  const canEnter = (col, row) => {
    visited.push({ col, row });
    return col !== 1;
  };

  assert.equal(tryStartStep(actor, { x: 1, y: 1 }, canEnter), false);
  assert.equal(tryStartStep(actor, CARDINAL_DIRECTIONS.left, canEnter), false);
  assert.equal(tryStartStep(actor, CARDINAL_DIRECTIONS.right, canEnter), true);
  assert.deepEqual(visited, [{ col: 1, row: 2 }, { col: 3, row: 2 }]);

  advanceStep(actor, 0.35);
  assert.equal(tryStartStep(actor, CARDINAL_DIRECTIONS.up, canEnter), false);
  assert.equal(actor.direction, CARDINAL_DIRECTIONS.right);
  assert.deepEqual(getRenderPosition(actor), { x: 2.85, y: 2.5 });
});

test("a step always finishes at the next centre and returns unused distance", () => {
  const actor = createGridActor(1, 1);
  tryStartStep(actor, CARDINAL_DIRECTIONS.down, OPEN);

  assert.equal(advanceStep(actor, 0.4), 0);
  assert.equal(actor.progress, 0.4);
  assert.deepEqual(getRenderPosition(actor), { x: 1.5, y: 1.9 });

  assert.ok(Math.abs(advanceStep(actor, 0.85) - 0.25) < 1e-12);
  assert.equal(actor.moving, false);
  assert.equal(actor.progress, 0);
  assert.deepEqual(getActorCell(actor), { col: 1, row: 2 });
  assert.deepEqual(getRenderPosition(actor), { x: 1.5, y: 2.5 });
});

test("the logical cell changes only at a centre; nearest is explicitly opt-in", () => {
  const actor = createGridActor(4, 3);
  tryStartStep(actor, CARDINAL_DIRECTIONS.left, OPEN);

  advanceStep(actor, 0.49);
  assert.deepEqual(getActorCell(actor), { col: 4, row: 3 });
  assert.deepEqual(getActorCell(actor, { nearest: true }), { col: 4, row: 3 });

  advanceStep(actor, 0.02);
  assert.deepEqual(getActorCell(actor), { col: 4, row: 3 });
  assert.deepEqual(getActorCell(actor, { nearest: true }), { col: 3, row: 3 });
});

function travelInOpenCorridor(chunks) {
  const actor = createGridActor(0, 0);
  for (let distance of chunks) {
    while (distance > 0) {
      if (!actor.moving) tryStartStep(actor, CARDINAL_DIRECTIONS.right, OPEN);
      distance = advanceStep(actor, distance);
    }
  }
  return actor;
}

test("large and subdivided frame distances produce the same state", () => {
  const oneFrame = travelInOpenCorridor([2.375]);
  const manyFrames = travelInOpenCorridor(Array(95).fill(0.025));

  assert.deepEqual(getActorCell(oneFrame), getActorCell(manyFrames));
  assert.ok(Math.abs(oneFrame.progress - manyFrames.progress) < 1e-12);
  assert.deepEqual(getRenderPosition(oneFrame), { x: 2.875, y: 0.5 });
  assert.ok(Math.abs(getRenderPosition(manyFrames).x - 2.875) < 1e-12);
  assert.equal(getRenderPosition(manyFrames).y, 0.5);
});

test("enemy direction excludes reversal while an alternative exists", () => {
  const actor = createGridActor(5, 5, { direction: CARDINAL_DIRECTIONS.right });
  const openCells = new Set(["4,5", "5,4", "5,6"]);
  const canEnter = (col, row) => openCells.has(`${col},${row}`);

  assert.equal(chooseGridEnemyDirection(actor, canEnter, () => 0), CARDINAL_DIRECTIONS.up);
  assert.equal(chooseGridEnemyDirection(actor, canEnter, () => 0.999), CARDINAL_DIRECTIONS.down);
});

test("enemy reverses in a dead end and stops when fully enclosed", () => {
  const actor = createGridActor(5, 5, { direction: CARDINAL_DIRECTIONS.up });

  assert.equal(
    chooseGridEnemyDirection(actor, (col, row) => col === 5 && row === 6, () => 0),
    CARDINAL_DIRECTIONS.down,
  );
  assert.equal(chooseGridEnemyDirection(actor, () => false, () => 0), null);
});

test("a step turns around at once without a visible jump", () => {
  const actor = createGridActor(1, 1, { speed: 1 });
  tryStartStep(actor, CARDINAL_DIRECTIONS.right, () => true);
  advanceStep(actor, 0.25);
  const before = getRenderPosition(actor);
  assert.equal(tryReverseStep(actor, () => true), true);
  assert.deepEqual(getRenderPosition(actor), before);
  assert.deepEqual(getActorCell(actor, { nearest: true }), { col: 1, row: 1 });
  assert.equal(advanceStep(actor, 0.25), 0);
  assert.equal(actor.moving, false);
  assert.deepEqual(getActorCell(actor), { col: 1, row: 1 });
});

test("a blocked cell can be re-entered only while the actor still stands in it", () => {
  const start = () => {
    const actor = createGridActor(1, 1);
    tryStartStep(actor, CARDINAL_DIRECTIONS.down, () => true);
    return actor;
  };
  const near = start();
  advanceStep(near, 0.4);
  assert.equal(tryReverseStep(near, () => false), true);
  const far = start();
  advanceStep(far, 0.6);
  assert.equal(tryReverseStep(far, () => false), false);
  assert.equal(tryReverseStep(createGridActor(1, 1), () => true), false);
});
