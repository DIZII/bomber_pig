import test from "node:test";
import assert from "node:assert/strict";
import { completeLevel, isLevelUnlocked, loadoutForLevel, normalizeProgress } from "../src/campaign.js";
import { LEVELS } from "../src/levels.js";

const fresh = () => normalizeProgress({}, LEVELS);

test("levels open one after another", () => {
  const progress = completeLevel(fresh(), LEVELS, 0, {});
  assert.equal(isLevelUnlocked(fresh(), LEVELS, 0), true);
  assert.equal(isLevelUnlocked(fresh(), LEVELS, 1), false);
  assert.equal(isLevelUnlocked(progress, LEVELS, 1), true);
  assert.equal(isLevelUnlocked(progress, LEVELS, 2), false);
});

test("upgrades travel to the next level and a worse replay keeps the best", () => {
  let progress = completeLevel(fresh(), LEVELS, 0, { bombCapacity: 3, blastRange: 2, speed: 3.8 });
  progress = completeLevel(progress, LEVELS, 0, { bombCapacity: 1, blastRange: 4, speed: 3.55 });
  assert.deepEqual(loadoutForLevel(progress, LEVELS[1]), { bombCapacity: 3, blastRange: 4, speed: 3.8 });
  assert.deepEqual(loadoutForLevel(progress, LEVELS[0]), { bombCapacity: 1, blastRange: 2, speed: 3.55 });
});

test("a level can hand out its own upgrades", () => {
  assert.equal(loadoutForLevel(fresh(), LEVELS[3]).blastRange, 3);
  assert.equal(loadoutForLevel(fresh(), LEVELS[4]).bombCapacity, 2);
});

test("damaged progress is cleaned up", () => {
  const progress = normalizeProgress(
    { completed: ["nope", "first-pasture"], loadouts: { "berry-garden": { bombCapacity: 99, speed: "fast" } } },
    LEVELS,
  );
  assert.deepEqual(progress.completed, ["first-pasture"]);
  assert.deepEqual(progress.loadouts["berry-garden"], { bombCapacity: 5, blastRange: 2, speed: 3.55 });
  assert.deepEqual(normalizeProgress(null, LEVELS), { completed: [], loadouts: {} });
});

test("finishing the last level does not invent a next one", () => {
  const progress = completeLevel(fresh(), LEVELS, LEVELS.length - 1, { bombCapacity: 5 });
  assert.deepEqual(progress, { completed: ["night-fair"], loadouts: {} });
});
