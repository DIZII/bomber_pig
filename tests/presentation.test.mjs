import test from "node:test";
import assert from "node:assert/strict";
import { notesAt } from "../src/audio.js";
import { THEMES } from "../src/art/scenery.js";
import { lightsOf } from "../src/art/night.js";
import { ALERT, FIGURES } from "../src/art/pixel/figures.js";
import { ICONS } from "../src/art/pixel/icons.js";
import { GATES, HAY, ITEMS, PUMPKIN, WALLS } from "../src/art/pixel/scenery.js";
import { PALETTE, outlined } from "../src/art/pixel/sprites.js";
import { sceneOf } from "../src/art/scenes.js";
import { LEVELS } from "../src/levels.js";

test("every level has its own drawn theme", () => {
  assert.equal(new Set(LEVELS.map(({ theme }) => theme)).size, LEVELS.length);
  for (const { id, theme } of LEVELS) assert.ok(THEMES[theme], `${id} has no theme`);
});

test("the tune loops, stays in range and moves as a whole", () => {
  for (let step = 0; step < 64; step += 1) {
    assert.deepEqual(notesAt(step), notesAt(step + 64));
    const plain = notesAt(step);
    const moved = notesAt(step, 5);
    for (const voice of ["melody", "bass"]) {
      assert.equal(moved[voice], plain[voice] === 0 ? 0 : plain[voice] + 5);
      assert.ok(plain[voice] === 0 || (plain[voice] >= 36 && plain[voice] <= 84));
    }
  }
});

/** Every row must be equally long and use only paints that exist. */
function checkMap(name, rows) {
  for (const [index, row] of rows.entries()) {
    assert.equal(row.length, rows[0].length, `${name}, row ${index}`);
    for (const letter of row) assert.ok(letter === "." || PALETTE[letter], `${name}, row ${index}: no paint "${letter}"`);
  }
}

test("pixel pictures have even rows and known paints", () => {
  for (const [kind, figure] of Object.entries(FIGURES)) {
    for (const view of ["front", "back", "side"]) {
      const { body, legs } = figure[view];
      assert.equal(legs.length, 2, `${kind} needs a standing and a stepping pose`);
      for (const step of legs) checkMap(`${kind} ${view}`, [...body, ...step]);
    }
  }
  for (const [name, rows] of Object.entries({ ...ITEMS, PUMPKIN, ALERT, ...GATES, hay0: HAY[0], hay1: HAY[1] })) checkMap(name, rows);
  for (const [name, rows] of Object.entries(ICONS)) {
    checkMap(`icon ${name}`, rows);
    assert.ok(rows.length <= 12 && rows[0].length <= 12, `icon ${name} is too large`);
  }
});

test("both styles know every level by day and by night", () => {
  for (const { theme } of LEVELS) {
    assert.equal(WALLS[theme].length, 16);
    checkMap(`wall ${theme}`, WALLS[theme]);
    assert.equal(WALLS[theme][0].length, 16);
    assert.ok(ICONS[theme]);
    assert.ok(sceneOf(theme, false).sky && sceneOf(theme, true).sky);
  }
});

test("a contour closes a picture without covering it", () => {
  assert.deepEqual(outlined(["R"]), [".k.", "kRk", ".k."]);
});

test("at night the pig, guards, bombs and finds all give light", () => {
  const actor = { col: 1, row: 1, moving: false };
  const game = {
    player: actor,
    enemies: [actor, actor],
    bombs: [{ col: 2, row: 1, timer: 2 }],
    items: [{ col: 3, row: 1, type: "key" }],
    explosions: [{ cells: [{ col: 4, row: 1 }], time: 0.2, maxTime: 0.4 }],
    exit: { col: 5, row: 1 },
    hasKey: true,
  };
  const lights = lightsOf(game, 0);
  assert.equal(lights.length, 7);
  assert.ok(lights.every(({ radius }) => radius > 0));
});
