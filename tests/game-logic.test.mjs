import test from "node:test";
import assert from "node:assert/strict";
import { COLS, ROWS, FLOOR, WALL, HAY, createLevel, keyOf, traceExplosion } from "../src/level.js";
import { LEVELS } from "../src/levels.js";
import { UPGRADE_LIMITS } from "../src/campaign.js";

test("level has solid borders and classic indestructible pillars", () => {
  const { grid } = createLevel(1729);
  assert.equal(grid.length, ROWS);
  assert.equal(grid[0].length, COLS);

  for (let col = 0; col < COLS; col += 1) {
    assert.equal(grid[0][col], WALL);
    assert.equal(grid[ROWS - 1][col], WALL);
  }
  for (let row = 0; row < ROWS; row += 1) {
    assert.equal(grid[row][0], WALL);
    assert.equal(grid[row][COLS - 1], WALL);
  }
  for (let row = 2; row < ROWS - 1; row += 2) {
    for (let col = 2; col < COLS - 1; col += 2) assert.equal(grid[row][col], WALL);
  }
});

test("player and enemy spawn pockets are always clear", () => {
  const { grid, playerSpawn, enemySpawns } = createLevel(42);
  assert.equal(grid[playerSpawn.row][playerSpawn.col], FLOOR);
  assert.equal(grid[1][2], FLOOR);
  assert.equal(grid[2][1], FLOOR);
  for (const spawn of enemySpawns) assert.equal(grid[spawn.row][spawn.col], FLOOR);
});

test("level hides one exit and five classic power-ups in hay", () => {
  const { grid, hidden } = createLevel(1729);
  const values = Object.values(hidden);
  assert.equal(values.filter((value) => value === "exit").length, 1);
  assert.equal(values.length, 6);
  for (const cellKey of Object.keys(hidden)) {
    const [col, row] = cellKey.split(",").map(Number);
    assert.equal(grid[row][col], HAY);
  }
});

test("blast stops before walls and on hay or another bomb", () => {
  const grid = Array.from({ length: 7 }, (_, row) =>
    Array.from({ length: 7 }, (_, col) => (row === 0 || col === 0 || row === 6 || col === 6 ? WALL : FLOOR)),
  );
  grid[3][5] = HAY;
  grid[1][3] = WALL;
  const cells = traceExplosion(grid, 3, 3, 4, new Set([keyOf(1, 3)]));
  const keys = new Set(cells.map(({ col, row }) => keyOf(col, row)));

  assert.ok(keys.has("5,3"));
  assert.ok(!keys.has("6,3"));
  assert.ok(keys.has("1,3"));
  assert.ok(!keys.has("0,3"));
  assert.ok(keys.has("3,2"));
  assert.ok(!keys.has("3,1"));
});

function reachableCells(grid, start) {
  const seen = new Set([keyOf(start.col, start.row)]);
  const queue = [start];
  for (const cell of queue) {
    for (const direction of [{ col: 1, row: 0 }, { col: -1, row: 0 }, { col: 0, row: 1 }, { col: 0, row: -1 }]) {
      const next = { col: cell.col + direction.col, row: cell.row + direction.row };
      const key = keyOf(next.col, next.row);
      if (seen.has(key) || grid[next.row]?.[next.col] === WALL || grid[next.row]?.[next.col] === undefined) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return seen;
}

function floorDistances(grid, start) {
  const distances = new Map([[keyOf(start.col, start.row), 0]]);
  const queue = [start];
  for (const cell of queue) {
    const distance = distances.get(keyOf(cell.col, cell.row));
    for (const direction of [{ col: 1, row: 0 }, { col: -1, row: 0 }, { col: 0, row: 1 }, { col: 0, row: -1 }]) {
      const next = { col: cell.col + direction.col, row: cell.row + direction.row };
      const key = keyOf(next.col, next.row);
      if (distances.has(key) || grid[next.row]?.[next.col] !== FLOOR) continue;
      distances.set(key, distance + 1);
      queue.push(next);
    }
  }
  return distances;
}

test("all campaign levels have valid spawns, exits, and rising difficulty", () => {
  assert.equal(LEVELS.length, 5);
  const paddockWidths = new Set();
  let levelsWithInteriorFences = 0;
  for (const config of LEVELS) {
    const level = createLevel(config.seed, config);
    paddockWidths.add(config.paddock.right - config.paddock.left);
    if ((config.fences?.length ?? 0) > 0) levelsWithInteriorFences += 1;
    assert.equal(Object.values(level.hidden).filter((value) => value === "exit").length, 1);
    assert.equal(level.enemySpawns.length, config.enemySpawns.length);
    for (const spawn of level.enemySpawns) {
      assert.equal(level.grid[spawn.row][spawn.col], FLOOR, `${config.id} has a blocked enemy spawn`);
    }
    const reachable = reachableCells(level.grid, level.playerSpawn);
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (level.grid[row][col] !== WALL) {
          assert.ok(reachable.has(keyOf(col, row)), `${config.id} has an isolated open cell at ${col},${row}`);
        }
      }
    }
  }
  assert.ok(paddockWidths.size >= 3);
  assert.ok(levelsWithInteriorFences >= 4);
  for (const config of LEVELS) {
    const { grid } = createLevel(config.seed, config);
    for (const fence of config.fences) {
      const cells = fence.cols ? fence.cols.map((col) => [col, fence.row]) : fence.rows.map((row) => [fence.col, row]);
      for (const [col, row] of cells) assert.equal(grid[row][col], WALL, `${config.id} lost its fence at ${col},${row}`);
    }
  }
  assert.ok(LEVELS[0].time > LEVELS.at(-1).time);
  assert.ok(LEVELS[0].enemySpawns.length < LEVELS.at(-1).enemySpawns.length);
  assert.ok(LEVELS[0].enemySpeed < LEVELS.at(-1).enemySpeed);
});

test("every level has a fair start, even with the longest carried fire", () => {
  for (const config of LEVELS) {
    const level = createLevel(config.seed, config);
    const distances = floorDistances(level.grid, level.playerSpawn);
    const blastRange = UPGRADE_LIMITS.blastRange;
    const blastKeys = new Set(
      traceExplosion(level.grid, level.playerSpawn.col, level.playerSpawn.row, blastRange).map(({ col, row }) =>
        keyOf(col, row),
      ),
    );
    const hasQuickEscape = [...distances].some(([cellKey, distance]) => distance > 0 && distance <= 3 && !blastKeys.has(cellKey));
    assert.ok(hasQuickEscape, `${config.id} needs a quick safe cell outside the first bomb blast`);

    for (const enemy of level.enemySpawns) {
      const distance = distances.get(keyOf(enemy.col, enemy.row)) ?? Infinity;
      assert.ok(distance >= 5, `${config.id} has an enemy too close to the starting pocket`);
    }
  }
});

test("a new secret seed moves the key and gate but not the map", () => {
  for (const config of LEVELS) {
    const base = createLevel(config.seed, config);
    const places = new Set();
    for (let secretSeed = 1; secretSeed <= 40; secretSeed += 1) {
      const level = createLevel(config.seed, { ...config, secretSeed });
      assert.deepEqual(level.grid, base.grid);
      const find = (name) => Object.entries(level.hidden).filter(([, value]) => value === name).map(([cell]) => cell);
      assert.equal(find("key").length, 1);
      assert.equal(find("exit").length, 1);
      assert.equal(Object.keys(level.hidden).length, config.itemTypes.length + 2);
      const [key, exit] = [find("key")[0], find("exit")[0]].map((cell) => cell.split(",").map(Number));
      assert.ok(Math.abs(key[0] - exit[0]) + Math.abs(key[1] - exit[1]) >= 5, `${config.id} hides the key next to the gate`);
      places.add(`${key}|${exit}`);
    }
    assert.ok(places.size > 5, `${config.id} repeats its hiding places`);
  }
});
