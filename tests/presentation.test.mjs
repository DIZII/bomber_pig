import test from "node:test";
import assert from "node:assert/strict";
import { notesAt } from "../src/audio.js";
import { THEMES } from "../src/art/scenery.js";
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
