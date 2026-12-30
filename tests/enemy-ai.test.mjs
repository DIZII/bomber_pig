import test from "node:test";
import assert from "node:assert/strict";
import { chooseEnemyMove, directionAlongPath, directionInSight } from "../src/enemy-ai.js";

const canEnterMap = (rows) => (col, row) => rows[row]?.[col] === ".";
const right = { x: 1, y: 0 };
const up = { x: 0, y: -1 };

test("a cow charges only along a clear line", () => {
  const cow = { type: "cow", col: 1, row: 1, direction: null };
  const open = canEnterMap(["#######", "#.....#", "#.....#", "#######"]);
  const fenced = canEnterMap(["#######", "#..#..#", "#.....#", "#######"]);
  assert.deepEqual(directionInSight(cow, { col: 5, row: 1 }, open), right);
  assert.equal(directionInSight(cow, { col: 5, row: 1 }, fenced), null);
  assert.equal(directionInSight(cow, { col: 5, row: 2 }, open), null);
  assert.equal(chooseEnemyMove(cow, { col: 5, row: 1 }, open).alert, true);
});

test("a goat walks around corners but gives up on long trails", () => {
  const goat = { type: "goat", col: 1, row: 2, direction: null };
  const map = canEnterMap(["#####", "#...#", "#.#.#", "#####"]);
  assert.deepEqual(directionAlongPath(goat, { col: 3, row: 2 }, map), up);
  assert.equal(directionAlongPath(goat, { col: 3, row: 2 }, map, 3), null);
});

test("roosters ignore the pig and everyone wanders without a target", () => {
  const map = canEnterMap(["####", "#..#", "####"]);
  const rooster = { type: "rooster", col: 1, row: 1, direction: null };
  assert.deepEqual(chooseEnemyMove(rooster, { col: 2, row: 1 }, map, () => 0), { direction: right, alert: false });
  assert.equal(chooseEnemyMove({ ...rooster, type: "goat" }, null, map, () => 0).alert, false);
});
